import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { mutateDB, newId, readDB } from "@/lib/db/store";
import { hydrateProject, materializeDeliverablesAndAssets } from "@/lib/service";

const BriefActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggle_deliverable"),
    deliverableId: z.string(),
    checked: z.boolean(),
  }),
  z.object({
    action: z.literal("update_deliverable"),
    deliverableId: z.string(),
    title: z.string().min(2).max(120).optional(),
    doneWhen: z.string().min(2).max(300).optional(),
    responsible: z.enum(["developer", "client", "shared"]).optional(),
    phase: z.union([z.literal(1), z.literal(2)]).optional(),
  }),
  z.object({
    action: z.literal("add_deliverable"),
    title: z.string().min(2).max(120),
    description: z.string().max(400),
    doneWhen: z.string().min(2).max(300),
    responsible: z.enum(["developer", "client", "shared"]),
    phase: z.union([z.literal(1), z.literal(2)]),
    estimatedHours: z.number().int().min(0).max(200).optional().default(4),
  }),
  z.object({
    action: z.literal("toggle_asset"),
    assetId: z.string(),
    received: z.boolean(),
  }),
  z.object({
    action: z.literal("resolve_conflict"),
    conflictId: z.string(),
    resolved: z.boolean(),
  }),
  z.object({
    action: z.literal("apply_phase_split"),
  }),
  z.object({
    action: z.literal("log_followup_sent"),
    channel: z.enum(["whatsapp", "email", "dm"]),
    tone: z.enum(["friendly", "professional", "concise"]),
  }),
]);

export async function PATCH(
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

  const parsed = BriefActionSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid brief update" }, { status: 400 });
  }

  materializeDeliverablesAndAssets(id, user);
  const now = new Date().toISOString();

  mutateDB((state) => {
    const act = parsed.data;
    if (act.action === "toggle_deliverable") {
      const d = state.deliverables.find((x) => x.projectId === id && x.id === act.deliverableId);
      if (d) {
        d.checked = act.checked;
        d.updatedAt = now;
      }
    } else if (act.action === "update_deliverable") {
      const d = state.deliverables.find((x) => x.projectId === id && x.id === act.deliverableId);
      if (d) {
        if (act.title !== undefined) d.title = act.title;
        if (act.doneWhen !== undefined) d.doneWhen = act.doneWhen;
        if (act.responsible !== undefined) d.responsible = act.responsible;
        if (act.phase !== undefined) d.phase = act.phase;
        d.updatedAt = now;
      }
    } else if (act.action === "add_deliverable") {
      const count = state.deliverables.filter((x) => x.projectId === id).length;
      state.deliverables.push({
        id: newId("del"),
        projectId: id,
        phase: act.phase,
        title: act.title,
        description: act.description,
        doneWhen: act.doneWhen,
        responsible: act.responsible,
        estimatedHours: act.estimatedHours,
        checked: false,
        sortOrder: count + 1,
        createdAt: now,
        updatedAt: now,
      });
    } else if (act.action === "toggle_asset") {
      const a = state.clientAssets.find((x) => x.projectId === id && x.id === act.assetId);
      if (a) {
        a.received = act.received;
        a.updatedAt = now;
      }
    } else if (act.action === "resolve_conflict") {
      const c = state.conflicts.find((x) => x.projectId === id && x.id === act.conflictId);
      if (c) c.resolved = act.resolved;
    } else if (act.action === "apply_phase_split") {
      // Shift heavy selected options to Phase 2
      const heavyKeys = new Set(["admin_cms", "delivery_charges", "refund_policy"]);
      for (const f of state.forks.filter((x) => x.projectId === id)) {
        if (!f.selectedOptionId) continue;
        const opt = f.options.find((o) => o.id === f.selectedOptionId);
        if (opt && (heavyKeys.has(f.forkKey) || opt.id === "bespoke_animated")) {
          opt.phase = 2;
        }
      }
    } else if (act.action === "log_followup_sent") {
      if (!Array.isArray(state.activityEvents)) state.activityEvents = [];
      state.activityEvents.push({
        id: newId("act"),
        projectId: id,
        kind: "followup_sent",
        actor: user.name,
        message: `Prepared/copied ${act.tone} ${act.channel} follow-up message.`,
        createdAt: now,
      });
    }
  });

  return NextResponse.json({ project: hydrateProject(id, user) });
}
