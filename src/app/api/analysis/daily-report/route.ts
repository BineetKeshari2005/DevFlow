import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUserId } from "@/lib/auth/session";
import { decryptGitHubToken } from "@/lib/auth/token-encryption";
import { AIProviderNotConfiguredError, AIProviderRequestError, createAIProvider } from "@/lib/ai/provider";
import { generateDailyReport } from "@/lib/ai/daily-report";
import { db } from "@/lib/db";
import { githubErrorResponse, githubRequest } from "@/lib/github/client";
import { GitHubEventsSchema, normalizeGitHubEvents } from "@/lib/github/activity";
import { readJsonLimited } from "@/lib/http/read-json-limited";

const DateText = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
});
const RequestSchema = z.object({ from: DateText, to: DateText });
export const maxDuration = 60;

export async function POST(request: NextRequest) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "Sign in with GitHub to generate a daily report." }, { status: 401 });
  const requestBody = await readJsonLimited(request, 4_096);
  if (requestBody.status === "too_large") return NextResponse.json({ error: "Request is too large." }, { status: 413 });
  const body = RequestSchema.safeParse(requestBody.status === "ok" ? requestBody.value : null);
  if (!body.success) return NextResponse.json({ error: "Choose a valid start and end date." }, { status: 400 });

  const from = new Date(`${body.data.from}T00:00:00.000Z`);
  const until = new Date(`${body.data.to}T00:00:00.000Z`);
  until.setUTCDate(until.getUTCDate() + 1);
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const oldestAllowed = new Date(today);
  oldestAllowed.setUTCDate(oldestAllowed.getUTCDate() - 89);
  const dayCount = Math.ceil((until.getTime() - from.getTime()) / 86_400_000);
  if (from > today || until <= from || dayCount > 7) return NextResponse.json({ error: "Choose a date range of up to 7 days that ends today or earlier." }, { status: 400 });
  if (from < oldestAllowed) return NextResponse.json({ error: "GitHub activity reports are available for the last 90 days only." }, { status: 400 });

  let provider;
  try { provider = createAIProvider(); }
  catch (error) {
    if (error instanceof AIProviderNotConfiguredError) return NextResponse.json({ error: "Configure an AI provider before generating reports." }, { status: 503 });
    return NextResponse.json({ error: "AI provider setup is invalid." }, { status: 503 });
  }

  try {
    const connection = await db.gitHubConnection.findUnique({ where: { userId } });
    if (!connection?.encryptedAccessToken || connection.status !== "CONNECTED" || !connection.githubLogin) return NextResponse.json({ error: "Connect GitHub before generating a report." }, { status: 409 });
    const token = decryptGitHubToken(connection.encryptedAccessToken);
    const collected: unknown[] = [];
    let hitEventLimit = false;
    for (let page = 1; page <= 3; page += 1) {
      const response = await githubRequest(`/users/${encodeURIComponent(connection.githubLogin)}/events/public?per_page=100&page=${page}`, token);
      const parsed = GitHubEventsSchema.safeParse(await response.json());
      if (!parsed.success) return NextResponse.json({ error: "GitHub returned activity data in an unexpected format." }, { status: 502 });
      collected.push(...parsed.data);
      if (parsed.data.length < 100 || (parsed.data.length > 0 && new Date(parsed.data[parsed.data.length - 1].created_at) < from)) break;
      if (page === 3) hitEventLimit = true;
    }

    const activities = normalizeGitHubEvents(collected, connection.githubLogin, from, until);
    const report = await generateDailyReport({ from: body.data.from, to: body.data.to, activities }, provider);
    const coverage = { source: "GitHub public user events", publicEventsOnly: true, maximumEventsChecked: 300, reachedEventLimit: hitEventLimit, activityCount: activities.length };
    const metadata = { from: body.data.from, to: body.data.to, coverage, activities };
    const { saved, analysis } = await db.$transaction(async (transaction) => {
      const saved = await transaction.dailyReport.upsert({
        where: { userId_date: { userId, date: from } },
        create: { userId, date: from, reportContent: report.progressSummary, activityMetadata: metadata },
        update: { reportContent: report.progressSummary, activityMetadata: metadata },
        select: { id: true, date: true, createdAt: true },
      });
      const analysis = await transaction.analysis.create({
        data: { userId, type: "DAILY_REPORT", externalReference: `${body.data.from}/${body.data.to}`, inputMetadata: { from: body.data.from, to: body.data.to, coverage }, result: { report, activities } },
        select: { id: true },
      });
      return { saved, analysis };
    });
    return NextResponse.json({ dailyReportId: saved.id, analysisId: analysis.id, createdAt: saved.createdAt, period: { from: body.data.from, to: body.data.to }, coverage, activities, report });
  } catch (error) {
    if (error instanceof AIProviderRequestError) return NextResponse.json({ error: "The AI provider could not generate a report. Try again later." }, { status: 502 });
    if (error instanceof Error && error.name === "ZodError") return NextResponse.json({ error: "A connected service returned malformed data." }, { status: 502 });
    if (error instanceof Error && error.name.startsWith("PrismaClient")) return NextResponse.json({ error: "The report could not be saved. Check the database setup." }, { status: 503 });
    return githubErrorResponse(error);
  }
}
