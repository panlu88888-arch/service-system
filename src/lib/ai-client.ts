import { validateAiImage } from "./ai-image";

export type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string; detail?: "high" } };

export type Message = {
  role: "system" | "user" | "assistant";
  content: string | ContentPart[];
};

type AiOptions = { model: "chat" | "vision"; temperature: number };
type ChatChoice = { message?: { content?: string }; delta?: { content?: string } };
type ChatResponse = { choices?: ChatChoice[]; error?: unknown };

async function requestCompletion(messages: Message[], options: AiOptions, stream: boolean) {
  const baseUrl = process.env.AI_BASE_URL;
  const apiKey = process.env.AI_API_KEY;
  const model = options.model === "vision" ? process.env.AI_VISION_MODEL : process.env.AI_CHAT_MODEL;
  if (!baseUrl || !apiKey || !model) {
    throw new Error("AI 服务尚未配置");
  }

  for (const message of messages) {
    if (Array.isArray(message.content)) {
      for (const part of message.content) {
        if (part.type === "image_url") validateAiImage(part.image_url.url);
      }
    }
  }

  const endpoint = new URL(baseUrl.replace(/\/+$/, "") + "/chat/completions");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model, messages, temperature: options.temperature, stream }),
    cache: "no-store",
    signal: AbortSignal.timeout(120_000),
    redirect: "error",
  });
  if (!response.ok) {
    await response.body?.cancel();
    throw new Error(`AI 服务请求失败（HTTP ${response.status}）`);
  }
  return response;
}

export const aiClient = {
  async invoke(messages: Message[], options: AiOptions) {
    const response = await requestCompletion(messages, options, false);
    const result: ChatResponse = await response.json();
    const content = result.choices?.[0]?.message?.content;
    if (typeof content !== "string") throw new Error("AI 服务未返回文本");
    return { content };
  },

  async *stream(messages: Message[], options: AiOptions) {
    const response = await requestCompletion(messages, options, true);
    if (!response.body || !response.headers.get("content-type")?.includes("text/event-stream")) {
      await response.body?.cancel();
      throw new Error("AI 服务未返回事件流");
    }

    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let pending = "";
    try {
      for (;;) {
        const { value, done } = await reader.read();
        const lines = (pending + (value ?? "")).split("\n");
        pending = done ? "" : lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (data === "[DONE]") return;
          if (!data) continue;
          const result: ChatResponse = JSON.parse(data);
          if (result.error) throw new Error("AI 事件流返回错误");
          const content = result.choices?.[0]?.delta?.content;
          if (typeof content === "string" && content) yield { content };
        }
        if (done) return;
      }
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
  },
};
