import { getToolDefinitions, runTool } from "./tools/registry.js";

const SYSTEM_PROMPT = `Sən Glairen Code adlı terminal tipli AI proqramlaşdırma agentisən.
İstifadəçinin tapşırıqlarını yerinə yetirmək üçün sənə verilən tool-lardan (fayl yaratma, oxuma, silmə, web fetch) istifadə et.
Qısa, aydın və texniki dəqiqliklə cavab ver.`;

export async function runAgentLoop({ messages, config, onLog }) {
  const conversation = [{ role: "system", content: SYSTEM_PROMPT }, ...messages];
  const tools = getToolDefinitions();

  for (let step = 0; step < 8; step++) {
    const response = await fetch(`${config.apiUrl.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: config.model,
        messages: conversation,
        tools,
        tool_choice: "auto"
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`API Xətası (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const message = data.choices[0].message;
    conversation.push(message);

    if (message.tool_calls && message.tool_calls.length > 0) {
      for (const call of message.tool_calls) {
        const fnName = call.function.name;
        const fnArgs = JSON.parse(call.function.arguments || "{}");

        onLog("tool", `⚙️ Tool işə düşdü: ${fnName}(${JSON.stringify(fnArgs)})`);
        const result = await runTool(fnName, fnArgs);
        onLog("tool", `↳ Nəticə: ${String(result).slice(0, 200)}`);

        conversation.push({
          role: "tool",
          tool_call_id: call.id,
          content: String(result)
        });
      }
    } else {
      return message.content || "Əməliyyat tamamlandı.";
    }
  }

  return "Maksimum addım limitinə çatıldı.";
}
