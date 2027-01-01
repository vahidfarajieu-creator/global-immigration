/**
 * Model access through any OpenAI-compatible chat completions endpoint (set AI_BASE_URL, AI_API_KEY, AI_MODEL).
 * With nothing configured the assistant runs in "sources only" mode and shows the matching verified passages.
 */
export interface ChatMessage { role: "system" | "user" | "assistant"; content: string }
export interface Llm {
  provider: string;
  model: string;
  chat(messages: ChatMessage[]): Promise<{ text: string; inputTokens?: number; outputTokens?: number }>;
}

export function llmFromEnv(env: NodeJS.ProcessEnv = process.env, fetcher: typeof fetch = fetch): Llm | null {
  const base = env.AI_BASE_URL?.trim().replace(/\/+$/, "");
  const key = env.AI_API_KEY?.trim();
  const model = env.AI_MODEL?.trim();
  if (!base || !key || !model) return null;
  return {
    provider: new URL(base).hostname.slice(0, 40),
    model: model.slice(0, 80),
    async chat(messages) {
      const res = await fetcher(`${base}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
        body: JSON.stringify({ model, messages, temperature: 0.1, max_tokens: 900 }),
        signal: AbortSignal.timeout(45_000),
      });
      if (!res.ok) throw new Error(`llm_http_${res.status}`);
      const j = (await res.json()) as { choices?: { message?: { content?: string } }[]; usage?: { prompt_tokens?: number; completion_tokens?: number } };
      return { text: j.choices?.[0]?.message?.content?.trim() ?? "", inputTokens: j.usage?.prompt_tokens, outputTokens: j.usage?.completion_tokens };
    },
  };
}
