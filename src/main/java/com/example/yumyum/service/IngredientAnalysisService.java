package com.example.yumyum.service;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.core.type.TypeReference;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.multipart.MultipartFile;

import java.util.Base64;
import java.util.List;
import java.util.Map;

@Service
public class IngredientAnalysisService {

    @Value("${gemini.api.key}")
    private String apiKey;

    @Value("${gemini.api.url}")
    private String apiUrl;

    private final RestClient restClient;
    private final ObjectMapper objectMapper;

    public IngredientAnalysisService() {
        this.restClient = RestClient.builder().build();
        this.objectMapper = new ObjectMapper();
    }

    public List<String> analyzeIngredients(MultipartFile image) throws Exception {

        if (image == null || image.isEmpty()) {
            throw new IllegalArgumentException("Please upload an image.");
        }

        String mimeType = image.getContentType();

        if (mimeType == null ||
                !(mimeType.equals("image/jpeg") ||
                        mimeType.equals("image/png") ||
                        mimeType.equals("image/webp"))) {
            throw new IllegalArgumentException(
                    "Only JPEG, PNG, and WebP images are supported.");
        }

        String prompt = """
            Analyze the uploaded image and identify its content.
        
            If it shows food ingredients, identify all visible ingredients.
        
            If it is a grocery receipt, extract the food items purchased.
            Ignore prices, quantities, store information, payment details,
            and non-food items.
        
            If it is a shopping list, extract the food items written on it.
            The list may contain printed text or handwriting.
            Carefully interpret handwritten words.
            Ignore prices, quantities, checkboxes and non-food items.
        
            Convert identified items into simple English food names.
            Do not guess unclear words.
        
            If the image is unrelated to food, return an empty array.
        
            Return ONLY a valid JSON array of ingredient names.
            Do not include explanations.
            Example: ["milk", "eggs", "tomato", "chicken"]
            """;

        String base64Image = Base64.getEncoder()
                .encodeToString(image.getBytes());

        Map<String, Object> requestBody = Map.of(
                "contents", List.of(
                        Map.of("parts", List.of(
                                Map.of("text", prompt),
                                Map.of("inline_data", Map.of(
                                        "mime_type", mimeType,
                                        "data", base64Image
                                ))
                        ))
                )
        );

        JsonNode response = restClient.post()
                .uri(apiUrl)
                .header("x-goog-api-key", apiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(requestBody)
                .retrieve()
                .body(JsonNode.class);

        String result = response.path("candidates")
                .path(0)
                .path("content")
                .path("parts")
                .path(0)
                .path("text")
                .asText();

        result = result
                .replaceAll("^```json\\s*", "")
                .replaceAll("\\s*```$", "")
                .trim();

        return objectMapper.readValue(
                result, new TypeReference<List<String>>() {});
    }
}