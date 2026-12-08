// HTML ELEMENTS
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


// 2. VARIABLES
let cameraStream = null;
let currentPhoto = null;
let lastPhoto = null;
let photoConfirmed = false;
let showingPhoto = false;
let openingCamera = false;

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

        if (!navigator.mediaDevices ||
            !navigator.mediaDevices.getUserMedia) {

            throw new Error(
                "Camera requires HTTPS or localhost."
            );
        }

        // Check whether the existing camera stream is still active
        const streamIsActive =
            cameraStream &&
            cameraStream.getVideoTracks().some(
                track => track.readyState === "live"
            );

        // Open a new stream only when needed
        if (!streamIsActive) {

            cameraStream =
                await navigator.mediaDevices.getUserMedia({
                    video: true,
                    audio: false
                });
        }

        video.srcObject = cameraStream;

        video.style.display = "block";
        preview.style.display = "none";

        await video.play();

        // Wait until the camera produces an actual image
        await waitForCamera();

        showingPhoto = false;

        status.textContent = "";

    } catch (error) {

        console.error("Camera error:", error);

        status.textContent =
            "Camera error: " + error.message;

    } finally {

        openingCamera = false;
    }
}


// Start camera when page loads
window.addEventListener("load", openCamera);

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

    if (askConfirmation) {

        // Captured photo: ask for confirmation
        cameraControls.style.display = "none";
        reviewPanel.style.display = "flex";

    } else {

        // Gallery photo: show directly
        reviewPanel.style.display = "none";
        cameraControls.style.display = "flex";
    }

    status.textContent = "";
}

async function returnToCamera() {

    currentPhoto = null;
    photoConfirmed = false;
    showingPhoto = false;

    preview.src = "";
    preview.style.display = "none";

    reviewPanel.style.display = "none";
    cameraControls.style.display = "flex";

    video.style.display = "block";

    // Reuse the existing stream
    await openCamera();
}


// Retake button
retakeButton.addEventListener("click", function (event) {

    event.preventDefault();

    returnToCamera();
});

photoButton.addEventListener("click", function (event) {

    event.preventDefault();

    if (showingPhoto) {

        // Preview -> Live camera
        returnToCamera();

    } else {

        // Live camera -> Gallery
        galleryInput.click();
    }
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
    preview.style.display = "block";

    cameraControls.style.display = "flex";

    showingPhoto = true;

    status.textContent =
        "Photo selected! Ready for AI scanning.";
});

scanButton.addEventListener("click", function (event) {

    event.preventDefault();

    if (!photoConfirmed || !currentPhoto) {

        status.textContent =
            "Please take or select a photo first.";

        return;
    }

    status.textContent =
        "AI scanning will be connected next.";
});


window.addEventListener("beforeunload", function () {

    if (cameraStream) {

        cameraStream.getTracks().forEach(function (track) {

            track.stop();
        });
    }
});