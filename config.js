// Ayarların oxunması/yazılması bir yerdə: app.js və tool-lar eyni açarlardan istifadə edir.

export function storageGet(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function storageSet(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function loadConfig() {
  return {
    apiUrl: storageGet("glairen_api_url") || "https://api.openai.com/v1",
    apiKey: storageGet("glairen_api_key") || "",
    model: storageGet("glairen_model") || "gpt-4o-mini",
    // Boşdursa şəkil generasiyası söndürülür (generate_image tool-u modelə göstərilmir).
    imageModel: storageGet("glairen_image_model") || ""
  };
}
