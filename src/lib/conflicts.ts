import {
  ClientAssetEntity,
  ConflictEntity,
  PricingBreakdown,
  ProjectForkEntity,
  ReadinessSummary,
  RequirementEntity,
  SourceMessageEntity,
} from "./domain";
import { formatMoney, getVisibleForks } from "./pricing";

export function detectDynamicConflicts(params: {
  projectId: string;
  messages: SourceMessageEntity[];
  forks: ProjectForkEntity[];
  pricing: PricingBreakdown;
  statedBudget?: number;
  existingConflicts?: ConflictEntity[];
}): Omit<ConflictEntity, "id" | "createdAt">[] {
  const { projectId, messages, forks, pricing, statedBudget } = params;
  const fullText = messages.map((m) => m.rawText).join("\n").toLowerCase();
  const visible = getVisibleForks(forks);

  const byKey = new Map<string, ProjectForkEntity>();
  visible.forEach((f) => byKey.set(f.forkKey, f));

  const results: Omit<ConflictEntity, "id" | "createdAt">[] = [];

  // 1. Classic contradiction: online payment requested AND "no payment gateway" mentioned or chosen
  const asksOnlinePay = /\b(online payment|pay online|order online|card payment|upi|razorpay|stripe)\b/i.test(fullText);
  const refusesGateway = /\b(no payment gateway|no gateway|without gateway|no online payment|offline only|cash only)\b/i.test(fullText);
  const gwChoice = byKey.get("payment_gateway")?.selectedOptionId;
  const ordChoice = byKey.get("ordering_mode")?.selectedOptionId;

  if (asksOnlinePay && (refusesGateway || gwChoice === "no_gateway")) {
    const m1 = messages.find((m) =>
      /\b(online payment|pay online|order online|razorpay|stripe)\b/i.test(m.rawText)
    );
    const m2 = messages.find((m) =>
      /\b(no payment gateway|no gateway|without gateway|cash only|offline only)\b/i.test(m.rawText)
    );
    results.push({
      projectId,
      conflictType: "choice_mismatch",
      severity: "high",
      title: "Online ordering/payment conflicts with 'no payment gateway'",
      explanation:
        gwChoice === "no_gateway"
          ? "The client asked for online ordering/payments, yet selected 'No Payment Gateway'. Clarify whether customers should reserve online and pay at pickup or use WhatsApp checkout instead."
          : "The message thread both requests online payments and excludes a payment gateway. Confirm which flow should be built before kickoff.",
      evidence: [
        ...(m1 ? [{ label: "Online ordering requested", quote: m1.rawText.slice(0, 120), messageId: m1.id }] : []),
        ...(m2 ? [{ label: "Gateway excluded", quote: m2.rawText.slice(0, 120), messageId: m2.id }] : []),
      ],
      resolved: false,
    });
  }

  // 2. Deadline risk: estimated delivery exceeds target deadline (e.g., before Pongal!)
  if (pricing.exceedsDeadline && pricing.targetDeadlineText) {
    results.push({
      projectId,
      conflictType: "deadline_risk",
      severity: "high",
      title: `Selected scope misses target deadline (${pricing.targetDeadlineText})`,
      explanation: `At ${pricing.hoursPerDay} hrs/day, the current scope takes ~${pricing.estimatedWorkingDays} working days (${pricing.totalHours}h), which extends past ${pricing.targetDeadlineText}. Choose a faster option (like WhatsApp Order Cart) or split into Phase 1 / Phase 2.`,
      evidence: [
        {
          label: `Gap: ${pricing.daysRemainingToTarget ?? "?"} calendar days left vs. ${pricing.estimatedWorkingDays} working days needed`,
        },
      ],
      resolved: false,
    });
  }

  // 3. Budget overrun risk
  if (pricing.exceedsBudget && statedBudget) {
    results.push({
      projectId,
      conflictType: "budget_risk",
      severity: "high",
      title: `Choices exceed stated budget by ${formatMoney(pricing.totalCost - statedBudget, pricing.currency)}`,
      explanation: `Current live total is ${formatMoney(pricing.totalCost, pricing.currency)} against the client's budget of ${formatMoney(statedBudget, pricing.currency)}. Review the Phase-1 / Phase-2 split recommendation.`,
      evidence: [
        { label: `Budget: ${formatMoney(statedBudget, pricing.currency)} · Estimate: ${formatMoney(pricing.totalCost, pricing.currency)}` },
      ],
      resolved: false,
    });
  }

  // 4. Custom heavy animation selected while deadline is under 21 days
  const designChoice = byKey.get("visual_design")?.selectedOptionId;
  if (
    designChoice === "bespoke_animated" &&
    typeof pricing.daysRemainingToTarget === "number" &&
    pricing.daysRemainingToTarget <= 24
  ) {
    results.push({
      projectId,
      conflictType: "contradiction",
      severity: "medium",
      title: "Bespoke motion design risks a tight festival launch",
      explanation:
        "Custom scroll animations add 16+ hours of polish and QA. For a launch under 3–4 weeks, 'Warm Artisan' or 'Minimal Crisp Grid' keeps it modern without endangering the deadline.",
      evidence: [{ label: "Visual Design Style = Bespoke Motion" }],
      resolved: false,
    });
  }

  // 5. WhatsApp ordering mentioned with explicit automated refund expectation
  if (ordChoice === "whatsapp_order" && /\bauto(?:matic)? refund\b/i.test(fullText)) {
    results.push({
      projectId,
      conflictType: "choice_mismatch",
      severity: "medium",
      title: "WhatsApp ordering cannot process automated refunds",
      explanation:
        "Automated refunds require an integrated online payment gateway like Razorpay. Switch Ordering Mode to 'Full Online Cart' or confirm manual UPI refunds.",
      evidence: [],
      resolved: false,
    });
  }

  // 6. Tight deadline + festival launch without client assets noted
  if (
    typeof pricing.daysRemainingToTarget === "number" &&
    pricing.daysRemainingToTarget <= 21 &&
    !/\b(logo ready|photos ready|drive link|assets sent)\b/i.test(fullText)
  ) {
    results.push({
      projectId,
      conflictType: "deadline_risk",
      severity: "medium",
      title: "No photos, logo, or menu prices confirmed yet",
      explanation:
        "With a tight launch window, missing bakery photos/menu copy can stall development. Set a strict asset due date or choose 'Help Write Copy + Stock Photos'.",
      evidence: [],
      resolved: false,
    });
  }

  return results;
}

export function computeReadinessSummary(params: {
  requirements: RequirementEntity[];
  visibleForks: ProjectForkEntity[];
  conflicts: ConflictEntity[];
  clientAssets: ClientAssetEntity[];
}): ReadinessSummary {
  const { requirements, visibleForks, conflicts, clientAssets } = params;
  const blockers: ReadinessSummary["blockers"] = [];

  const confirmed = requirements.filter((r) => r.status === "confirmed").length;
  const unclear = requirements.filter((r) => r.status === "unclear").length;
  const missing = requirements.filter((r) => r.status === "missing").length;

  const resolvedForks = visibleForks.filter(
    (f) => f.selectedOptionId && !f.options.find((o) => o.id === f.selectedOptionId)?.isUnsure
  ).length;
  const unresolvedForks = visibleForks.length - resolvedForks;

  for (const f of visibleForks) {
    if (!f.selectedOptionId) {
      blockers.push({
        id: `blk_fork_${f.id}`,
        kind: "unresolved_fork",
        title: `Unresolved: ${f.title}`,
        detail: "Client has not answered this decision fork yet.",
      });
    } else if (f.options.find((o) => o.id === f.selectedOptionId)?.isUnsure) {
      blockers.push({
        id: `blk_unsure_${f.id}`,
        kind: "unsure_fork",
        title: `Client marked "Not sure": ${f.title}`,
        detail: "Needs a quick alignment call before locking scope.",
      });
    }
  }

  const openConflicts = conflicts.filter((c) => !c.resolved);
  for (const c of openConflicts) {
    if (c.severity === "high") {
      blockers.push({
        id: `blk_conf_${c.id}`,
        kind: "conflict",
        title: `Conflict: ${c.title}`,
        detail: c.explanation,
      });
    }
  }

  for (const r of requirements) {
    if (r.status === "confirmed" && !r.isManualOverride && !r.quoteVerified) {
      blockers.push({
        id: `blk_quote_${r.id}`,
        kind: "unverified_quote",
        title: `Unverified quote on: ${r.title}`,
        detail: "Quote was rejected because it did not match verbatim source text.",
      });
    }
  }

  const pendingAssets = clientAssets.filter((a) => !a.received).length;
  for (const a of clientAssets) {
    if (!a.received && a.assetType === "access") {
      blockers.push({
        id: `blk_asset_${a.id}`,
        kind: "missing_asset",
        title: `Pending access: ${a.title}`,
        detail: a.requiredBefore || "Needed before production deployment.",
      });
    }
  }

  // Deterministic score: forks 55%, requirement clarity 30%, conflict-free 15%
  const forkRatio = visibleForks.length === 0 ? 1 : resolvedForks / visibleForks.length;
  const reqTotal = Math.max(1, requirements.length);
  const reqRatio = (confirmed + unclear * 0.35) / reqTotal;
  const highConflicts = openConflicts.filter((c) => c.severity === "high").length;
  const medConflicts = openConflicts.filter((c) => c.severity === "medium").length;
  const conflictPenalty = Math.min(1, highConflicts * 0.45 + medConflicts * 0.15);

  const rawScore = forkRatio * 55 + reqRatio * 30 + (1 - conflictPenalty) * 15;
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  const label =
    score >= 85 && blockers.filter((b) => b.kind === "conflict" || b.kind === "unresolved_fork").length === 0
      ? "Ready for Approval"
      : score >= 65
      ? "Almost Ready"
      : score >= 40
      ? "Decisions Open"
      : "Blocked — Needs Input";

  return {
    score,
    label,
    blockers,
    counts: {
      confirmed,
      unclear,
      missing,
      resolvedForks,
      unresolvedForks,
      totalVisibleForks: visibleForks.length,
      openConflicts: openConflicts.length,
      pendingAssets,
    },
  };
}
