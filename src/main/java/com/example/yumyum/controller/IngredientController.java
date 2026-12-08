package com.example.yumyum.controller;

import com.example.yumyum.service.IngredientAnalysisService;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/ingredients")
public class IngredientController {

    private final IngredientAnalysisService ingredientAnalysisService;

    public IngredientController(IngredientAnalysisService ingredientAnalysisService) {
        this.ingredientAnalysisService = ingredientAnalysisService;
    }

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
}