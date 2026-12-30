import { NextResponse } from "next/server";
import { executeBriefAnalysis } from "@/lib/pipeline";
import { AnalyzeRequestSchema } from "@/lib/types";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = AnalyzeRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid request payload",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const briefVersion = await executeBriefAnalysis(parsed.data);
    return NextResponse.json({ version: briefVersion });
  } catch (err) {
    console.error("[/api/analyze] error:", err);
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to analyze project request",
      },
      { status: 500 }
    );
  }
}
