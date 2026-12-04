import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in to view this analysis." }, { status: 401 });
  const { id } = await params;
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id)) return NextResponse.json({ error: "Analysis not found." }, { status: 404 });
  try {
    const analysis = await db.analysis.findFirst({
      where: { id, userId },
      select: { id: true, type: true, externalReference: true, inputMetadata: true, result: true, createdAt: true, repository: { select: { fullName: true } } },
    });
    if (!analysis) return NextResponse.json({ error: "Analysis not found." }, { status: 404 });
    return NextResponse.json({ analysis }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "The analysis history service is unavailable. Check the database setup." }, { status: 503 });
  }
}
