export type LimitedJsonResult = { status: "ok"; value: unknown } | { status: "too_large" } | { status: "invalid" };

export async function readJsonLimited(request: Request, maxBytes: number): Promise<LimitedJsonResult> {
  const declaredLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) return { status: "too_large" };
  if (!request.body) return { status: "invalid" };

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return { status: "too_large" };
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { status: "ok", value: JSON.parse(text) as unknown };
  } catch {
    return { status: "invalid" };
  } finally {
    reader.releaseLock();
  }
}
