import { fsTools } from "./fsTools.js";
import { webTools } from "./webTools.js";

const allTools = [...fsTools, ...webTools];

export function getToolDefinitions() {
  return allTools.map((t) => t.definition);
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
