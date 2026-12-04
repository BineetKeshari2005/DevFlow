import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in with GitHub to continue." }, { status: 401 });

  try {
    const user = await db.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, avatar: true, githubConnection: { select: { githubLogin: true, status: true } } },
    });
    if (!user) return NextResponse.json({ error: "Session expired. Sign in again." }, { status: 401 });
    return NextResponse.json({ user: { id: user.id, name: user.name, email: user.email, avatar: user.avatar }, github: user.githubConnection ? { login: user.githubConnection.githubLogin, connected: user.githubConnection.status === "CONNECTED" } : null });
  } catch {
    return NextResponse.json({ error: "The account service is unavailable. Check the database setup." }, { status: 503 });
  }
}
