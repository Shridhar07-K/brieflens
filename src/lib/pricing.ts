import { PricingBreakdown, ProjectForkEntity, UserEntity } from "./domain";

/**
 * Resolves festival & natural-language deadlines relative to `referenceDate`.
 * Example: "before Pongal" on 2026-12-25 -> 2027-01-13 (1 day buffer before Jan 14).
 */
export function resolveDeadlineDate(
  text: string | null | undefined,
  referenceDate = new Date()
): { date?: string; label?: string } {
  if (!text) return {};
  const lower = text.toLowerCase();

  const nextAnnual = (monthZeroIdx: number, day: number, label: string, minusDays = 1) => {
    let year = referenceDate.getFullYear();
    const candidate = new Date(Date.UTC(year, monthZeroIdx, day));
    if (candidate.getTime() <= referenceDate.getTime()) {
      year += 1;
    }
    const target = new Date(Date.UTC(year, monthZeroIdx, day - minusDays));
    return {
      date: target.toISOString(),
      label: `${label} (${target.toISOString().slice(0, 10)})`,
    };
  };

  if (lower.includes("pongal") || lower.includes("makar sankranti") || lower.includes("sankranti")) {
    return nextAnnual(0, 14, "Before Pongal", 1);
  }
  if (lower.includes("diwali") || lower.includes("deepavali")) {
    return nextAnnual(10, 8, "Before Diwali", 2);
  }
  if (lower.includes("christmas") || lower.includes("xmas")) {
    return nextAnnual(11, 25, "Before Christmas", 2);
  }
  if (lower.includes("new year")) {
    return nextAnnual(0, 1, "Before New Year", 2);
  }
  if (lower.includes("valentine")) {
    return nextAnnual(1, 14, "Before Valentine's Day", 2);
  }
  if (lower.includes("onam")) {
    return nextAnnual(7, 26, "Before Onam", 2);
  }

  const weeksMatch = lower.match(/\b(\d+)\s*weeks?\b/);
  if (weeksMatch) {
    const d = new Date(referenceDate.getTime() + Number(weeksMatch[1]) * 7 * 86400000);
    return { date: d.toISOString(), label: `In ${weeksMatch[1]} weeks` };
  }

  const daysMatch = lower.match(/\b(\d+)\s*days?\b/);
  if (daysMatch) {
    const d = new Date(referenceDate.getTime() + Number(daysMatch[1]) * 86400000);
    return { date: d.toISOString(), label: `In ${daysMatch[1]} days` };
  }

  // ISO or explicit Month Day pattern
  const isoMatch = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    const d = new Date(`${isoMatch[1]}T00:00:00.000Z`);
    if (!Number.isNaN(d.getTime())) {
      return { date: d.toISOString(), label: isoMatch[1] };
    }
  }

  const monthNames = [
    "jan", "feb", "mar", "apr", "may", "jun",
    "jul", "aug", "sep", "oct", "nov", "dec",
  ];
  const mdMatch = lower.match(
    /\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+(\d{1,2})(?:,?\s+(20\d{2}))?\b/
  );
  if (mdMatch) {
    const month = monthNames.indexOf(mdMatch[1].slice(0, 3));
    const day = Number(mdMatch[2]);
    let year = mdMatch[3] ? Number(mdMatch[3]) : referenceDate.getFullYear();
    const d = new Date(Date.UTC(year, month, day));
    if (!mdMatch[3] && d.getTime() < referenceDate.getTime()) {
      year += 1;
    }
    const finalDate = new Date(Date.UTC(year, month, day));
    return { date: finalDate.toISOString(), label: finalDate.toISOString().slice(0, 10) };
  }

  return {};
}

/**
 * Adds working days starting from `startDate`, respecting the developer's
 * configured working days of week (e.g., Mon-Fri).
 */
export function addWorkingDays(
  startIso: string,
  workingDays: number,
  workDaysOfWeek: number[] = [1, 2, 3, 4, 5]
): Date {
  const allowed = workDaysOfWeek.length > 0 ? workDaysOfWeek : [1, 2, 3, 4, 5];
  const cursor = new Date(startIso);
  cursor.setUTCHours(12, 0, 0, 0);

  let added = 0;
  const target = Math.max(1, Math.ceil(workingDays));
  while (added < target) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (allowed.includes(cursor.getUTCDay())) {
      added += 1;
    }
  }
  return cursor;
}

export function subtractDaysIso(targetIso: string, days: number): string {
  const d = new Date(targetIso);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString();
}

export function computeOptionCost(hours: number, hourlyRate: number): number {
  return Math.round(hours * hourlyRate);
}

/**
 * Returns only forks whose dependency condition is satisfied by current choices.
 */
export function getVisibleForks(forks: ProjectForkEntity[]): ProjectForkEntity[] {
  const byKey = new Map<string, ProjectForkEntity>();
  forks.forEach((f) => byKey.set(f.forkKey, f));

  return forks
    .filter((fork) => {
      if (!fork.dependsOnForkKey) return true;
      const parent = byKey.get(fork.dependsOnForkKey);
      if (!parent || !parent.selectedOptionId) return false;
      return fork.dependsOnOptionIds.includes(parent.selectedOptionId);
    })
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

/**
 * Deterministic cost & delivery date engine — LLM NEVER invents these numbers!
 */
export function calculatePricingAndSchedule(params: {
  developer: Pick<UserEntity, "currency" | "hourlyRate" | "hoursPerDay" | "workDays" | "availableFrom">;
  forks: ProjectForkEntity[];
  statedBudget?: number;
  targetDeadlineDate?: string;
  targetDeadlineText?: string;
  contingencyPct?: number;
  discountPct?: number;
  taxPct?: number;
}): PricingBreakdown {
  const {
    developer,
    forks,
    statedBudget,
    targetDeadlineDate,
    targetDeadlineText,
    contingencyPct = 0,
    discountPct = 0,
    taxPct = 0,
  } = params;
  const visibleForks = getVisibleForks(forks);

  // Baseline discovery, project setup, QA & launch
  const baseHours = 8;
  let phase1Hours = baseHours;
  let phase2Hours = 0;

  const lineItems: PricingBreakdown["lineItems"] = [];

  for (const fork of visibleForks) {
    if (!fork.selectedOptionId) {
      lineItems.push({
        forkKey: fork.forkKey,
        title: fork.title,
        optionLabel: "Unresolved",
        hours: 0,
        cost: 0,
        phase: 1,
        status: "unresolved",
      });
      continue;
    }

    const opt = fork.options.find((o) => o.id === fork.selectedOptionId);
    if (!opt) continue;

    const status = opt.isUnsure ? "unsure" : opt.isCustom ? "custom" : "resolved";
    const cost = computeOptionCost(opt.hours, developer.hourlyRate);
    if (opt.phase === 2) {
      phase2Hours += opt.hours;
    } else {
      phase1Hours += opt.hours;
    }

    lineItems.push({
      forkKey: fork.forkKey,
      title: fork.title,
      optionLabel:
        opt.isCustom && fork.customAnswerText
          ? `Something else: ${fork.customAnswerText.slice(0, 42)}`
          : opt.label,
      hours: opt.hours,
      cost,
      phase: opt.phase,
      status,
    });
  }

  const selectedHours = phase1Hours + phase2Hours - baseHours;
  const totalHours = baseHours + selectedHours;
  const baseCost = computeOptionCost(baseHours, developer.hourlyRate);
  const selectedCost = computeOptionCost(selectedHours, developer.hourlyRate);
  const totalCost = computeOptionCost(totalHours, developer.hourlyRate);
  const phase1Cost = computeOptionCost(phase1Hours, developer.hourlyRate);
  const phase2Cost = computeOptionCost(phase2Hours, developer.hourlyRate);

  const safeContingencyPct = Math.max(0, Math.min(50, contingencyPct));
  const safeDiscountPct = Math.max(0, Math.min(50, discountPct));
  const safeTaxPct = Math.max(0, Math.min(35, taxPct));

  const contingencyAmount = Math.round((totalCost * safeContingencyPct) / 100);
  const preDiscount = totalCost + contingencyAmount;
  const discountAmount = Math.round((preDiscount * safeDiscountPct) / 100);
  const taxableBase = Math.max(0, preDiscount - discountAmount);
  const taxAmount = Math.round((taxableBase * safeTaxPct) / 100);
  const grandTotalCost = taxableBase + taxAmount;

  const hoursPerDay = Math.max(1, developer.hoursPerDay);
  const estimatedWorkingDays = Math.ceil(totalHours / hoursPerDay);
  const phase1Days = Math.ceil(phase1Hours / hoursPerDay);

  const startIso =
    new Date(developer.availableFrom).getTime() > Date.now()
      ? developer.availableFrom
      : new Date().toISOString();

  const estimatedDelivery = addWorkingDays(
    startIso,
    estimatedWorkingDays,
    developer.workDays
  );
  const phase1Delivery = addWorkingDays(startIso, phase1Days, developer.workDays);

  let daysRemainingToTarget: number | undefined;
  let exceedsDeadline = false;
  if (targetDeadlineDate) {
    const targetMs = new Date(targetDeadlineDate).getTime();
    daysRemainingToTarget = Math.ceil((targetMs - Date.now()) / 86400000);
    exceedsDeadline = estimatedDelivery.getTime() > targetMs;
  }

  const exceedsBudget = Boolean(statedBudget && grandTotalCost > statedBudget);
  const budgetDelta = statedBudget ? grandTotalCost - statedBudget : undefined;

  // Automatic Phase 1 / Phase 2 split suggestion when exceeding budget OR deadline
  let phaseSplitSuggestion: PricingBreakdown["phaseSplitSuggestion"];
  if (exceedsDeadline || exceedsBudget) {
    const heavyOptionalKeys = [
      "admin_cms",
      "visual_design",
      "page_scope",
      "payment_gateway",
      "delivery_charges",
      "refund_policy",
      "maintenance_plan",
    ];

    const phase1Items: string[] = ["Core pages & mobile-responsive setup (8h base)"];
    const phase2Items: string[] = [];
    let trimmedP1Hours = baseHours;

    for (const item of lineItems) {
      if (item.status === "unresolved" || item.hours === 0) continue;
      const shouldDefer =
        item.phase === 2 ||
        (exceedsDeadline && item.hours >= 8 && heavyOptionalKeys.includes(item.forkKey)) ||
        (exceedsBudget && item.cost >= developer.hourlyRate * 6 && heavyOptionalKeys.includes(item.forkKey));

      if (shouldDefer) {
        phase2Items.push(`${item.title}: ${item.optionLabel} (${item.hours}h)`);
      } else {
        phase1Items.push(`${item.title}: ${item.optionLabel} (${item.hours}h)`);
        trimmedP1Hours += item.hours;
      }
    }

    if (phase2Items.length > 0) {
      const p1Cost = computeOptionCost(trimmedP1Hours, developer.hourlyRate);
      const p1Days = Math.ceil(trimmedP1Hours / hoursPerDay);
      const p1Date = addWorkingDays(startIso, p1Days, developer.workDays);
      const reasons: string[] = [];
      if (exceedsDeadline && targetDeadlineText) {
        reasons.push(`Current estimate misses "${targetDeadlineText}"`);
      }
      if (exceedsBudget && statedBudget) {
        reasons.push(
          `Exceeds stated budget by ${developer.currency} ${(totalCost - statedBudget).toLocaleString()}`
        );
      }

      phaseSplitSuggestion = {
        needed: true,
        reason: reasons.join(" and ") + ". Deferring secondary items gets you live on time.",
        phase1Items,
        phase2Items,
        phase1Cost: p1Cost,
        phase1Days: p1Days,
        phase1DeliveryDate: p1Date.toISOString(),
        savedCost: Math.max(0, totalCost - p1Cost),
        savedDays: Math.max(0, estimatedWorkingDays - p1Days),
      };
    }
  }

  return {
    currency: developer.currency,
    hourlyRate: developer.hourlyRate,
    hoursPerDay,
    availableFrom: startIso,
    baseHours,
    selectedHours,
    totalHours,
    phase1Hours,
    phase2Hours,
    baseCost,
    selectedCost,
    totalCost,
    contingencyPct: safeContingencyPct,
    contingencyAmount,
    discountPct: safeDiscountPct,
    discountAmount,
    taxPct: safeTaxPct,
    taxAmount,
    grandTotalCost,
    phase1Cost,
    phase2Cost,
    estimatedWorkingDays,
    estimatedDeliveryDate: estimatedDelivery.toISOString(),
    phase1DeliveryDate: phase1Delivery.toISOString(),
    targetDeadlineDate,
    targetDeadlineText,
    daysRemainingToTarget,
    exceedsDeadline,
    exceedsBudget,
    budgetDelta,
    lineItems,
    phaseSplitSuggestion,
  };
}

export function formatMoney(amount: number, currency = "INR"): string {
  try {
    return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}

export function formatShortDate(iso?: string): string {
  if (!iso) return "TBD";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}
