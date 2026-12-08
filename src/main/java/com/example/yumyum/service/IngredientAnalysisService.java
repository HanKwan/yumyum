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

        String base64Image = Base64.getEncoder()
                .encodeToString(image.getBytes());

        String prompt = """
                Identify all visible food ingredients in this image.
                Return ONLY a valid JSON array of ingredient names.
                Use simple English names.
                Do not include explanations or recipe suggestions.
                Example: ["egg", "tomato", "onion"]
                """;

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

        System.out.println("gemini response: " + result);

        result = result
                .replaceAll("^```json\\s*", "")
                .replaceAll("\\s*```$", "")
                .trim();

        return objectMapper.readValue(
                result, new TypeReference<List<String>>() {});
    }
}