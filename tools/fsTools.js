const STORAGE_KEY = "glairen_vfs_files";

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

// Virtual fayl sistemini oxuyur. localStorage xarab/əlçatmaz olsa boş obyekt qaytarır.
export function getVFS() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

// Fayl məzmununu qaytarır, fayl yoxdursa null.
export function getFile(filename) {
  const name = cleanName(filename);
  const vfs = getVFS();
  return name && hasOwn(vfs, name) ? vfs[name] : null;
}

function saveVFS(vfs) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(vfs));
  window.dispatchEvent(new Event("vfs-updated"));
}

function cleanName(filename) {
  if (typeof filename !== "string") return null;
  const name = filename.trim();
  if (!name || name === "__proto__") return null;
  return name;
}

export const fsTools = [
  {
    definition: {
      type: "function",
      function: {
        name: "list_files",
        description: "Virtual fayl sistemindəki bütün faylların siyahısını qaytarır.",
        parameters: { type: "object", properties: {} }
      }
    },
    execute: async () => {
      const files = Object.keys(getVFS());
      return files.length ? JSON.stringify(files) : "Qovluq boşdur.";
    }
  },
  {
    definition: {
      type: "function",
      function: {
        name: "write_file",
        description: "Yeni fayl yaradır və ya mövcud faylın məzmununu yeniləyir.",
        parameters: {
          type: "object",
          properties: {
            filename: { type: "string", description: "Faylın adı (məs: index.html)" },
            content: { type: "string", description: "Faylın içindəki mətn və ya kod" }
          },
          required: ["filename", "content"]
        }
      }
    },
    execute: async ({ filename, content }) => {
      const name = cleanName(filename);
      if (!name) return "Xəta: 'filename' boş və ya yanlışdır.";

      const text =
        typeof content === "string"
          ? content
          : content == null
            ? ""
            : JSON.stringify(content, null, 2);

      const vfs = getVFS();
      vfs[name] = text;
      try {
        saveVFS(vfs);
      } catch (err) {
        return `Xəta: fayl yadda saxlanılmadı (yaddaş dolu ola bilər): ${err.message}`;
      }
      return `Uğurla yazıldı: ${name} (${text.length} simvol)`;
    }
  },
  {
    definition: {
      type: "function",
      function: {
        name: "read_file",
        description: "Verilmiş faylın məzmununu oxuyur.",
        parameters: {
          type: "object",
          properties: {
            filename: { type: "string", description: "Oxunacaq faylın adı" }
          },
          required: ["filename"]
        }
      }
    },
    execute: async ({ filename }) => {
      const name = cleanName(filename);
      const vfs = getVFS();
      return name && hasOwn(vfs, name)
        ? vfs[name]
        : `Xəta: '${filename}' adlı fayl tapılmadı.`;
    }
  },
  {
    definition: {
      type: "function",
      function: {
        name: "delete_file",
        description: "Virtual fayl sistemindən faylı silir.",
        parameters: {
          type: "object",
          properties: {
            filename: { type: "string", description: "Silinəcək faylın adı" }
          },
          required: ["filename"]
        }
      }
    },
    execute: async ({ filename }) => {
      const name = cleanName(filename);
      const vfs = getVFS();
      if (!name || !hasOwn(vfs, name)) return `Xəta: '${filename}' tapılmadı.`;
      delete vfs[name];
      try {
        saveVFS(vfs);
      } catch (err) {
        return `Xəta: silmə yadda saxlanılmadı: ${err.message}`;
      }
      return `Silindi: ${name}`;
    }
  }
];
