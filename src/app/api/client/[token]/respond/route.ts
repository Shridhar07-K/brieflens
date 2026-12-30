import { NextResponse } from "next/server";
import { z } from "zod";
import { mutateDB, newId } from "@/lib/db/store";
import { hydrateProject, syncDeliverablesAndAssetsFromForks } from "@/lib/service";
import { findValidSharedProject } from "@/lib/client-link";

const ClientChoiceSchema = z.object({
  forkKey: z.string(),
  optionId: z.string().nullable(),
  customAnswerText: z.string().max(400).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const found = findValidSharedProject(token);
  if ("error" in found) {
    return NextResponse.json({ error: found.error }, { status: found.status });
  }

  const parsed = ClientChoiceSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid selection" }, { status: 400 });
  }

  mutateDB((state) => {
    const fork = state.forks.find(
      (f) => f.projectId === found.project.id && f.forkKey === parsed.data.forkKey
    );
    if (!fork) return;
    fork.selectedOptionId = parsed.data.optionId || undefined;
    fork.customAnswerText = parsed.data.customAnswerText?.trim() || undefined;
    fork.answeredAt = parsed.data.optionId ? new Date().toISOString() : undefined;
    fork.updatedAt = new Date().toISOString();

    const p = state.projects.find((x) => x.id === found.project.id);
    if (p) p.updatedAt = new Date().toISOString();
    const chosenLabel = parsed.data.optionId
      ? fork.options.find((o) => o.id === parsed.data.optionId)?.label || parsed.data.optionId
      : "Unresolved";
    if (!Array.isArray(state.activityEvents)) state.activityEvents = [];
    state.activityEvents.push({
      id: newId("act"),
      projectId: found.project.id,
      kind: "client_choice",
      actor: found.project.clientName || "Client",
      message: `Selected "${chosenLabel}" for "${fork.title}".`,
      createdAt: fork.updatedAt,
    });
  });

  syncDeliverablesAndAssetsFromForks(found.project.id, found.developer);
  const hydrated = hydrateProject(found.project.id, found.developer)!;

  return NextResponse.json({
    project: {
      id: hydrated.id,
      title: hydrated.title,
      clientName: hydrated.clientName,
      developerName: found.developer.name,
      status: hydrated.status,
      shareExpiresAt: hydrated.shareExpiresAt,
      briefSummary: hydrated.briefSummary,
      targetDeadlineText: hydrated.targetDeadlineText,
      targetDeadlineDate: hydrated.targetDeadlineDate,
      statedBudget: hydrated.statedBudget,
      currency: hydrated.currency,
      visibleForks: hydrated.visibleForks,
      deliverables: hydrated.deliverables,
      clientAssets: hydrated.clientAssets,
      milestones: hydrated.milestones,
      scopeChanges: hydrated.scopeChanges,
      conflicts: hydrated.conflicts.filter((c) => !c.resolved),
      pricing: hydrated.pricing,
      readiness: hydrated.readiness,
      latestApprovedVersion: hydrated.briefVersions.find((v) => v.locked) || null,
      developerWhatsapp: found.developer.whatsappNumber,
    },
  });
}
