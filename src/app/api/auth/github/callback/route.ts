import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { githubRequest, GitHubUserSchema } from "@/lib/github/client";
import { encryptGitHubToken } from "@/lib/auth/token-encryption";
import { setSessionCookie } from "@/lib/auth/session";
import { getAppOrigin } from "@/lib/auth/config";

const STATE_COOKIE = "devflow_oauth_state";
const TokenResponseSchema = z.object({ access_token: z.string().min(1), token_type: z.string(), scope: z.string() });

function finish(request: NextRequest, result: string) {
  const response = NextResponse.redirect(new URL(`/?github=${result}`, request.url));
  response.cookies.set(STATE_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/api/auth/github/callback", maxAge: 0 });
  return response;
}

export async function GET(request: NextRequest) {
  const stateCookie = request.cookies.get(STATE_COOKIE)?.value;
  const stateParam = request.nextUrl.searchParams.get("state");
  const code = request.nextUrl.searchParams.get("code");
  const oauthError = request.nextUrl.searchParams.get("error");
  if (oauthError) return finish(request, "denied");
  if (!code || !stateCookie || !stateParam) return finish(request, "invalid_state");
  const expected = Buffer.from(stateCookie);
  const actual = Buffer.from(stateParam);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return finish(request, "invalid_state");

  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  const appOrigin = getAppOrigin();
  if (!clientId || !clientSecret || !appOrigin) return finish(request, "setup_error");

  try {
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, code, redirect_uri: new URL("/api/auth/github/callback", appOrigin).toString() }),
      cache: "no-store",
    });
    if (!tokenResponse.ok) return finish(request, "oauth_error");
    const token = TokenResponseSchema.safeParse(await tokenResponse.json());
    if (!token.success) return finish(request, "oauth_error");
    if (!token.data.scope.split(",").includes("read:user")) return finish(request, "scope_error");

    const profileResponse = await githubRequest("/user", token.data.access_token);
    const parsedProfile = GitHubUserSchema.safeParse(await profileResponse.json());
    if (!parsedProfile.success) return finish(request, "profile_error");
    const profile = parsedProfile.data;
    const githubUserId = String(profile.id);
    const existingConnection = await db.gitHubConnection.findUnique({ where: { githubUserId } });
    const userData = {
      name: profile.name ?? profile.login,
      email: null,
      avatar: profile.avatar_url ?? null,
    };
    const user = existingConnection
      ? await db.user.update({ where: { id: existingConnection.userId }, data: userData })
      : await db.user.create({ data: userData });

    await db.gitHubConnection.upsert({
      where: { userId: user.id },
      create: { userId: user.id, githubUserId, githubLogin: profile.login, encryptedAccessToken: encryptGitHubToken(token.data.access_token), status: "CONNECTED" },
      update: { githubUserId, githubLogin: profile.login, encryptedAccessToken: encryptGitHubToken(token.data.access_token), status: "CONNECTED" },
    });

    const response = finish(request, "connected");
    setSessionCookie(response, user.id);
    return response;
  } catch {
    return finish(request, "setup_error");
  }
}
