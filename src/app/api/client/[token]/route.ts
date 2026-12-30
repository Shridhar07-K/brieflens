import { NextResponse } from "next/server";
import { findValidSharedProject } from "@/lib/client-link";
import { hydrateProject } from "@/lib/service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const found = findValidSharedProject(token);
  if ("error" in found) {
    return NextResponse.json({ error: found.error }, { status: found.status });
  }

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
