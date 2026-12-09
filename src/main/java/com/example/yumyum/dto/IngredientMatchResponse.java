package com.example.yumyum.dto;

import java.util.List;

public record IngredientMatchResponse(
        List<IngredientMatch> ingredients
) {
    public record IngredientMatch(
            String originalName,
            String matchedName,
            String status,
            List<String> suggestions
    ) {
    }
}