package com.example.yumyum.controller;

import com.example.yumyum.dto.IngredientMatchResponse;
import com.example.yumyum.service.ExternalRecipeService;
import com.example.yumyum.service.IngredientAnalysisService;
import com.example.yumyum.service.IngredientMatchingService;

import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import tools.jackson.databind.node.ArrayNode;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ingredients")
public class IngredientController {

    private final IngredientAnalysisService ingredientAnalysisService;
    private final ExternalRecipeService externalRecipeService;
    private final IngredientMatchingService ingredientMatchingService;

    public IngredientController(
            IngredientAnalysisService ingredientAnalysisService,
            ExternalRecipeService externalRecipeService,
            IngredientMatchingService ingredientMatchingService) {

        this.ingredientAnalysisService = ingredientAnalysisService;
        this.externalRecipeService = externalRecipeService;
        this.ingredientMatchingService = ingredientMatchingService;
    }

    // Analyze ingredients from an uploaded image
    @PostMapping(value = "/analyze", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<?> analyzeIngredients(
            @RequestParam("image") MultipartFile image) {

        try {
            List<String> ingredients =
                    ingredientAnalysisService.analyzeIngredients(image);

            return ResponseEntity.ok(ingredients);

        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", e.getMessage()));

        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", "Failed to analyze the image."));
        }
    }

    // Validate ingredients against TheMealDB
    @PostMapping("/validate")
    public ResponseEntity<?> validateIngredients(
            @RequestBody List<String> ingredients) {

        if (ingredients == null || ingredients.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Please provide ingredients."));
        }

        try {
            IngredientMatchResponse response =
                    ingredientMatchingService.validateIngredients(ingredients);

            return ResponseEntity.ok(response);

        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", "Failed to validate ingredients."));
        }
    }

    // Find recipes using selected ingredients
    @PostMapping("/recipes")
    public ResponseEntity<?> getRecipesByIngredients(
            @RequestBody List<String> ingredients) {

        if (ingredients == null || ingredients.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("error", "Please provide ingredients."));
        }

        try {
            ArrayNode recipes =
                    externalRecipeService.getRecipesByIngredients(ingredients);

            return ResponseEntity.ok(recipes);

        } catch (Exception e) {
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", "Failed to find recipes."));
        }
    }
}