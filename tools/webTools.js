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
      try {
        const res = await fetch(url);
        const text = await res.text();
        return text.slice(0, 4000);
      } catch (err) {
        return `URL oxunarkən xəta (CORS və ya şəbəkə): ${err.message}`;
      }
    }
  }
];
