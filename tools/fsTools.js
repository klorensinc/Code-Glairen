const STORAGE_KEY = "glairen_vfs_files";

function getVFS() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
}

function saveVFS(vfs) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(vfs));
  window.dispatchEvent(new Event("vfs-updated"));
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
      const vfs = getVFS();
      vfs[filename] = content;
      saveVFS(vfs);
      return `Uğurla yazıldı: ${filename} (${content.length} simvol)`;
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
      const vfs = getVFS();
      return vfs[filename] !== undefined
        ? vfs[filename]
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
      const vfs = getVFS();
      if (vfs[filename] === undefined) return `Xəta: '${filename}' tapılmadı.`;
      delete vfs[filename];
      saveVFS(vfs);
      return `Silindi: ${filename}`;
    }
  }
];
