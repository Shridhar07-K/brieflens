import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { mutateDB, newId, readDB } from "@/lib/db/store";
import { hydrateProject, syncDeliverablesAndAssetsFromForks } from "@/lib/service";

const AnswerForkSchema = z.object({
  forkKey: z.string(),
  optionId: z.string().nullable(),
  customAnswerText: z.string().max(400).optional(),
});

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

  const parsed = AnswerForkSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid fork update" }, { status: 400 });

  mutateDB((state) => {
    const fork = state.forks.find(
      (f) => f.projectId === id && f.forkKey === parsed.data.forkKey
    );
    if (!fork) return;
    fork.selectedOptionId = parsed.data.optionId || undefined;
    fork.customAnswerText = parsed.data.customAnswerText?.trim() || undefined;
    fork.answeredAt = parsed.data.optionId ? new Date().toISOString() : undefined;
    fork.updatedAt = new Date().toISOString();

    const p = state.projects.find((x) => x.id === id);
    if (p) p.updatedAt = new Date().toISOString();
    const chosenLabel = parsed.data.optionId
      ? fork.options.find((o) => o.id === parsed.data.optionId)?.label || parsed.data.optionId
      : "Unresolved";
    if (!Array.isArray(state.activityEvents)) state.activityEvents = [];
    state.activityEvents.push({
      id: newId("act"),
      projectId: id,
      kind: "developer_choice",
      actor: user.name,
      message: `Set "${fork.title}" to "${chosenLabel}".`,
      createdAt: fork.updatedAt,
    });
  });

  syncDeliverablesAndAssetsFromForks(id, user);
  return NextResponse.json({ project: hydrateProject(id, user) });
}
