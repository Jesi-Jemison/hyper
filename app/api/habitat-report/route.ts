import { NextResponse } from "next/server";
import { reportJob } from "@/lib/habitat-report.mjs";
export const runtime = "nodejs";
export const maxDuration = 60;
export async function POST(request: Request) {
  const reply = (status: number) =>
    NextResponse.json(
      { ok: status === 200 },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  if (process.env.VERCEL_ENV !== "production") return reply(403);
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer ([0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12})$/)?.[1];
  if (!token) return reply(401);
  try {
    return reply((await reportJob(token)) ? 200 : 403);
  } catch {
    return reply(502);
  }
}
