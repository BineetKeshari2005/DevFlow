import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getAppOrigin } from "@/lib/auth/config";

const STATE_COOKIE = "devflow_oauth_state";

export async function GET() {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const appOrigin = getAppOrigin();
  if (!clientId || !appOrigin) {
    return NextResponse.json({ error: "GitHub sign-in is not configured yet." }, { status: 503 });
  }

  const state = randomBytes(32).toString("hex");
  const callback = new URL("/api/auth/github/callback", appOrigin);
  const authorize = new URL("https://github.com/login/oauth/authorize");
  authorize.searchParams.set("client_id", clientId);
  authorize.searchParams.set("redirect_uri", callback.toString());
  authorize.searchParams.set("scope", "read:user");
  authorize.searchParams.set("state", state);

  const response = NextResponse.redirect(authorize);
  response.cookies.set(STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth/github/callback",
    maxAge: 600,
  });
  return response;
}
