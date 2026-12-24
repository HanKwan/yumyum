const translations = window.YUMYUM_TRANSLATIONS;

let currentLanguage = localStorage.getItem("language") || "en";

function t(key) {
    return translations[currentLanguage]?.[key]
        ?? translations.en[key]
        ?? key;
}

function applyTranslations() {
    // Translate only explicitly marked interface elements
    document.querySelectorAll("[data-i18n]").forEach(element => {
        element.textContent = t(element.dataset.i18n);
    });

    // Translate placeholders
    document.querySelectorAll("[data-i18n-placeholder]").forEach(element => {
        element.placeholder = t(element.dataset.i18nPlaceholder);
    });

    // Translate image alt text
    document.querySelectorAll("[data-i18n-alt]").forEach(element => {
        element.alt = t(element.dataset.i18nAlt);
    });

    // Update document language
    document.documentElement.lang = currentLanguage;

    // Update language toggles
    document.querySelectorAll(".language-toggle").forEach(toggle => {
        toggle.dataset.language = currentLanguage;

        toggle.querySelectorAll("[data-language]").forEach(button => {
            const selected = button.dataset.language === currentLanguage;
            button.setAttribute("aria-pressed", selected);
        });
    });

    // Translate aria-label attributes
    document.querySelectorAll("[data-i18n-aria-label]").forEach(element => {
        element.setAttribute("aria-label", t(element.dataset.i18nAriaLabel));
    });

    // Translate title attributes
    document.querySelectorAll("[data-i18n-title]").forEach(element => {
        element.setAttribute("title", t(element.dataset.i18nTitle));
    });
}

function setLanguage(language) {
    if (!translations[language]) return;

    currentLanguage = language;
    localStorage.setItem("language", language);
    applyTranslations();
}

// Expose functions for page-specific JavaScript
window.YumYumI18n = {
    t,
    setLanguage,
    getLanguage: () => currentLanguage,
    applyTranslations
};

function initializeLanguage() {
    // Language toggle buttons
    document.querySelectorAll(".language-toggle [data-language]")
        .forEach(button => {
            button.addEventListener("click", () => {
                setLanguage(button.dataset.language);
            });
        });

    applyTranslations();
}

if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeLanguage);
} else {
    initializeLanguage();
}