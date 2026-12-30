import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { mutateDB, newId, readDB } from "@/lib/db/store";
import { generateSecureShareToken } from "@/lib/security";
import { hydrateProject } from "@/lib/service";

const ShareSchema = z.object({
  expiresInDays: z.number().int().min(1).max(90).optional().default(14),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const db = readDB();
  const project = db.projects.find((p) => p.id === id);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (project.ownerId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const parsed = ShareSchema.safeParse(body);
  const days = parsed.success ? parsed.data.expiresInDays : 14;

  const token = generateSecureShareToken();
  const expiresAt = new Date(Date.now() + days * 86400000).toISOString();

  mutateDB((state) => {
    const p = state.projects.find((x) => x.id === id)!;
    p.shareToken = token;
    p.shareExpiresAt = expiresAt;
    if (p.status === "draft") p.status = "awaiting_client";
    p.updatedAt = new Date().toISOString();
    if (!Array.isArray(state.activityEvents)) state.activityEvents = [];
    state.activityEvents.push({
      id: newId("act"),
      projectId: id,
      kind: "share_created",
      actor: user.name,
      message: `Generated ${days}-day expiring client link.`,
      createdAt: p.updatedAt,
    });
  });

  return NextResponse.json({
    shareToken: token,
    shareExpiresAt: expiresAt,
    sharePath: `/c/${token}`,
    project: hydrateProject(id, user),
  });
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const db = readDB();
  const project = db.projects.find((p) => p.id === id);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (project.ownerId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  mutateDB((state) => {
    const p = state.projects.find((x) => x.id === id)!;
    p.shareToken = undefined;
    p.shareExpiresAt = undefined;
    p.updatedAt = new Date().toISOString();
    if (!Array.isArray(state.activityEvents)) state.activityEvents = [];
    state.activityEvents.push({
      id: newId("act"),
      projectId: id,
      kind: "share_revoked",
      actor: user.name,
      message: "Revoked active client share link.",
      createdAt: p.updatedAt,
    });
  });

  return NextResponse.json({ project: hydrateProject(id, user) });
}
