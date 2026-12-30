import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { readDB } from "@/lib/db/store";
import { ingestAndAnalyzeMessages } from "@/lib/service";

const IngestSchema = z.object({
  rawText: z.string().min(4),
  channelHint: z.enum(["auto", "whatsapp", "email", "paste"]).optional().default("auto"),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const db = readDB();
  const existing = db.projects.find((p) => p.id === id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.ownerId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const parsed = IngestSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Please provide message text." }, { status: 400 });
    }
    const result = await ingestAndAnalyzeMessages({
      developer: user,
      existingProjectId: id,
      rawText: parsed.data.rawText,
      channelHint: parsed.data.channelHint,
    });
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to ingest messages" },
      { status: 500 }
    );
  }
}
