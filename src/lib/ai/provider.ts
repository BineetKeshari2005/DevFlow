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

export type AIProviderConfig = { provider: "gemini" | "openai-compatible"; apiKey: string; baseUrl: string; model: string };

const GEMINI_OPENAI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai/";
const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";

export function resolveAIProviderConfig(env: Record<string, string | undefined> = process.env): AIProviderConfig | null {
  const requestedProvider = env.AI_PROVIDER?.trim();
  const geminiSelected = requestedProvider === "gemini" ||
    ((requestedProvider === undefined || requestedProvider === "" || requestedProvider === "openai-compatible") && !env.AI_API_KEY && Boolean(env.GEMINI_API_KEY));
  if (geminiSelected) {
    const apiKey = env.GEMINI_API_KEY || env.AI_API_KEY;
    if (!apiKey) return null;
    return {
      provider: "gemini",
      apiKey,
      baseUrl: env.GEMINI_API_BASE_URL || GEMINI_OPENAI_BASE_URL,
      model: env.GEMINI_MODEL || env.AI_MODEL || DEFAULT_GEMINI_MODEL,
    };
  }

  const provider = requestedProvider || "openai-compatible";
  if (provider !== "openai-compatible" || !env.AI_API_KEY || !env.AI_MODEL) return null;
  return {
    provider: "openai-compatible",
    apiKey: env.AI_API_KEY,
    baseUrl: env.AI_API_BASE_URL || "https://api.openai.com/v1",
    model: env.AI_MODEL,
  };
}

class OpenAICompatibleProvider implements AIProvider {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly model: string;

  constructor(apiKey: string, baseUrl: string, model: string) {
    this.apiKey = apiKey;
    this.baseUrl = baseUrl;
    this.model = model;
  }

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
  const config = resolveAIProviderConfig();
  if (!config) throw new AIProviderNotConfiguredError();
  try {
    const url = new URL(config.baseUrl);
    if (!["https:", "http:"].includes(url.protocol) || (process.env.NODE_ENV === "production" && url.protocol !== "https:")) throw new Error();
  } catch {
    throw new AIProviderNotConfiguredError();
  }
  return new OpenAICompatibleProvider(config.apiKey, config.baseUrl, config.model);
}
