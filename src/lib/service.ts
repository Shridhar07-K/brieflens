import {
  ActivityEventEntity,
  BriefVersionEntity,
  ConflictEntity,
  HydratedProject,
  LLMExtraction,
  ProjectEntity,
  ProjectForkEntity,
  RequirementCategory,
  RequirementEntity,
  ScopeChangeEntity,
  UserEntity,
} from "./domain";
import { computeReadinessSummary, detectDynamicConflicts } from "./conflicts";
import {
  generateClientAssetsChecklist,
  generateDeliverablesFromForks,
} from "./deliverables";
import { getStorageMode, mutateDB, newId, readDB } from "./db/store";
import {
  findLibraryFork,
  selectRelevantLibraryForks,
  withStandardTailOptions,
} from "./forks/library";
import { calculatePaymentMilestones } from "./future-utils";
import { getActiveLLMMode, getLLMProvider } from "./llm/provider";
import { parseClientInput } from "./parsers";
import {
  calculatePricingAndSchedule,
  computeOptionCost,
  getVisibleForks,
  resolveDeadlineDate,
} from "./pricing";
import { sha256, verifyVerbatimQuote } from "./security";

function complexityToHours(c: "low" | "medium" | "high" | "none" | "small" | "large"): number {
  switch (c) {
    case "none":
      return 0;
    case "low":
    case "small":
      return 4;
    case "medium":
      return 10;
    case "high":
    case "large":
      return 20;
  }
}

export function logActivity(params: {
  projectId: string;
  kind: ActivityEventEntity["kind"];
  actor: string;
  message: string;
}): void {
  mutateDB((state) => {
    if (!Array.isArray(state.activityEvents)) state.activityEvents = [];
    state.activityEvents.push({
      id: newId("act"),
      projectId: params.projectId,
      kind: params.kind,
      actor: params.actor,
      message: params.message,
      createdAt: new Date().toISOString(),
    });
  });
}

export function hydrateProject(
  projectId: string,
  owner?: UserEntity
): HydratedProject | null {
  const db = readDB();
  const project = db.projects.find((p) => p.id === projectId);
  if (!project) return null;

  const developer =
    owner || db.users.find((u) => u.id === project.ownerId);
  if (!developer) return null;

  const messages = db.messages
    .filter((m) => m.projectId === projectId)
    .sort((a, b) => a.msgIndex - b.msgIndex);

  const requirements = db.requirements.filter((r) => r.projectId === projectId);
  const forks = db.forks
    .filter((f) => f.projectId === projectId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const visibleForks = getVisibleForks(forks);

  const pricing = calculatePricingAndSchedule({
    developer,
    forks,
    statedBudget: project.statedBudget,
    targetDeadlineDate: project.targetDeadlineDate,
    targetDeadlineText: project.targetDeadlineText,
    contingencyPct: project.contingencyPct ?? developer.defaultContingencyPct ?? 0,
    discountPct: project.discountPct ?? 0,
    taxPct: project.taxPct ?? developer.defaultTaxPct ?? 0,
  });

  const milestones = calculatePaymentMilestones({
    grandTotalCost: pricing.grandTotalCost,
    preset: project.milestonePreset ?? developer.defaultMilestonePreset ?? "40_30_30",
    startDateIso: pricing.availableFrom,
    deliveryDateIso: pricing.estimatedDeliveryDate,
  });

  // Dynamically refresh live conflicts (deadline, budget, choice mismatches) + stored ones
  const dynamicConflicts: ConflictEntity[] = detectDynamicConflicts({
    projectId,
    messages,
    forks,
    pricing,
    statedBudget: project.statedBudget,
  }).map((c, idx) => ({
    ...c,
    id: `dyn_conf_${idx}_${projectId}`,
    createdAt: project.updatedAt,
  }));

  const storedConflicts = db.conflicts.filter((c) => c.projectId === projectId);
  const seenTitles = new Set(storedConflicts.map((c) => c.title.toLowerCase()));
  const mergedConflicts: ConflictEntity[] = [
    ...storedConflicts,
    ...dynamicConflicts.filter((c) => !seenTitles.has(c.title.toLowerCase())),
  ];

  // Auto-generate deliverables & client assets dynamically if not yet edited/persisted
  let deliverables = db.deliverables
    .filter((d) => d.projectId === projectId)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  if (deliverables.length === 0) {
    deliverables = generateDeliverablesFromForks({
      projectId,
      forks,
      hourlyRate: developer.hourlyRate,
    }).map((d, idx) => ({
      ...d,
      id: `auto_del_${projectId}_${idx}`,
      createdAt: project.updatedAt,
      updatedAt: project.updatedAt,
    }));
  }

  let clientAssets = db.clientAssets.filter((a) => a.projectId === projectId);
  if (clientAssets.length === 0) {
    clientAssets = generateClientAssetsChecklist({
      projectId,
      forks,
      deliveryDateIso: pricing.estimatedDeliveryDate,
    }).map((a, idx) => ({
      ...a,
      id: `auto_asset_${projectId}_${idx}`,
      createdAt: project.updatedAt,
      updatedAt: project.updatedAt,
    }));
  }

  const briefVersions = db.briefVersions
    .filter((v) => v.projectId === projectId)
    .sort((a, b) => b.versionNumber - a.versionNumber);

  const scopeChanges = db.scopeChanges
    .filter((s) => s.projectId === projectId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const activityEvents = (db.activityEvents || [])
    .filter((a) => a.projectId === projectId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 60);

  const readiness = computeReadinessSummary({
    requirements,
    visibleForks,
    conflicts: mergedConflicts,
    clientAssets,
  });

  return {
    ...project,
    messages,
    requirements,
    forks,
    visibleForks,
    deliverables,
    clientAssets,
    conflicts: mergedConflicts,
    briefVersions,
    scopeChanges,
    activityEvents,
    milestones,
    pricing,
    readiness,
    storageMode: getStorageMode(),
    llmMode: getActiveLLMMode(),
    developerWhatsapp: developer.whatsappNumber,
  };
}

export function listProjectsForUser(userId: string): HydratedProject[] {
  const db = readDB();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return [];
  return db.projects
    .filter((p) => p.ownerId === userId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .map((p) => hydrateProject(p.id, user)!)
    .filter(Boolean);
}

/**
 * Ensures deliverables & client assets are materialized into DB records
 * before editing or locking a snapshot.
 */
export function materializeDeliverablesAndAssets(projectId: string, developer: UserEntity): void {
  const hydrated = hydrateProject(projectId, developer);
  if (!hydrated) return;

  mutateDB((db) => {
    const existingDel = db.deliverables.filter((d) => d.projectId === projectId);
    if (existingDel.length === 0) {
      const now = new Date().toISOString();
      const generated = generateDeliverablesFromForks({
        projectId,
        forks: hydrated.forks,
        hourlyRate: developer.hourlyRate,
      });
      generated.forEach((d) => {
        db.deliverables.push({
          ...d,
          id: newId("del"),
          createdAt: now,
          updatedAt: now,
        });
      });
    }

    const existingAssets = db.clientAssets.filter((a) => a.projectId === projectId);
    if (existingAssets.length === 0) {
      const now = new Date().toISOString();
      const generated = generateClientAssetsChecklist({
        projectId,
        forks: hydrated.forks,
        deliveryDateIso: hydrated.pricing.estimatedDeliveryDate,
      });
      generated.forEach((a) => {
        db.clientAssets.push({
          ...a,
          id: newId("asset"),
          createdAt: now,
          updatedAt: now,
        });
      });
    }
  });
}

/**
 * Regenerates deliverables & client assets cleanly from the latest fork selections
 * (preserving any custom items or received flags).
 */
export function syncDeliverablesAndAssetsFromForks(projectId: string, developer: UserEntity): void {
  const hydrated = hydrateProject(projectId, developer);
  if (!hydrated) return;

  mutateDB((db) => {
    const now = new Date().toISOString();
    const prevCheckedByTitle = new Map(
      db.deliverables
        .filter((d) => d.projectId === projectId)
        .map((d) => [d.title.toLowerCase(), d.checked])
    );
    const prevAssetsByTitle = new Map(
      db.clientAssets
        .filter((a) => a.projectId === projectId)
        .map((a) => [a.title.toLowerCase(), a.received])
    );

    db.deliverables = db.deliverables.filter((d) => d.projectId !== projectId);
    const nextDeliverables = generateDeliverablesFromForks({
      projectId,
      forks: hydrated.forks,
      hourlyRate: developer.hourlyRate,
    });
    nextDeliverables.forEach((d) => {
      db.deliverables.push({
        ...d,
        id: newId("del"),
        checked: prevCheckedByTitle.get(d.title.toLowerCase()) || false,
        createdAt: now,
        updatedAt: now,
      });
    });

    db.clientAssets = db.clientAssets.filter((a) => a.projectId !== projectId);
    const nextAssets = generateClientAssetsChecklist({
      projectId,
      forks: hydrated.forks,
      deliveryDateIso: hydrated.pricing.estimatedDeliveryDate,
    });
    nextAssets.forEach((a) => {
      db.clientAssets.push({
        ...a,
        id: newId("asset"),
        received: prevAssetsByTitle.get(a.title.toLowerCase()) || false,
        createdAt: now,
        updatedAt: now,
      });
    });
  });
}

/**
 * Creates a new project OR incrementally appends & processes ONLY new messages
 * using SHA-256 caching to avoid redundant LLM calls!
 */
export async function ingestAndAnalyzeMessages(params: {
  developer: UserEntity;
  existingProjectId?: string;
  rawText: string;
  channelHint?: "auto" | "whatsapp" | "email" | "paste";
  title?: string;
  clientName?: string;
  statedBudget?: number;
}): Promise<{ project: HydratedProject; newMessagesProcessed: number; cacheHit: boolean }> {
  const { developer, existingProjectId, rawText, channelHint = "auto" } = params;
  const db = readDB();
  const existingProject = existingProjectId
    ? db.projects.find((p) => p.id === existingProjectId && p.ownerId === developer.id)
    : undefined;

  const existingMessages = existingProject
    ? db.messages.filter((m) => m.projectId === existingProject.id)
    : [];

  const parsedIncoming = parseClientInput(
    rawText,
    channelHint,
    existingMessages.length + 1
  );

  // Deduplicate by contentHash so we ONLY reprocess brand-new messages!
  const existingHashes = new Set(existingMessages.map((m) => m.contentHash));
  const trulyNew = parsedIncoming.filter((m) => !existingHashes.has(m.contentHash));

  if (existingProject && trulyNew.length === 0) {
    return {
      project: hydrateProject(existingProject.id, developer)!,
      newMessagesProcessed: 0,
      cacheHit: true,
    };
  }

  const provider = getLLMProvider();
  const cacheKey = sha256(
    `${provider.name}:extract:${trulyNew.map((m) => m.contentHash).join("|")}`
  );
  const cachedEntry = db.cache.find((c) => c.cacheKey === cacheKey);
  let extraction: LLMExtraction;
  let cacheHit = false;

  if (cachedEntry) {
    extraction = cachedEntry.responseJson as LLMExtraction;
    cacheHit = true;
  } else {
    extraction = await provider.extractRequirements(
      trulyNew.map((m) => ({
        msgIndex: m.msgIndex,
        sender: m.sender,
        rawText: m.rawText,
      }))
    );
    mutateDB((d) => {
      d.cache.push({
        cacheKey,
        provider: provider.name,
        responseJson: extraction,
        createdAt: new Date().toISOString(),
      });
    });
  }

  const projectId = existingProject?.id || newId("proj");
  const now = new Date().toISOString();

  // Save project + new messages
  const savedMessages = trulyNew.map((m) => ({
    ...m,
    id: newId("msg"),
    projectId,
    processed: true,
    createdAt: now,
  }));

  const allMessagesForVerify = [
    ...existingMessages.map((m) => ({
      id: m.id,
      msgIndex: m.msgIndex,
      rawText: m.rawText,
    })),
    ...savedMessages.map((m) => ({
      id: m.id,
      msgIndex: m.msgIndex,
      rawText: m.rawText,
    })),
  ];

  const resolvedDeadline = resolveDeadlineDate(
    extraction.targetDeadlineText || existingProject?.targetDeadlineText
  );

  // Strictly verify every Confirmed / Unclear quote verbatim against source text!
  const verifiedRequirements: RequirementEntity[] = extraction.requirements.map((r) => {
    const verification = verifyVerbatimQuote(
      r.sourceQuote,
      allMessagesForVerify,
      r.sourceMessageIndex
    );

    // Reject hallucinated/missing quotes for Confirmed items by downgrading!
    let status = r.status;
    let detail = r.detail;
    if (status === "confirmed" && !verification.verified) {
      status = "unclear";
      detail = `${detail} (Auto-flagged: source quote was not found verbatim in original text.)`;
    }

    return {
      id: newId("req"),
      projectId,
      category: r.category,
      title: r.title,
      status,
      detail,
      sourceQuote: verification.verified ? verification.quote : undefined,
      sourceMessageId: verification.matchedMessageId,
      quoteVerified: verification.verified,
      originalLanguage: r.originalLanguage || undefined,
      isBlocking: Boolean(r.isBlocking),
      isManualOverride: false,
      mergedFromIds: [],
      forkKey: r.suggestedForkKey || undefined,
      createdAt: now,
      updatedAt: now,
    };
  });

  // Match reusable fork library first; generate custom fork ONLY when none fits
  const combinedAllText = [...existingMessages, ...savedMessages]
    .map((m) => m.rawText)
    .join("\n");
  const hintedKeys = verifiedRequirements
    .map((r) => r.forkKey)
    .filter((k): k is string => Boolean(k && findLibraryFork(k)));

  const matchedLibrary = selectRelevantLibraryForks(combinedAllText, hintedKeys);

  // Check if any unclear/missing requirement needs a custom generated fork
  const uncoveredBlocking = verifiedRequirements.filter(
    (r) =>
      r.status !== "confirmed" &&
      r.isBlocking &&
      (!r.forkKey || !findLibraryFork(r.forkKey))
  );

  const generatedForks: ProjectForkEntity[] = [];
  for (const req of uncoveredBlocking.slice(0, 1)) {
    if (req.category === "deadline" || req.category === "budget") continue;
    const gen = await provider.generateFork({
      requirementTitle: req.title,
      requirementDetail: req.detail,
      category: req.category,
    });
    const customKey = `custom_${req.category}_${req.id.slice(-5)}`;
    generatedForks.push({
      id: newId("fork"),
      projectId,
      forkKey: customKey,
      requirementId: req.id,
      category: req.category as RequirementCategory,
      title: gen.title,
      question: gen.question,
      plainDescription: gen.plainDescription,
      source: "generated",
      isRequired: true,
      isBlocking: req.isBlocking,
      dependsOnOptionIds: [],
      options: withStandardTailOptions(
        gen.options.map((o) => ({
          id: o.id,
          label: o.label,
          plainDescription: o.plainDescription,
          hours: complexityToHours(o.complexity),
          phase: o.phase,
          mockupType: "generated",
          mockupSpec: {
            title: o.label,
            subtitle: o.complexity.toUpperCase() + " effort",
            accent: o.phase === 2 ? "violet" : "indigo",
            items: o.items,
            ctaLabel: "Select Option",
          },
          tags: [o.complexity],
        }))
      ),
      sortOrder: 50,
      createdAt: now,
      updatedAt: now,
    });
    req.forkKey = customKey;
  }

  mutateDB((state) => {
    if (!existingProject) {
      const newProj: ProjectEntity = {
        id: projectId,
        ownerId: developer.id,
        title: params.title?.trim() || extraction.projectTitle,
        clientName: params.clientName?.trim() || undefined,
        projectType: "small_business_website",
        targetDeadlineText: extraction.targetDeadlineText || undefined,
        targetDeadlineDate: resolvedDeadline.date,
        statedBudget: params.statedBudget || extraction.statedBudget || undefined,
        currency: developer.currency,
        status: "draft",
        briefSummary: extraction.briefSummary,
        briefNotes: "",
        createdAt: now,
        updatedAt: now,
      };
      state.projects.push(newProj);
    } else {
      const p = state.projects.find((x) => x.id === existingProject.id)!;
      p.updatedAt = now;
      p.briefSummary = extraction.briefSummary;
      if (extraction.targetDeadlineText && !p.targetDeadlineText) {
        p.targetDeadlineText = extraction.targetDeadlineText;
        p.targetDeadlineDate = resolvedDeadline.date;
      }
      if (extraction.statedBudget && !p.statedBudget) {
        p.statedBudget = extraction.statedBudget;
      }
    }

    state.messages.push(...savedMessages);

    // On incremental update, add only non-duplicate requirement titles
    const existingReqTitles = new Set(
      state.requirements
        .filter((r) => r.projectId === projectId)
        .map((r) => r.title.toLowerCase())
    );
    for (const r of verifiedRequirements) {
      if (!existingReqTitles.has(r.title.toLowerCase())) {
        state.requirements.push(r);
      }
    }

    // Add missing library forks (preserving already-selected answers!)
    const existingForkKeys = new Set(
      state.forks.filter((f) => f.projectId === projectId).map((f) => f.forkKey)
    );
    for (const lib of matchedLibrary) {
      if (!existingForkKeys.has(lib.forkKey)) {
        state.forks.push({
          id: newId("fork"),
          projectId,
          forkKey: lib.forkKey,
          category: lib.category,
          title: lib.title,
          question: lib.question,
          plainDescription: lib.plainDescription,
          source: "library",
          isRequired: lib.isRequired,
          isBlocking: lib.isBlocking,
          dependsOnForkKey: lib.dependsOnForkKey,
          dependsOnOptionIds: lib.dependsOnOptionIds || [],
          options: lib.options,
          sortOrder: lib.sortOrder,
          createdAt: now,
          updatedAt: now,
        });
      }
    }
    for (const gf of generatedForks) {
      if (!existingForkKeys.has(gf.forkKey)) {
        state.forks.push(gf);
      }
    }

    // Store LLM-detected contradictions
    for (const c of extraction.conflicts) {
      state.conflicts.push({
        id: newId("conf"),
        projectId,
        conflictType: c.conflictType,
        severity: c.severity,
        title: c.title,
        explanation: c.explanation,
        evidence: c.quote ? [{ label: "Source text", quote: c.quote }] : [],
        resolved: false,
        createdAt: now,
      });
    }
  });

  syncDeliverablesAndAssetsFromForks(projectId, developer);
  logActivity({
    projectId,
    kind: existingProject ? "messages_analyzed" : "project_created",
    actor: developer.name,
    message: existingProject
      ? `Analyzed ${savedMessages.length} new message(s)${cacheHit ? " (cache hit)" : ""}.`
      : `Created project and extracted ${verifiedRequirements.length} requirement(s) from ${savedMessages.length} message(s).`,
  });

  return {
    project: hydrateProject(projectId, developer)!,
    newMessagesProcessed: savedMessages.length,
    cacheHit,
  };
}

/**
 * Locks an immutable, timestamped BriefVersion snapshot upon client approval.
 */
export function lockApprovalSnapshot(params: {
  projectId: string;
  approvedBy: string;
  approvedEmail?: string;
  clientNote?: string;
}): { version?: BriefVersionEntity; error?: string } {
  const db = readDB();
  const project = db.projects.find((p) => p.id === params.projectId);
  if (!project) return { error: "Project not found." };
  const developer = db.users.find((u) => u.id === project.ownerId);
  if (!developer) return { error: "Project owner not found." };

  const hydrated = hydrateProject(params.projectId, developer)!;

  // Unanswered required visible forks must NEVER be treated as approved!
  const unanswered = hydrated.visibleForks.filter((f) => {
    if (!f.selectedOptionId) return true;
    return false;
  });
  if (unanswered.length > 0) {
    return {
      error: `Cannot approve yet: ${unanswered.length} item(s) remain Unresolved (${unanswered
        .map((u) => u.title)
        .join(", ")}).`,
    };
  }

  return mutateDB((state) => {
    const existingVersions = state.briefVersions.filter(
      (v) => v.projectId === params.projectId
    );
    const nextVersion = existingVersions.length + 1;
    const now = new Date().toISOString();

    const snapshotPayload = {
      projectTitle: hydrated.title,
      briefSummary: hydrated.briefSummary,
      choices: hydrated.visibleForks.map((f) => ({
        forkKey: f.forkKey,
        title: f.title,
        selectedOptionId: f.selectedOptionId,
        selectedLabel:
          f.options.find((o) => o.id === f.selectedOptionId)?.label || "Unresolved",
        customAnswerText: f.customAnswerText,
      })),
      deliverables: hydrated.deliverables,
      clientAssets: hydrated.clientAssets,
      milestones: hydrated.milestones,
      pricing: hydrated.pricing,
      readiness: hydrated.readiness,
      clientNote: params.clientNote?.trim() || undefined,
    };

    const fingerprint = sha256(JSON.stringify(snapshotPayload)).slice(0, 16);

    const version: BriefVersionEntity = {
      id: newId("ver"),
      projectId: params.projectId,
      versionNumber: nextVersion,
      label: `Client Approved v${nextVersion}`,
      locked: true,
      approvedBy: params.approvedBy.trim(),
      approvedEmail: params.approvedEmail?.trim() || undefined,
      approvedAt: now,
      clientNote: params.clientNote?.trim() || undefined,
      fingerprint,
      totalCost: hydrated.pricing.grandTotalCost,
      totalHours: hydrated.pricing.totalHours,
      currency: hydrated.pricing.currency,
      deliveryDate: hydrated.pricing.estimatedDeliveryDate,
      snapshot: snapshotPayload,
      createdAt: now,
    };

    state.briefVersions.push(version);
    if (!Array.isArray(state.activityEvents)) state.activityEvents = [];
    state.activityEvents.push({
      id: newId("act"),
      projectId: params.projectId,
      kind: "approved",
      actor: params.approvedBy.trim(),
      message: `Approved & locked ${version.label} (#${fingerprint}) at ${version.currency} ${version.totalCost.toLocaleString()}.`,
      createdAt: now,
    });
    const p = state.projects.find((x) => x.id === params.projectId)!;
    p.status = "approved";
    p.updatedAt = now;

    return { version };
  });
}

/**
 * Creates a manual draft checkpoint snapshot for side-by-side negotiation diffs.
 */
export function createManualSnapshot(params: {
  projectId: string;
  developer: UserEntity;
  label?: string;
}): BriefVersionEntity | null {
  const hydrated = hydrateProject(params.projectId, params.developer);
  if (!hydrated) return null;

  return mutateDB((state) => {
    const existingVersions = state.briefVersions.filter(
      (v) => v.projectId === params.projectId
    );
    const nextVersion = existingVersions.length + 1;
    const now = new Date().toISOString();
    const label = params.label?.trim() || `Checkpoint v${nextVersion}`;

    const snapshotPayload = {
      projectTitle: hydrated.title,
      briefSummary: hydrated.briefSummary,
      choices: hydrated.visibleForks.map((f) => ({
        forkKey: f.forkKey,
        title: f.title,
        selectedOptionId: f.selectedOptionId,
        selectedLabel:
          f.options.find((o) => o.id === f.selectedOptionId)?.label || "Unresolved",
        customAnswerText: f.customAnswerText,
      })),
      deliverables: hydrated.deliverables,
      clientAssets: hydrated.clientAssets,
      milestones: hydrated.milestones,
      pricing: hydrated.pricing,
      readiness: hydrated.readiness,
    };

    const fingerprint = sha256(JSON.stringify(snapshotPayload)).slice(0, 16);

    const version: BriefVersionEntity = {
      id: newId("ver"),
      projectId: params.projectId,
      versionNumber: nextVersion,
      label,
      locked: false,
      isManualSnapshot: true,
      approvedBy: params.developer.name,
      fingerprint,
      totalCost: hydrated.pricing.grandTotalCost,
      totalHours: hydrated.pricing.totalHours,
      currency: hydrated.pricing.currency,
      deliveryDate: hydrated.pricing.estimatedDeliveryDate,
      snapshot: snapshotPayload,
      createdAt: now,
    };

    state.briefVersions.push(version);
    if (!Array.isArray(state.activityEvents)) state.activityEvents = [];
    state.activityEvents.push({
      id: newId("act"),
      projectId: params.projectId,
      kind: "snapshot_created",
      actor: params.developer.name,
      message: `Saved draft checkpoint "${label}" (#${fingerprint}).`,
      createdAt: now,
    });
    return version;
  });
}

/**
 * Clones an existing project as a fresh draft (requirements, forks, messages, pricing settings).
 */
export function duplicateProject(params: {
  projectId: string;
  developer: UserEntity;
}): HydratedProject | null {
  const newProjId = newId("proj");
  const now = new Date().toISOString();

  const ok = mutateDB((state) => {
    const src = state.projects.find(
      (p) => p.id === params.projectId && p.ownerId === params.developer.id
    );
    if (!src) return false;

    state.projects.push({
      ...src,
      id: newProjId,
      title: `${src.title} (Copy)`,
      status: "draft",
      shareToken: undefined,
      shareExpiresAt: undefined,
      createdAt: now,
      updatedAt: now,
    });

    const msgIdMap = new Map<string, string>();
    state.messages
      .filter((m) => m.projectId === src.id)
      .forEach((m) => {
        const nid = newId("msg");
        msgIdMap.set(m.id, nid);
        state.messages.push({ ...m, id: nid, projectId: newProjId, createdAt: now });
      });

    state.requirements
      .filter((r) => r.projectId === src.id)
      .forEach((r) => {
        state.requirements.push({
          ...r,
          id: newId("req"),
          projectId: newProjId,
          sourceMessageId: r.sourceMessageId ? msgIdMap.get(r.sourceMessageId) : undefined,
          createdAt: now,
          updatedAt: now,
        });
      });

    state.forks
      .filter((f) => f.projectId === src.id)
      .forEach((f) => {
        state.forks.push({
          ...f,
          id: newId("fork"),
          projectId: newProjId,
          options: JSON.parse(JSON.stringify(f.options)),
          createdAt: now,
          updatedAt: now,
        });
      });

    if (!Array.isArray(state.activityEvents)) state.activityEvents = [];
    state.activityEvents.push({
      id: newId("act"),
      projectId: newProjId,
      kind: "project_duplicated",
      actor: params.developer.name,
      message: `Duplicated from "${src.title}".`,
      createdAt: now,
    });

    return true;
  });

  if (!ok) return null;
  syncDeliverablesAndAssetsFromForks(newProjId, params.developer);
  return hydrateProject(newProjId, params.developer);
}

/**
 * Scope Guard: checks a new client message against the agreed brief,
 * classifies as Included / Changed / New, and computes cost & day impact IN CODE.
 */
export async function evaluateScopeChange(params: {
  projectId: string;
  developer: UserEntity;
  newMessage: string;
}): Promise<ScopeChangeEntity> {
  const hydrated = hydrateProject(params.projectId, params.developer);
  if (!hydrated) throw new Error("Project not found");

  const provider = getLLMProvider();
  const classification = await provider.classifyScopeChange({
    newMessage: params.newMessage,
    existingRequirements: hydrated.requirements,
    briefSummary: hydrated.briefSummary,
  });

  // Cost & days ALWAYS computed in code from developer's rate & hoursPerDay!
  const hoursImpact =
    classification.classification === "included"
      ? 0
      : complexityToHours(classification.complexity);
  const costImpact = computeOptionCost(hoursImpact, params.developer.hourlyRate);
  const daysImpact =
    hoursImpact === 0
      ? 0
      : Math.ceil(hoursImpact / Math.max(1, params.developer.hoursPerDay));

  const record: ScopeChangeEntity = {
    id: newId("scr"),
    projectId: params.projectId,
    rawMessage: params.newMessage.trim(),
    classification: classification.classification,
    title: classification.title,
    rationale: classification.rationale,
    costImpact,
    hoursImpact,
    daysImpact,
    status: "pending",
    createdAt: new Date().toISOString(),
  };

  mutateDB((db) => {
    db.scopeChanges.push(record);
    if (!Array.isArray(db.activityEvents)) db.activityEvents = [];
    db.activityEvents.push({
      id: newId("act"),
      projectId: params.projectId,
      kind: "scope_checked",
      actor: params.developer.name,
      message: `Scope Guard classified "${record.title}" as ${record.classification.toUpperCase()}.`,
      createdAt: record.createdAt,
    });
  });

  return record;
}
