import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { mutateDB, readDB } from "@/lib/db/store";
import { resolveDeadlineDate } from "@/lib/pricing";
import { hydrateProject } from "@/lib/service";

export async function GET(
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

  return NextResponse.json({ project: hydrateProject(id, user) });
}

const PatchProjectSchema = z.object({
  title: z.string().min(2).max(120).optional(),
  clientName: z.string().max(80).optional(),
  statedBudget: z.number().int().positive().nullable().optional(),
  targetDeadlineText: z.string().max(80).nullable().optional(),
  targetDeadlineDate: z.string().nullable().optional(),
  briefSummary: z.string().max(1500).optional(),
  briefNotes: z.string().max(3000).optional(),
  status: z.enum(["draft", "awaiting_client", "approved", "in_progress"]).optional(),
  taxPct: z.number().min(0).max(35).optional(),
  contingencyPct: z.number().min(0).max(50).optional(),
  discountPct: z.number().min(0).max(50).optional(),
  milestonePreset: z.enum(["50_50", "40_30_30", "30_40_30", "100_upfront"]).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const parsed = PatchProjectSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid update payload" }, { status: 400 });
  }

  const db = readDB();
  const existing = db.projects.find((p) => p.id === id);
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (existing.ownerId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  mutateDB((state) => {
    const p = state.projects.find((x) => x.id === id)!;
    if (parsed.data.title !== undefined) p.title = parsed.data.title;
    if (parsed.data.clientName !== undefined) p.clientName = parsed.data.clientName;
    if (parsed.data.statedBudget !== undefined) {
      p.statedBudget = parsed.data.statedBudget ?? undefined;
    }
    if (parsed.data.targetDeadlineText !== undefined) {
      p.targetDeadlineText = parsed.data.targetDeadlineText ?? undefined;
      if (parsed.data.targetDeadlineDate === undefined) {
        p.targetDeadlineDate = resolveDeadlineDate(parsed.data.targetDeadlineText).date;
      }
    }
    if (parsed.data.targetDeadlineDate !== undefined) {
      p.targetDeadlineDate = parsed.data.targetDeadlineDate ?? undefined;
    }
    if (parsed.data.briefSummary !== undefined) p.briefSummary = parsed.data.briefSummary;
    if (parsed.data.briefNotes !== undefined) p.briefNotes = parsed.data.briefNotes;
    if (parsed.data.status !== undefined) p.status = parsed.data.status;
    if (parsed.data.taxPct !== undefined) p.taxPct = parsed.data.taxPct;
    if (parsed.data.contingencyPct !== undefined) p.contingencyPct = parsed.data.contingencyPct;
    if (parsed.data.discountPct !== undefined) p.discountPct = parsed.data.discountPct;
    if (parsed.data.milestonePreset !== undefined) p.milestonePreset = parsed.data.milestonePreset;
    p.updatedAt = new Date().toISOString();
  });

  return NextResponse.json({ project: hydrateProject(id, user) });
}

export async function DELETE(
  _req: Request,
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

  mutateDB((state) => {
    state.projects = state.projects.filter((x) => x.id !== id);
    state.messages = state.messages.filter((x) => x.projectId !== id);
    state.requirements = state.requirements.filter((x) => x.projectId !== id);
    state.forks = state.forks.filter((x) => x.projectId !== id);
    state.deliverables = state.deliverables.filter((x) => x.projectId !== id);
    state.clientAssets = state.clientAssets.filter((x) => x.projectId !== id);
    state.conflicts = state.conflicts.filter((x) => x.projectId !== id);
    state.briefVersions = state.briefVersions.filter((x) => x.projectId !== id);
    state.scopeChanges = state.scopeChanges.filter((x) => x.projectId !== id);
    if (Array.isArray(state.activityEvents)) {
      state.activityEvents = state.activityEvents.filter((x) => x.projectId !== id);
    }
  });

  return NextResponse.json({ ok: true });
}
