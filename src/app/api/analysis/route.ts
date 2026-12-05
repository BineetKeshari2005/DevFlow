import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUserId } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { formatAnalysisTitle } from "@/lib/analysis/history";

const AnalysisTypeSchema = z.enum(["PULL_REQUEST", "ISSUE", "COMMIT_MESSAGE", "DAILY_REPORT"]);

function metadataRepositoryName(metadata: unknown) {
  if (typeof metadata !== "object" || metadata === null || !("repositoryFullName" in metadata)) return null;
  return typeof metadata.repositoryFullName === "string" ? metadata.repositoryFullName.slice(0, 201) : null;
}

export async function GET(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in to view your analysis history." }, { status: 401 });

  const typeParam = request.nextUrl.searchParams.get("type");
  const repositoryId = request.nextUrl.searchParams.get("repositoryId");
  const parsedType = typeParam && typeParam !== "ALL" ? AnalysisTypeSchema.safeParse(typeParam) : null;
  if (typeParam && typeParam !== "ALL" && !parsedType?.success) return NextResponse.json({ error: "Choose a valid analysis type." }, { status: 400 });
  if (repositoryId && repositoryId.length > 64) return NextResponse.json({ error: "Choose a valid repository." }, { status: 400 });

  try {
    if (repositoryId) {
      const ownedRepository = await db.repository.findFirst({ where: { id: repositoryId, userId }, select: { id: true } });
      if (!ownedRepository) return NextResponse.json({ error: "This repository is not available to your account." }, { status: 404 });
    }
    const [analyses, repositories] = await Promise.all([
      db.analysis.findMany({
        where: { userId, ...(parsedType?.success ? { type: parsedType.data } : {}), ...(repositoryId ? { repositoryId } : {}) },
        orderBy: { createdAt: "desc" },
        take: 100,
        select: { id: true, type: true, externalReference: true, inputMetadata: true, createdAt: true, repository: { select: { fullName: true } } },
      }),
      db.repository.findMany({ where: { userId }, orderBy: { fullName: "asc" }, select: { id: true, fullName: true } }),
    ]);
    return NextResponse.json({
      analyses: analyses.map((item) => ({ id: item.id, type: item.type, reference: item.externalReference, title: formatAnalysisTitle(item.inputMetadata, item.type, item.externalReference), createdAt: item.createdAt, repository: item.repository?.fullName ?? metadataRepositoryName(item.inputMetadata) })),
      repositories,
      hasMore: analyses.length === 100,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "The analysis history service is unavailable. Check the database setup." }, { status: 503 });
  }
}
