import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("gitignore excludes local env files and common credential material", () => {
  const ignore = readFileSync(".gitignore", "utf8");
  for (const pattern of [".env*", "*.pem", "*.key", "*.p12", "*.pfx", "credentials.json", "secrets.json", "*.secret", "*.secrets"]) {
    assert.ok(ignore.includes(pattern), `Expected .gitignore to include ${pattern}`);
  }
  assert.ok(ignore.includes("!.env.example"), "The checked-in environment template should remain available.");
});
