import { loadConfig } from "../config.js";

const TIMEOUT_MS = 120000;

export const imageTools = [
  {
    // Şəkil modeli ayarlanmayıbsa tool modelə təqdim olunmur.
    available: () => Boolean(loadConfig().imageModel),
    definition: {
      type: "function",
      function: {
        name: "generate_image",
        description:
          "Təsvirə görə AI ilə şəkil generasiya edir və istifadəçiyə göstərir. Foto-realistik və ya mürəkkəb şəkillər üçündür; sadə vektor qrafika üçün .svg faylı yaz.",
        parameters: {
          type: "object",
          properties: {
            prompt: { type: "string", description: "Şəklin ətraflı təsviri (ingilis dilində daha yaxşı işləyir)" },
            size: { type: "string", description: "İstəyə bağlı ölçü, məs: 1024x1024. Modeldən asılıdır." }
          },
          required: ["prompt"]
        }
      }
    },
    execute: async ({ prompt, size }) => {
      if (typeof prompt !== "string" || !prompt.trim()) return "Xəta: 'prompt' boşdur.";

      const cfg = loadConfig();
      if (!cfg.imageModel) {
        return "Xəta: Şəkil modeli ayarlanmayıb. İstifadəçi 'API / Model' bölməsində 'Şəkil Modeli' sahəsini doldurmalıdır.";
      }
      if (!cfg.apiKey) return "Xəta: API açarı daxil edilməyib.";

      const body = { model: cfg.imageModel, prompt: prompt.trim(), n: 1 };
      if (typeof size === "string" && size.trim()) body.size = size.trim();

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const res = await fetch(`${cfg.apiUrl.replace(/\/+$/, "")}/images/generations`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${cfg.apiKey}`
          },
          body: JSON.stringify(body),
          signal: controller.signal
        });
        if (!res.ok) {
          const errText = await res.text();
          return `Şəkil API xətası (${res.status}): ${errText.slice(0, 300)}`;
        }

        const data = await res.json();
        const item = data?.data?.[0];
        const src = item?.b64_json ? `data:image/png;base64,${item.b64_json}` : item?.url;
        if (!src) return "Xəta: API cavabında şəkil tapılmadı (bu xidmət şəkil generasiyasını dəstəkləməyə bilər).";

        window.dispatchEvent(new CustomEvent("glairen-image", { detail: { src, prompt: prompt.trim() } }));
        return "Şəkil yaradıldı və istifadəçiyə göstərildi.";
      } catch (err) {
        if (err.name === "AbortError") return "Xəta: şəkil generasiyası vaxt limitini keçdi.";
        return `Şəkil sorğusu uğursuz oldu (CORS və ya şəbəkə ola bilər): ${err.message}`;
      } finally {
        clearTimeout(timer);
      }
    }
  }
];
