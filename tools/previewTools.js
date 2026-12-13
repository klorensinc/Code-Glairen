import { getFile } from "./fsTools.js";

const PREVIEWABLE = /\.(html?|svg)$/i;

export const previewTools = [
  {
    definition: {
      type: "function",
      function: {
        name: "preview_file",
        description:
          "Virtual fayl sistemindəki .html və ya .svg fayl üçün istifadəçiyə önbaxış düyməsi göstərir. Canvas animasiyası olan .html üçün istifadəçi önbaxışdan video (.webm) və PNG yükləyə bilər.",
        parameters: {
          type: "object",
          properties: {
            filename: { type: "string", description: "Önbaxış ediləcək fayl (məs: animasiya.html)" }
          },
          required: ["filename"]
        }
      }
    },
    execute: async ({ filename }) => {
      if (typeof filename !== "string" || !PREVIEWABLE.test(filename.trim())) {
        return "Xəta: önbaxış yalnız .html, .htm və .svg faylları üçündür.";
      }
      const name = filename.trim();
      if (getFile(name) === null) {
        return `Xəta: '${name}' adlı fayl tapılmadı. Əvvəlcə write_file ilə yarat.`;
      }
      window.dispatchEvent(new CustomEvent("glairen-preview", { detail: { filename: name } }));
      return `Önbaxış düyməsi istifadəçiyə göstərildi: ${name}`;
    }
  }
];
