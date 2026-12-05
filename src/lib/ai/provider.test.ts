import assert from "node:assert/strict";
import test from "node:test";
import { resolveAIProviderConfig } from "./provider.ts";

test("selects Gemini from GEMINI_API_KEY alone with its compatible endpoint and default model", () => {
  assert.deepEqual(resolveAIProviderConfig({ GEMINI_API_KEY: "test-gemini-key" }), {
    provider: "gemini",
    apiKey: "test-gemini-key",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/",
    model: "gemini-4-hydrogen",
  });
});

test("allows the Gemini model and endpoint to be overridden", () => {
  const config = resolveAIProviderConfig({ GEMINI_API_KEY: "test-gemini-key", GEMINI_MODEL: "gemini-3.8-flash", GEMINI_API_BASE_URL: "https://proxy.example/v1" });
  assert.equal(config?.model, "gemini-3.8-flash");
  assert.equal(config?.baseUrl, "https://proxy.example/v1");
});

test("retains explicit OpenAI-compatible provider configuration", () => {
  const config = resolveAIProviderConfig({ AI_PROVIDER: "openai-compatible", AI_API_KEY: "test-openai-key", AI_API_BASE_URL: "https://api.example/v1", AI_MODEL: "model-x", GEMINI_API_KEY: "unused-key" });
  assert.deepEqual(config, { provider: "openai-compatible", apiKey: "test-openai-key", baseUrl: "https://api.example/v1", model: "model-x" });
});

test("returns no config when credentials required by the selected provider are missing", () => {
  assert.equal(resolveAIProviderConfig({ AI_PROVIDER: "openai-compatible", AI_API_KEY: "key" }), null);
  assert.equal(resolveAIProviderConfig({ AI_PROVIDER: "unknown", GEMINI_API_KEY: "key" }), null);
});
