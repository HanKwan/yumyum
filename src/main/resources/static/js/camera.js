const video = document.getElementById("camera");
const preview = document.getElementById("preview");
const canvas = document.getElementById("canvas");

const photoButton = document.getElementById("photoButton");
const galleryInput = document.getElementById("galleryInput");
const thumbnail = document.getElementById("thumbnail");
const galleryIcon = document.getElementById("galleryIcon");

const takeButton = document.getElementById("takePicture");
const useButton = document.getElementById("usePhoto");
const retakeButton = document.getElementById("retakePhoto");

const reviewPanel = document.getElementById("reviewPanel");
const cameraControls = document.getElementById("cameraControls");
const scanButton = document.getElementById("scanButton");
const status = document.getElementById("status");

const selectedPhotoPanel = document.getElementById("selectedPhotoPanel");
const chooseAnotherPhotoButton = document.getElementById("chooseAnotherPhoto");
const retakeSelectedPhotoButton = document.getElementById("retakeSelectedPhoto");

const ingredientsPanel = document.getElementById("ingredientsPanel");
const ingredientsList = document.getElementById("ingredientsList");
const newIngredientInput = document.getElementById("newIngredientInput");
const addIngredientButton = document.getElementById("addIngredientButton");
const findRecipesButton = document.getElementById("findRecipesButton");
const scanAgainButton = document.getElementById("scanAgainButton");
const ingredientMessage = document.getElementById("ingredientMessage");

const recipesPanel = document.getElementById("recipesPanel");
const recipeStatus = document.getElementById("recipeStatus");
const recipeResults = document.getElementById("recipeResults");
const ingredientSuggestions = document.getElementById("ingredientSuggestions");

let cameraStream = null;
let currentPhoto = null;
let lastPhoto = null;
let photoConfirmed = false;
let showingPhoto = false;
let openingCamera = false;
let recognizedIngredients = [];
let currentRecipes = [];
let cameraStage = "camera";

const CAMERA_STORAGE_KEY = "yumyumCameraState";

function saveCameraState(stage = cameraStage) {
    cameraStage = stage;

    sessionStorage.setItem(
        CAMERA_STORAGE_KEY,
        JSON.stringify({
            stage: cameraStage,
            ingredients: recognizedIngredients,
            recipes: currentRecipes
        })
    );
}

function restoreCameraState() {
    const savedState = sessionStorage.getItem(CAMERA_STORAGE_KEY);

    if (!savedState) return false;

    try {
        const data = JSON.parse(savedState);

        recognizedIngredients = data.ingredients;
        currentRecipes = data.recipes;
        cameraStage = data.stage;

        ingredientMessage.textContent = "";

        if (!Array.isArray(data.ingredients) ||
            !Array.isArray(data.recipes)) {
            return false;
        }

        recognizedIngredients = data.ingredients;
        currentRecipes = data.recipes;
        cameraStage = data.stage;

        // Hide the live camera interface
        cameraControls.style.display = "none";
        reviewPanel.style.display = "none";
        selectedPhotoPanel.style.display = "none";

        video.style.display = "none";
        preview.style.display = "none";

        // Restore ingredients
        renderIngredients();
        ingredientsPanel.hidden = false;

        if (cameraStage === "recipes") {
            displayRecipes(currentRecipes);
            recipesPanel.hidden = false;
        } else {
            recipesPanel.hidden = true;
        }

        return true;

    } catch (error) {
        console.error("Failed to restore camera state:", error);
        sessionStorage.removeItem(CAMERA_STORAGE_KEY);
        return false;
    }
}

function getCsrfToken() {
    const cookie = document.cookie
        .split("; ")
        .find(row => row.startsWith("XSRF-TOKEN="));

    return cookie ? decodeURIComponent(cookie.split("=")[1]) : null;
}

function waitForCamera() {
    return new Promise((resolve, reject) => {

        let attempts = 0;

        function checkCamera() {

            if (video.videoWidth > 0 && video.videoHeight > 0) {
                resolve(true);
                return;
            }

            attempts++;

            if (attempts >= 100) {
                reject(new Error("Camera did not become ready."));
                return;
            }

            requestAnimationFrame(checkCamera);
        }

        checkCamera();
    });
}

async function openCamera() {
    if (openingCamera) return;

    openingCamera = true;

    try {
        status.textContent = "Opening camera...";

        if (!navigator.mediaDevices?.getUserMedia) {
            throw new Error("Camera requires HTTPS or localhost.");
        }

        if (!cameraStream ||
            !cameraStream.getVideoTracks().some(
                track => track.readyState === "live"
            )) {
            cameraStream = await navigator.mediaDevices.getUserMedia({
                video: true,
                audio: false
            });
        }

        video.srcObject = cameraStream;
        await video.play();
        await waitForCamera();

        // Reset the page to the live camera screen
        currentPhoto = null;
        photoConfirmed = false;
        showingPhoto = false;

        preview.src = "";
        preview.style.display = "none";
        video.style.display = "block";

        status.textContent = "";

    } catch (error) {
        console.error("Camera error:", error);
        status.textContent = "Camera error: " + error.message;
    } finally {
        openingCamera = false;
    }
}

window.addEventListener("DOMContentLoaded", function () {
    if (restoreCameraState()) {
        return;
    }

    cameraControls.style.display = "flex";
    photoButton.style.display = "flex";

    reviewPanel.style.display = "none";
    selectedPhotoPanel.style.display = "none";

    preview.style.display = "none";
    video.style.display = "block";

    openCamera();
});

takeButton.addEventListener("click", async function (event) {

    event.preventDefault();

    if (openingCamera) {
        status.textContent = "Camera is loading...";
        return;
    }

    if (!cameraStream ||
        !cameraStream.getVideoTracks().some(
            track => track.readyState === "live"
        )) {

        status.textContent = "Opening camera...";

        await openCamera();
    }

    try {
        // Make sure the live camera is visible
        video.style.display = "block";
        preview.style.display = "none";

        if (video.srcObject !== cameraStream) {
            video.srcObject = cameraStream;
        }

        await video.play();

        // Wait for real camera image
        await waitForCamera();

        // Capture only when user presses Take Photo
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;

        const context = canvas.getContext("2d");

        // Mirror photo to match the mirrored live camera
        context.save();

        context.translate(canvas.width, 0);
        context.scale(-1, 1);

        context.drawImage(
            video,
            0,
            0,
            canvas.width,
            canvas.height
        );

        context.restore();

        const photo = canvas.toDataURL(
            "image/jpeg",
            0.9
        );

        showPhoto(photo, true);

    } catch (error) {
        console.error("Photo error:", error);

        status.textContent =
            "Unable to take photo. Please try again.";
    }
});

function showPhoto(photo, askConfirmation = false) {
    stopCamera();

    ingredientsPanel.hidden = true;
    recipesPanel.hidden = true;

    currentPhoto = photo;
    lastPhoto = photo;

    photoConfirmed = !askConfirmation;
    showingPhoto = true;

    preview.src = photo;
    preview.style.display = "block";
    video.style.display = "none";

    // Update thumbnail
    thumbnail.src = photo;
    thumbnail.style.display = "block";
    galleryIcon.style.display = "none";

    cameraControls.style.display = "none";

    if (askConfirmation) {
        reviewPanel.style.display = "flex";
        selectedPhotoPanel.style.display = "none";
    } else {
        reviewPanel.style.display = "none";
        selectedPhotoPanel.style.display = "flex";
    }

    status.textContent = "";
}

async function returnToCamera() {
    sessionStorage.removeItem(CAMERA_STORAGE_KEY);

    currentRecipes = [];
    cameraStage = "camera";

    currentPhoto = null;
    photoConfirmed = false;
    showingPhoto = false;

    preview.src = "";
    preview.style.display = "none";

    reviewPanel.style.display = "none";
    selectedPhotoPanel.style.display = "none";
    cameraControls.style.display = "flex";

    ingredientsPanel.hidden = true;
    recipesPanel.hidden = true;
    recognizedIngredients = [];

    video.style.display = "block";

    await openCamera();
}

// Retake button
retakeButton.addEventListener("click", function (event) {

    event.preventDefault();

    returnToCamera();
});

photoButton.addEventListener("click", function (event) {
    event.preventDefault();
    galleryInput.click();
});

thumbnail.addEventListener("click", function (event) {
    event.stopPropagation();

    if (lastPhoto) {
        showPhoto(lastPhoto, false);
    }
});

galleryInput.addEventListener("change", function (event) {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {

        status.textContent = "Please select an image.";

        galleryInput.value = "";
        return;
    }

    const reader = new FileReader();

    reader.onload = function () {
        // Gallery photo does not need confirmation
        showPhoto(reader.result, false);
    };

    reader.onerror = function () {
        status.textContent = "Unable to read this photo.";
    };

    reader.readAsDataURL(file);

    galleryInput.value = "";
});

useButton.addEventListener("click", function (event) {
    event.preventDefault();

    if (!currentPhoto) return;

    photoConfirmed = true;

    reviewPanel.style.display = "none";
    selectedPhotoPanel.style.display = "flex";

    status.textContent = "";
});

chooseAnotherPhotoButton.addEventListener("click", function (event) {
    event.preventDefault();
    galleryInput.click();
});

retakeSelectedPhotoButton.addEventListener("click", function (event) {
    event.preventDefault();
    returnToCamera();
});

function renderIngredients() {
    ingredientsList.replaceChildren();

    recognizedIngredients.forEach((ingredient, index) => {
        const chip = document.createElement("div");
        chip.className = "ingredient-chip";

        const name = document.createElement("span");
        name.textContent = ingredient;

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", "Remove " + ingredient);

        removeButton.addEventListener("click", function () {
            recognizedIngredients.splice(index, 1);
            renderIngredients();
            saveCameraState("ingredients");
        });

        chip.append(name, removeButton);
        ingredientsList.appendChild(chip);
    });
}

function addValidatedIngredient(ingredient, clearSuggestions = true) {

    const alreadyExists = recognizedIngredients.some(
        item => item.toLowerCase() === ingredient.toLowerCase()
    );

    if (alreadyExists) {
        ingredientMessage.textContent = "Already added.";
        return;
    }

    recognizedIngredients.push(ingredient);

    newIngredientInput.value = "";
    ingredientMessage.textContent = "";

    renderIngredients();
    saveCameraState("ingredients");

    if (clearSuggestions) {
        ingredientSuggestions.replaceChildren();
    }
}

function showIngredientSuggestions(
        suggestions,
        suggestionArea = ingredientSuggestions,
        clearSuggestions = true) {

    suggestionArea.replaceChildren();

    if (!suggestions || suggestions.length === 0) {
        suggestionArea.textContent = "No matching ingredients found.";
        return;
    }

    const heading = document.createElement("p");
    heading.textContent = "Did you mean?";

    suggestionArea.appendChild(heading);

    suggestions.forEach(ingredient => {

        const button = document.createElement("button");
        button.type = "button";
        button.textContent = ingredient;

        button.addEventListener("click", async function () {

            button.disabled = true;

            const result = await processIngredientSelection(
                ingredient,
                suggestionArea,
                clearSuggestions
            );

            if (result?.status === "MATCHED" && !clearSuggestions) {
                suggestionArea.replaceChildren();
            }
        });

        suggestionArea.appendChild(button);
    });
}

function showAIValidationResults(results) {
    ingredientSuggestions.replaceChildren();
    ingredientMessage.textContent = ""; // this will clear previous messages

    const uncertain = [];
    const unsupported = [];

    results.forEach(result => {

        if (result.status === "MATCHED") {

            const alreadyExists = recognizedIngredients.some(
                item => item.toLowerCase() ===
                    result.matchedName.toLowerCase()
            );

            if (!alreadyExists) {
                recognizedIngredients.push(result.matchedName);
            }

        } else if (result.status === "NEEDS_CONFIRMATION") {
            uncertain.push(result);

        } else if (result.status === "UNSUPPORTED") {
            unsupported.push(result.originalName);
        }
    });

    // Show ingredients that need confirmation together
    if (uncertain.length > 0) {

        const section = document.createElement("div");
        section.className = "ai-review-section";

        const heading = document.createElement("h3");
        heading.textContent = "Please check these ingredients";

        section.appendChild(heading);

        uncertain.forEach(result => {

            const group = document.createElement("div");
            group.className = "ai-ingredient-suggestion";

            const message = document.createElement("p");
            message.textContent =
                `AI detected "${result.originalName}". Did you mean?`;

            group.appendChild(message);

            result.suggestions.forEach(suggestion => {

                const button = document.createElement("button");
                button.type = "button";
                button.textContent = suggestion;

                button.addEventListener("click", async function () {

                    button.disabled = true;

                    const validation = await processIngredientSelection(
                        suggestion,
                        group,
                        false
                    );

                    if (validation?.status === "MATCHED") {
                        group.remove();
                    }
                });

                group.appendChild(button);
            });

            section.appendChild(group);
        });

        ingredientSuggestions.appendChild(section);
    }

    // Show unsupported ingredients as one small notice
    if (unsupported.length > 0) {

        const message = document.createElement("p");
        message.className = "ai-unsupported-message";

        message.textContent =
            "Not supported: " + unsupported.join(", ");

        ingredientSuggestions.appendChild(message);
    }

    renderIngredients();
}

async function validateIngredient(ingredient) {

    const response = await fetch("/api/ingredients/validate", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "X-XSRF-TOKEN": getCsrfToken()
        },
        body: JSON.stringify([ingredient])
    });

    if (!response.ok) {
        throw new Error("Ingredient validation failed.");
    }

    const data = await response.json();

    return data.ingredients[0];
}

async function processIngredientSelection(
        ingredient,
        suggestionArea,
        clearSuggestions = true) {

    try {
        suggestionArea.textContent = "Checking ingredient...";

        const result = await validateIngredient(ingredient);

        suggestionArea.replaceChildren();

        if (result.status === "MATCHED") {

            addValidatedIngredient(
                result.matchedName,
                clearSuggestions
            );

        } else if (result.status === "NEEDS_CONFIRMATION") {

            showIngredientSuggestions(
                result.suggestions,
                suggestionArea,
                clearSuggestions
            );

        } else {

            suggestionArea.textContent =
                `"${ingredient}" is not a supported ingredient.`;
        }

        return result;

    } catch (error) {

        console.error("Ingredient validation error:", error);

        suggestionArea.textContent =
            "Unable to validate ingredient. Please try again.";

        return null;
    }
}

async function addIngredient() {
    const ingredient = newIngredientInput.value.trim();

    if (!ingredient) return;

    const alreadyExists = recognizedIngredients.some(
        item => item.toLowerCase() === ingredient.toLowerCase()
    );

    if (alreadyExists) {
        ingredientMessage.textContent = translations[currentLanguage].ingredientAlreadyAdded;
        newIngredientInput.value = "";
        return;
    }

    try {
        addIngredientButton.disabled = true;

        ingredientSuggestions.textContent = translations[currentLanguage].checkingIngredient;

        const result = await validateIngredient(ingredient);

        ingredientSuggestions.replaceChildren();

        if (result.status === "MATCHED") {
            addValidatedIngredient(result.matchedName);

        } else if (result.status === "NEEDS_CONFIRMATION") {
            showIngredientSuggestions(result.suggestions);

        } else {
            ingredientSuggestions.textContent =
                translations[currentLanguage].unsupportedIngredient
                    .replace("{ingredient}", ingredient);
        }

    } catch (error) {

        console.error("Validation error:", error);

        ingredientSuggestions.textContent =
            "Unable to validate ingredient. Please try again.";

    } finally {
        addIngredientButton.disabled = false;
    }
}

function displayRecipes(recipes) {
    recipeResults.replaceChildren();

    if (!recipes.length) {
        recipeStatus.textContent = "No matching recipes found. Try adding or changing ingredients.";
        return;
    }

    recipeStatus.textContent = `Found ${recipes.length} recipes`;

    recipes.forEach(recipe => {
        const card = document.createElement("a");

        card.className = "search-result-card";
        card.href = "/recipe-detail?id=" +
            encodeURIComponent(recipe.idMeal);

        if (recipe.strMealThumb) {
            const img = document.createElement("img");
            img.src = recipe.strMealThumb;
            img.alt = recipe.strMeal || "Recipe image";
            card.appendChild(img);
        } else {
            const placeholder = document.createElement("div");
            placeholder.className = "recipe-image-placeholder";
            placeholder.textContent = "No image available";
            card.appendChild(placeholder);
        }

        const info = document.createElement("div");
        info.className = "recipe-info";

        const title = document.createElement("h2");
        title.textContent = recipe.strMeal || "Untitled Recipe";

        const tags = document.createElement("div");
        tags.className = "recipe-tags";

        if (recipe.strCategory) {
            const category = document.createElement("span");
            category.textContent = recipe.strCategory;
            tags.appendChild(category);
        }

        if (recipe.strArea) {
            const area = document.createElement("span");
            area.textContent = recipe.strArea;
            tags.appendChild(area);
        }

        const viewRecipe = document.createElement("span");
        viewRecipe.className = "view-recipe";
        viewRecipe.textContent = "View Recipe →";

        info.append(title, tags, viewRecipe);
        card.appendChild(info);

        recipeResults.appendChild(card);
    });
}

scanButton.addEventListener("click", async function (event) {
    event.preventDefault();

    if (!photoConfirmed || !currentPhoto) {
        status.textContent = "Please take or select a photo first.";
        return;
    }

    try {
        scanButton.disabled = true;
        status.textContent = "Analyzing image...";

        const imageBlob = await fetch(currentPhoto)
            .then(response => response.blob());

        const formData = new FormData();
        formData.append("image", imageBlob, "ingredients.jpg");

        // 1. Analyze the image with AI
        const response = await fetch("/api/ingredients/analyze", {
            method: "POST",
            headers: {
                "X-XSRF-TOKEN": getCsrfToken()
            },
            body: formData
        });

        if (!response.ok) {
            throw new Error("Failed to analyze image: " + response.status);
        }

        const ingredients = await response.json();

        if (!Array.isArray(ingredients)) {
            throw new Error("Invalid ingredient response.");
        }

        const detectedIngredients = ingredients.filter(
            item => typeof item === "string" && item.trim() !== ""
        );

        console.log("AI detected ingredients:", detectedIngredients);

        if (detectedIngredients.length === 0) {
            status.textContent =
                "No food ingredients found. Please try another image.";
            return;
        }

        status.textContent = "Validating ingredients...";

        // 2. Validate all AI-detected ingredients
        const validationResponse = await fetch(
            "/api/ingredients/validate",
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-XSRF-TOKEN": getCsrfToken()
                },
                body: JSON.stringify(detectedIngredients)
            }
        );

        if (!validationResponse.ok) {
            throw new Error("Ingredient validation failed.");
        }

        const validationData = await validationResponse.json();

        // 3. Add matches and display suggestions
        recognizedIngredients = [];

        showAIValidationResults(validationData.ingredients);

        console.log("Validated ingredients:", recognizedIngredients);

        // 4. Show the ingredient panel
        ingredientSuggestions.hidden = false;
        selectedPhotoPanel.style.display = "none";
        ingredientsPanel.hidden = false;
        recipesPanel.hidden = true;
        saveCameraState("ingredients");

        status.textContent = "";

    } catch (error) {
        console.error("Ingredient scanning error:", error);
        status.textContent =
            "Unable to scan or validate ingredients. Please try again.";

    } finally {
        scanButton.disabled = false;
    }
});

addIngredientButton.addEventListener("click", addIngredient);

newIngredientInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
        event.preventDefault();
        addIngredient();
    }
});

newIngredientInput.addEventListener("input", function () {
    ingredientMessage.textContent = "";
});

findRecipesButton.addEventListener("click", async function () {
    if (recognizedIngredients.length === 0) {
        recipeStatus.textContent = "Please add at least one ingredient.";
        recipesPanel.hidden = false;
        return;
    }

    try {
        findRecipesButton.disabled = true;
        recipeStatus.textContent = "Finding recipes...";
        recipesPanel.hidden = false;
        recipeResults.replaceChildren();

        const response = await fetch("/api/ingredients/recipes", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "X-XSRF-TOKEN": getCsrfToken()
            },
            body: JSON.stringify(recognizedIngredients)
        });

        if (!response.ok) {
            throw new Error("Recipe search failed: " + response.status);
        }

        const recipes = await response.json();

        currentRecipes = recipes;

        displayRecipes(recipes);

        saveCameraState("recipes");

    } catch (error) {
        console.error("Recipe search error:", error);
        recipeStatus.textContent = "Unable to find recipes. Please try again.";
    } finally {
        findRecipesButton.disabled = false;
    }
});

scanAgainButton.addEventListener("click", function () {
    recognizedIngredients = [];
    recipesPanel.hidden = true;
    ingredientsPanel.hidden = true;
    returnToCamera();
});

window.addEventListener("beforeunload", function () {
    if (cameraStream) {
        cameraStream.getTracks().forEach(function (track) {

            track.stop();
        });
    }
});

function stopCamera() {
    if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
    }

    video.srcObject = null;
}