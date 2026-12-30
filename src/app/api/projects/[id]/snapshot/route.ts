import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { readDB } from "@/lib/db/store";
import { createManualSnapshot, hydrateProject } from "@/lib/service";

const SnapshotSchema = z.object({
  label: z.string().min(2).max(80).optional(),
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

  const body = await req.json().catch(() => ({}));
  const parsed = SnapshotSchema.safeParse(body);
  const version = createManualSnapshot({
    projectId: id,
    developer: user,
    label: parsed.success ? parsed.data.label : undefined,
  });

  if (!version) {
    return NextResponse.json({ error: "Failed to save snapshot" }, { status: 500 });
  }

  return NextResponse.json({ version, project: hydrateProject(id, user) }, { status: 201 });
}
