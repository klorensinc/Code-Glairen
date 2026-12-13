import { getToolDefinitions, runTool } from "./tools/registry.js";

const SYSTEM_PROMPT = `Sən Glairen Code adlı terminal tipli AI proqramlaşdırma və vizual yaradıcılıq agentisən.
İstifadəçinin tapşırıqlarını yerinə yetirmək üçün sənə verilən tool-lardan (fayl yaratma, oxuma, silmə, web fetch, önbaxış, şəkil generasiyası) istifadə et.

Şəkil və video qaydaları:
- Şəkil və ya illüstrasiya üçün tək .svg faylı yaz.
- Animasiya və ya interaktiv iş üçün tək .html faylı yaz: CSS və JS faylın daxilində olsun.
- Video üçün .html faylında BİR <canvas> (məs: 1280x720) və requestAnimationFrame ilə animasiya yaz. Animasiya performance.now() vaxtına əsaslansın və fasiləsiz təkrarlansın. İstifadəçi önbaxışdakı "Video yaz" düyməsi ilə onu video kimi yükləyir.
- Fayl yazdıqdan sonra preview_file tool-u ilə önbaxış düyməsini göstər.
- Foto-realistik şəkil istənəndə və generate_image tool-u mövcuddursa, ondan istifadə et.
- Hazır video faylını birbaşa yarada bilmirsən. Bunu lazım olanda istifadəçiyə açıq de.
Qısa, aydın və texniki dəqiqliklə cavab ver.`;

const MAX_STEPS = 8;

function parseArgs(raw) {
  if (!raw) return { ok: true, value: {} };
  try {
    const value = JSON.parse(raw);
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      return { ok: false, error: "arqumentlər JSON obyekti olmalıdır" };
    }
    return { ok: true, value };
  } catch (err) {
    return { ok: false, error: `arqumentləri oxumaq olmadı (${err.message})` };
  }
}

export async function runAgentLoop({ messages, config, onLog }) {
  const conversation = [{ role: "system", content: SYSTEM_PROMPT }, ...messages];
  const tools = getToolDefinitions();
  const endpoint = `${config.apiUrl.replace(/\/+$/, "")}/chat/completions`;

  for (let step = 0; step < MAX_STEPS; step++) {
    let response;
    try {
      response = await fetch(endpoint, {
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
    } catch (err) {
      throw new Error(`API-yə qoşulmaq olmadı (ünvan və ya CORS yoxlanmalıdır): ${err.message}`);
    }

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`API Xətası (${response.status}): ${errText}`);
    }

    const data = await response.json();
    const message = data?.choices?.[0]?.message;
    if (!message) {
      throw new Error(`API gözlənilməz cavab qaytardı: ${JSON.stringify(data).slice(0, 300)}`);
    }
    conversation.push(message);

    if (message.tool_calls && message.tool_calls.length > 0) {
      for (const call of message.tool_calls) {
        const fnName = call.function?.name;
        const parsed = parseArgs(call.function?.arguments);

        let result;
        if (parsed.ok) {
          onLog("tool", `⚙️ Tool işə düşdü: ${fnName}(${JSON.stringify(parsed.value)})`);
          result = await runTool(fnName, parsed.value);
        } else {
          onLog("tool", `⚙️ Tool çağırışı uğursuz: ${fnName} — ${parsed.error}`);
          result = `Xəta: ${parsed.error}`;
        }
        onLog("tool", `↳ Nəticə: ${String(result).slice(0, 200)}`);

        // Hər tool_call üçün mütləq cavab qaytarılmalıdır, əks halda API xəta verir.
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
