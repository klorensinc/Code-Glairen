const MAX_CHARS = 4000;
const TIMEOUT_MS = 15000;

export const webTools = [
  {
    definition: {
      type: "function",
      function: {
        name: "fetch_url",
        description: "Verilmiş URL-dən açıq mətni və ya API cavabını çəkir.",
        parameters: {
          type: "object",
          properties: {
            url: { type: "string", description: "Sorğu göndəriləcək tam URL (https://...)" }
          },
          required: ["url"]
        }
      }
    },
    execute: async ({ url }) => {
      let parsed;
      try {
        parsed = new URL(url);
      } catch {
        return "Xəta: düzgün URL deyil. Tam ünvan yaz (məs: https://example.com).";
      }
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return "Xəta: yalnız http və https ünvanları dəstəklənir.";
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      try {
        const res = await fetch(parsed.href, { signal: controller.signal });
        const text = await res.text();
        const body =
          text.length > MAX_CHARS
            ? `${text.slice(0, MAX_CHARS)}\n...[kəsildi, ümumi ${text.length} simvol]`
            : text;
        return res.ok ? body : `HTTP ${res.status} ${res.statusText}\n${body}`;
      } catch (err) {
        if (err.name === "AbortError") {
          return `Xəta: sorğu ${TIMEOUT_MS / 1000} saniyədən çox çəkdi (timeout).`;
        }
        return `URL oxunarkən xəta (çox güman ki, CORS və ya şəbəkə problemi): ${err.message}`;
      } finally {
        clearTimeout(timer);
      }
    }
  }
];
