export class AIProviderNotConfiguredError extends Error {
  constructor() {
    super("AI provider is not configured.");
    this.name = "AIProviderNotConfiguredError";
  }
}

export class AIProviderRequestError extends Error {
  constructor() {
    super("AI provider request failed.");
    this.name = "AIProviderRequestError";
  }
}

export interface AIProvider {
  generateStructured(input: { system: string; user: string }): Promise<unknown>;
}

class OpenAICompatibleProvider implements AIProvider {
  constructor(private readonly apiKey: string, private readonly baseUrl: string, private readonly model: string) {}

  async generateStructured(input: { system: string; user: string }) {
    const response = await fetch(`${this.baseUrl.replace(/\/+$/, "")}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: this.model,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: input.system },
          { role: "user", content: input.user },
        ],
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) throw new AIProviderRequestError();

    try {
      const payload = await response.json() as { choices?: Array<{ message?: { content?: unknown } }> };
      const content = payload.choices?.[0]?.message?.content;
      if (typeof content !== "string") throw new AIProviderRequestError();
      return JSON.parse(content) as unknown;
    } catch {
      throw new AIProviderRequestError();
    }
  }
}

export function createAIProvider(): AIProvider {
  const providerName = process.env.AI_PROVIDER || "openai-compatible";
  const apiKey = process.env.AI_API_KEY;
  const model = process.env.AI_MODEL;
  const baseUrl = process.env.AI_API_BASE_URL || "https://api.openai.com/v1";
  if (providerName !== "openai-compatible" || !apiKey || !model) throw new AIProviderNotConfiguredError();
  try {
    const url = new URL(baseUrl);
    if (!["https:", "http:"].includes(url.protocol) || (process.env.NODE_ENV === "production" && url.protocol !== "https:")) throw new Error();
  } catch {
    throw new AIProviderNotConfiguredError();
  }
  return new OpenAICompatibleProvider(apiKey, baseUrl, model);
}
