import assert from "node:assert/strict";
import test from "node:test";
import { readJsonLimited } from "./read-json-limited.ts";

test("parses JSON within the byte limit", async () => {
  const request = new Request("http://localhost/api", { method: "POST", body: JSON.stringify({ value: "ok" }), headers: { "Content-Type": "application/json" } });
  assert.deepEqual(await readJsonLimited(request, 100), { status: "ok", value: { value: "ok" } });
});

test("rejects oversized bodies even without a content-length header", async () => {
  const request = new Request("http://localhost/api", { method: "POST", body: "x".repeat(100) });
  assert.deepEqual(await readJsonLimited(request, 20), { status: "too_large" });
});

test("rejects malformed JSON", async () => {
  const request = new Request("http://localhost/api", { method: "POST", body: "{bad" });
  assert.deepEqual(await readJsonLimited(request, 20), { status: "invalid" });
});
