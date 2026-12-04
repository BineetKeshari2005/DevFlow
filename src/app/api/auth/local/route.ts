import { scryptSync, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { setSessionCookie } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { readJsonLimited } from "@/lib/http/read-json-limited";

const LoginSchema = z.object({
  name: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(256),
});
const attempts = new Map<string, { count: number; resetsAt: number }>();
const LOCAL_SALT = "devflow-local-only-auth-v1";

function isLoopback(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV !== "development") return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!isLoopback(request.nextUrl.hostname)) return NextResponse.json({ error: "Local sign-in is only available from this computer." }, { status: 403 });

  const configuredName = process.env.LOCAL_ADMIN_NAME;
  const configuredPassword = process.env.LOCAL_ADMIN_PASSWORD;
  if (!configuredName || !configuredPassword) return NextResponse.json({ error: "Local admin credentials are not configured." }, { status: 503 });

  const requestBody = await readJsonLimited(request, 4_096);
  if (requestBody.status === "too_large") return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  const parsedBody = LoginSchema.safeParse(requestBody.status === "ok" ? requestBody.value : null);
  if (!parsedBody.success) return NextResponse.json({ error: "Enter a name and password." }, { status: 400 });

  const address = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.nextUrl.hostname;
  const now = Date.now();
  const previous = attempts.get(address);
  const current = previous && previous.resetsAt > now ? previous : { count: 0, resetsAt: now + 5 * 60 * 1000 };
  if (current.count >= 8) return NextResponse.json({ error: "Too many sign-in attempts. Wait five minutes and try again." }, { status: 429 });
  current.count += 1;
  attempts.set(address, current);

  const supplied = scryptSync(`${parsedBody.data.name}\0${parsedBody.data.password}`, LOCAL_SALT, 32);
  const expected = scryptSync(`${configuredName}\0${configuredPassword}`, LOCAL_SALT, 32);
  if (!timingSafeEqual(supplied, expected)) return NextResponse.json({ error: "Name or password is incorrect." }, { status: 401 });
  attempts.delete(address);

  try {
    const user = await db.user.upsert({
      where: { id: "local-admin" },
      create: { id: "local-admin", name: configuredName },
      update: { name: configuredName },
      select: { id: true },
    });
    const response = NextResponse.json({ ok: true });
    setSessionCookie(response, user.id);
    return response;
  } catch {
    return NextResponse.json({ error: "The account could not be created. Check that PostgreSQL is running and DATABASE_URL is set." }, { status: 503 });
  }
}
