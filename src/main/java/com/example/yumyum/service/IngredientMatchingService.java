package com.example.yumyum.service;

import com.example.yumyum.dto.IngredientMatchResponse;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.util.*;

@Service
public class IngredientMatchingService {

    private final ExternalRecipeService externalRecipeService;

    private final Map<String, List<String>> aliases = new HashMap<>();
    private final Map<String, List<String>> related = new HashMap<>();

    public IngredientMatchingService(
            ExternalRecipeService externalRecipeService,
            ObjectMapper objectMapper) throws IOException {

        this.externalRecipeService = externalRecipeService;

        JsonNode root = objectMapper.readTree(
                new ClassPathResource(
                        "data/ingredient-aliases.json"
                ).getInputStream()
        );

        loadMappings(root.path("aliases"), aliases);
        loadMappings(root.path("related"), related);
    }

    private void loadMappings(
            JsonNode node,
            Map<String, List<String>> target) {

        node.properties().forEach(entry -> {

            String key = normalize(entry.getKey());

            List<String> values = new ArrayList<>();

            entry.getValue().forEach(value ->
                    values.add(normalize(value.asText()))
            );

            target.put(key, values);
        });
    }

    public IngredientMatchResponse validateIngredients(
            List<String> inputIngredients) {

        List<String> availableIngredients =
                externalRecipeService.getAvailableIngredients();

        List<IngredientMatchResponse.IngredientMatch> results =
                new ArrayList<>();

        for (String originalName : inputIngredients) {

            if (originalName == null || originalName.isBlank()) {
                continue;
            }

            String input = normalize(originalName);

            // 1. Exact or plural-normalized match
            String exactMatch = findAvailableMatch(
                    input, availableIngredients
            );

            if (exactMatch != null) {
                results.add(new IngredientMatchResponse.IngredientMatch(
                        originalName,
                        exactMatch,
                        "MATCHED",
                        List.of()
                ));
                continue;
            }

            // 2. Alias matching
            List<String> aliasCandidates =
                    aliases.getOrDefault(input, List.of());

            for (String alias : aliasCandidates) {

                String aliasMatch = findAvailableMatch(
                        alias, availableIngredients
                );

                if (aliasMatch != null) {
                    exactMatch = aliasMatch;
                    break;
                }
            }

            if (exactMatch != null) {
                results.add(new IngredientMatchResponse.IngredientMatch(
                        originalName,
                        exactMatch,
                        "MATCHED",
                        List.of()
                ));
                continue;
            }

            // 3. Related and partial suggestions
            List<String> suggestions = findSuggestions(
                    input, availableIngredients
            );

            if (!suggestions.isEmpty()) {
                results.add(new IngredientMatchResponse.IngredientMatch(
                        originalName,
                        null,
                        "NEEDS_CONFIRMATION",
                        suggestions
                ));
            } else {
                results.add(new IngredientMatchResponse.IngredientMatch(
                        originalName,
                        null,
                        "UNSUPPORTED",
                        List.of()
                ));
            }
        }

        return new IngredientMatchResponse(results);
    }

    private String normalize(String ingredient) {
        return ingredient.trim()
                .toLowerCase(Locale.ROOT)
                .replaceAll("\\s+", " ");
    }

    // Generate possible singular forms without changing the original.
    private List<String> getInputForms(String input) {

        Set<String> forms = new LinkedHashSet<>();

        forms.add(input);

        if (input.endsWith("ies") && input.length() > 3) {
            forms.add(input.substring(0, input.length() - 3) + "y");
        }

        if (input.endsWith("es") && input.length() > 2) {
            forms.add(input.substring(0, input.length() - 2));
        }

        if (input.endsWith("s")
                && !input.endsWith("ss")
                && !input.endsWith("us")
                && !input.endsWith("is")
                && input.length() > 1) {
            forms.add(input.substring(0, input.length() - 1));
        }

        return new ArrayList<>(forms);
    }

    private String findAvailableMatch(
            String input,
            List<String> availableIngredients) {

        // 1. Prefer an exact match
        for (String ingredient : availableIngredients) {
            if (normalize(ingredient).equals(input)) {
                return ingredient;
            }
        }

        // 2. Compare singular/plural forms
        List<String> inputForms = getInputForms(input);

        for (String ingredient : availableIngredients) {

            String candidate = normalize(ingredient);
            List<String> candidateForms = getInputForms(candidate);

            boolean equivalent = inputForms.stream()
                    .anyMatch(candidateForms::contains);

            if (equivalent) {
                return ingredient;
            }
        }

        return null;
    }

    private List<String> findSuggestions(
            String input,
            List<String> availableIngredients) {

        Set<String> suggestions = new LinkedHashSet<>();

        // 1. Related ingredients from JSON
        List<String> relatedCandidates =
                related.getOrDefault(input, List.of());

        for (String candidate : relatedCandidates) {

            String match = findAvailableMatch(
                    candidate, availableIngredients
            );

            if (match != null) {
                suggestions.add(match);
            }
        }

        // 2. Partial-name matching
        List<String> startsWithMatches = new ArrayList<>();
        List<String> containsMatches = new ArrayList<>();

        if (input.length() >= 2) {

            for (String ingredient : availableIngredients) {

                String candidate = normalize(ingredient);

                if (candidate.startsWith(input)) {
                    startsWithMatches.add(ingredient);
                } else if (candidate.contains(input)) {
                    containsMatches.add(ingredient);
                }
            }
        }

        suggestions.addAll(startsWithMatches);
        suggestions.addAll(containsMatches);

        // 3. Fuzzy matching, only if no other suggestions exist
        if (suggestions.isEmpty()) {
            suggestions.addAll(
                    findFuzzySuggestions(input, availableIngredients)
            );
        }

        return suggestions.stream()
                .limit(2)
                .toList();
    }

    private List<String> findFuzzySuggestions(
            String input,
            List<String> availableIngredients) {

        Map<String, Integer> matches = new LinkedHashMap<>();

        // Include available ingredients
        Set<String> candidates = new LinkedHashSet<>(
                availableIngredients
        );

        // Also include alias names, provided their canonical
        // ingredient exists in TheMealDB.
        aliases.forEach((alias, values) -> {

            boolean available = values.stream()
                    .anyMatch(value ->
                            findAvailableMatch(
                                    value, availableIngredients
                            ) != null
                    );

            if (available) {
                candidates.add(alias);
            }
        });

        int maxDistance = Math.max(
                1,
                (int) Math.floor(input.length() * 0.15)
        );

        for (String candidate : candidates) {

            String normalizedCandidate = normalize(candidate);

            if (normalizedCandidate.equals(input)) {
                continue;
            }

            int distance = levenshteinDistance(
                    input, normalizedCandidate
            );

            if (distance <= maxDistance) {
                matches.put(candidate, distance);
            }
        }

        return matches.entrySet().stream()
                .sorted(Map.Entry.comparingByValue())
                .limit(2)
                .map(Map.Entry::getKey)
                .toList();
    }

    private int levenshteinDistance(String first, String second) {

        int[][] dp = new int[first.length() + 1][second.length() + 1];

        for (int i = 0; i <= first.length(); i++) {
            dp[i][0] = i;
        }

        for (int j = 0; j <= second.length(); j++) {
            dp[0][j] = j;
        }

        for (int i = 1; i <= first.length(); i++) {
            for (int j = 1; j <= second.length(); j++) {

                int cost = first.charAt(i - 1) == second.charAt(j - 1)
                        ? 0 : 1;

                dp[i][j] = Math.min(
                        Math.min(
                                dp[i - 1][j] + 1,
                                dp[i][j - 1] + 1
                        ),
                        dp[i - 1][j - 1] + cost
                );
            }
        }

        return dp[first.length()][second.length()];
    }
}