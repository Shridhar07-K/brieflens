import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { mutateDB, newId, readDB } from "@/lib/db/store";
import { RequirementCategorySchema, RequirementStatusSchema } from "@/lib/domain";
import { hydrateProject } from "@/lib/service";

function checkOwner(projectId: string, userId: string) {
  const db = readDB();
  const project = db.projects.find((p) => p.id === projectId);
  if (!project) return { error: "Not found", status: 404 as const };
  if (project.ownerId !== userId) return { error: "Forbidden", status: 403 as const };
  return { ok: true as const };
}

const CreateOrMergeSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create"),
    category: RequirementCategorySchema,
    title: z.string().min(2).max(120),
    status: RequirementStatusSchema,
    detail: z.string().max(600),
    isBlocking: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("merge"),
    ids: z.array(z.string()).min(2, "Select at least 2 items to merge."),
    title: z.string().min(2).max(120),
    category: RequirementCategorySchema,
    status: RequirementStatusSchema,
  }),
]);

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const auth = checkOwner(id, user.id);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = CreateOrMergeSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid payload" },
      { status: 400 }
    );
  }

  const now = new Date().toISOString();
  mutateDB((state) => {
    if (parsed.data.action === "create") {
      state.requirements.push({
        id: newId("req"),
        projectId: id,
        category: parsed.data.category,
        title: parsed.data.title,
        status: parsed.data.status,
        detail: parsed.data.detail || "Added manually by developer.",
        quoteVerified: false,
        isBlocking: Boolean(parsed.data.isBlocking),
        isManualOverride: true,
        mergedFromIds: [],
        createdAt: now,
        updatedAt: now,
      });
    } else {
      const mergeData = parsed.data;
      const toMerge = state.requirements.filter(
        (r) => r.projectId === id && mergeData.ids.includes(r.id)
      );
      if (toMerge.length < 2) return;
      const mergedDetail = toMerge.map((r) => `${r.title}: ${r.detail}`).join(" | ");
      const firstVerified = toMerge.find((r) => r.quoteVerified && r.sourceQuote);
      state.requirements = state.requirements.filter(
        (r) => !(r.projectId === id && mergeData.ids.includes(r.id))
      );
      state.requirements.push({
        id: newId("req"),
        projectId: id,
        category: mergeData.category,
        title: mergeData.title,
        status: mergeData.status,
        detail: mergedDetail,
        sourceQuote: firstVerified?.sourceQuote,
        sourceMessageId: firstVerified?.sourceMessageId,
        quoteVerified: Boolean(firstVerified),
        isBlocking: toMerge.some((r) => r.isBlocking),
        isManualOverride: true,
        mergedFromIds: toMerge.map((r) => r.id),
        createdAt: now,
        updatedAt: now,
      });
    }
    const p = state.projects.find((x) => x.id === id);
    if (p) p.updatedAt = now;
  });

  return NextResponse.json({ project: hydrateProject(id, user) });
}

const PatchReqSchema = z.object({
  requirementId: z.string(),
  title: z.string().min(2).max(120).optional(),
  category: RequirementCategorySchema.optional(),
  status: RequirementStatusSchema.optional(),
  detail: z.string().max(800).optional(),
  isBlocking: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const auth = checkOwner(id, user.id);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const parsed = PatchReqSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid payload" }, { status: 400 });

  mutateDB((state) => {
    const r = state.requirements.find(
      (x) => x.projectId === id && x.id === parsed.data.requirementId
    );
    if (!r) return;
    if (parsed.data.title !== undefined) r.title = parsed.data.title;
    if (parsed.data.category !== undefined) r.category = parsed.data.category;
    if (parsed.data.status !== undefined) r.status = parsed.data.status;
    if (parsed.data.detail !== undefined) r.detail = parsed.data.detail;
    if (parsed.data.isBlocking !== undefined) r.isBlocking = parsed.data.isBlocking;
    r.isManualOverride = true;
    r.updatedAt = new Date().toISOString();
  });

  return NextResponse.json({ project: hydrateProject(id, user) });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const auth = checkOwner(id, user.id);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });

  const url = new URL(req.url);
  const reqId = url.searchParams.get("requirementId");
  if (!reqId) return NextResponse.json({ error: "Missing requirementId" }, { status: 400 });

  mutateDB((state) => {
    state.requirements = state.requirements.filter(
      (x) => !(x.projectId === id && x.id === reqId)
    );
  });

  return NextResponse.json({ project: hydrateProject(id, user) });
}
