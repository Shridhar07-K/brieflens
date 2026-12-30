import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { ingestAndAnalyzeMessages, listProjectsForUser } from "@/lib/service";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const projects = listProjectsForUser(user.id);
  return NextResponse.json({ projects });
}

const CreateProjectSchema = z.object({
  rawText: z.string().min(8, "Please paste a client message (at least 8 characters)."),
  channelHint: z.enum(["auto", "whatsapp", "email", "paste"]).optional().default("auto"),
  title: z.string().max(120).optional(),
  clientName: z.string().max(80).optional(),
  statedBudget: z.number().int().positive().optional(),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const parsed = CreateProjectSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const result = await ingestAndAnalyzeMessages({
      developer: user,
      rawText: parsed.data.rawText,
      channelHint: parsed.data.channelHint,
      title: parsed.data.title,
      clientName: parsed.data.clientName,
      statedBudget: parsed.data.statedBudget,
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("[POST /api/projects] error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to analyze project" },
      { status: 500 }
    );
  }
}
