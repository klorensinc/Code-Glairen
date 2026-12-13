import { fsTools } from "./fsTools.js";
import { webTools } from "./webTools.js";
import { previewTools } from "./previewTools.js";
import { imageTools } from "./imageTools.js";

const allTools = [...fsTools, ...webTools, ...previewTools, ...imageTools];

// `available` funksiyası olan tool-lar yalnız şərt ödənəndə modelə göstərilir.
const isAvailable = (t) => (typeof t.available === "function" ? t.available() : true);

export function getToolDefinitions() {
  return allTools.filter(isAvailable).map((t) => t.definition);
}

export async function runTool(name, args) {
  const tool = allTools.find((t) => t.definition.function.name === name);
  if (!tool) return `Xəta: '${name}' adlı tool tapılmadı.`;
  try {
    return await tool.execute(args || {});
  } catch (err) {
    return `Tool xətası (${name}): ${err.message}`;
  }
}
