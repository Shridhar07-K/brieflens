import {
  BriefVersionEntity,
  HydratedProject,
  MilestonePreset,
  PaymentMilestone,
} from "./domain";
import { formatMoney, formatShortDate } from "./pricing";

export const MILESTONE_PRESET_LABELS: Record<MilestonePreset, string> = {
  "40_30_30": "40% / 30% / 30% (Standard)",
  "50_50": "50% / 50% (Fast Launch)",
  "30_40_30": "30% / 40% / 30% (Design-First)",
  "100_upfront": "100% Upfront (Small Sprint)",
};

const MILESTONE_SPLITS: Record<
  MilestonePreset,
  { label: string; pct: number; dueWhen: string; progressFrac: number }[]
> = {
  "40_30_30": [
    { label: "Kickoff Deposit", pct: 40, dueWhen: "Upon brief approval (to reserve slot)", progressFrac: 0 },
    { label: "Staging & Design Preview", pct: 30, dueWhen: "On interactive staging demo sign-off", progressFrac: 0.6 },
    { label: "Final Launch & Handoff", pct: 30, dueWhen: "Before live domain switch & code transfer", progressFrac: 1 },
  ],
  "50_50": [
    { label: "Advance Deposit", pct: 50, dueWhen: "Upon brief approval", progressFrac: 0 },
    { label: "Launch & Handoff", pct: 50, dueWhen: "On final acceptance before go-live", progressFrac: 1 },
  ],
  "30_40_30": [
    { label: "Discovery & Slot Lock", pct: 30, dueWhen: "Upon brief approval", progressFrac: 0 },
    { label: "Core Build Complete", pct: 40, dueWhen: "When core flows pass staging QA", progressFrac: 0.65 },
    { label: "Final Go-Live", pct: 30, dueWhen: "Upon production launch & walkthrough", progressFrac: 1 },
  ],
  "100_upfront": [
    { label: "Full Sprint Payment", pct: 100, dueWhen: "Upon brief approval (priority kickoff)", progressFrac: 0 },
  ],
};

/**
 * Deterministic payment milestone schedule anchored to the start and delivery dates.
 * Rounding remainder is always placed on the final milestone so sum === grandTotalCost.
 */
export function calculatePaymentMilestones(params: {
  grandTotalCost: number;
  preset?: MilestonePreset;
  startDateIso: string;
  deliveryDateIso: string;
}): PaymentMilestone[] {
  const preset = params.preset || "40_30_30";
  const def = MILESTONE_SPLITS[preset] || MILESTONE_SPLITS["40_30_30"];
  const startMs = new Date(params.startDateIso).getTime();
  const endMs = Math.max(startMs, new Date(params.deliveryDateIso).getTime());
  const span = endMs - startMs;

  let allocated = 0;
  return def.map((step, idx) => {
    const isLast = idx === def.length - 1;
    const amount = isLast
      ? Math.max(0, params.grandTotalCost - allocated)
      : Math.round((params.grandTotalCost * step.pct) / 100);
    allocated += amount;
    const dueMs = Math.round(startMs + span * step.progressFrac);
    return {
      id: `ms_${preset}_${idx + 1}`,
      label: step.label,
      percentage: step.pct,
      amount,
      dueWhen: step.dueWhen,
      dueDate: new Date(dueMs).toISOString(),
    };
  });
}

export type FollowUpChannel = "whatsapp" | "email" | "dm";
export type FollowUpTone = "friendly" | "professional" | "concise";

export function buildProjectFollowUpMessage(params: {
  project: HydratedProject;
  channel: FollowUpChannel;
  tone: FollowUpTone;
  origin?: string;
}): { subject?: string; body: string } {
  const { project, channel, tone, origin } = params;
  const unresolvedForks = project.visibleForks.filter((f) => !f.selectedOptionId);
  const unsureForks = project.visibleForks.filter(
    (f) => f.selectedOptionId && f.options.find((o) => o.id === f.selectedOptionId)?.isUnsure
  );
  const openConflicts = project.conflicts.filter((c) => !c.resolved && c.severity === "high");
  const missingAssets = project.clientAssets.filter((a) => !a.received).slice(0, 4);

  const clientGreetingName = project.clientName ? ` ${project.clientName}` : "";
  const shareUrl = project.shareToken
    ? `${origin || ""}/c/${project.shareToken}`
    : undefined;

  const subject = `Quick confirmations for ${project.title}`;

  const lines: string[] = [];

  if (tone === "friendly") {
    lines.push(
      `Hi${clientGreetingName}! Thanks again for reaching out about *${project.title}* — excited to get this launched${
        project.targetDeadlineText ? ` ${project.targetDeadlineText}` : ""
      }.`
    );
  } else if (tone === "professional") {
    lines.push(
      `Hello${clientGreetingName},\n\nThank you for sharing the requirements for ${project.title}. To finalize the scope, pricing, and delivery schedule, please review a few quick items below.`
    );
  } else {
    lines.push(`Quick check-in for ${project.title} (${formatMoney(project.pricing.grandTotalCost, project.currency)} est.):`);
  }

  if (openConflicts.length > 0) {
    lines.push("");
    lines.push(channel === "whatsapp" ? "*Quick clarifications needed:*" : "Quick clarifications needed:");
    openConflicts.forEach((c) => {
      lines.push(`- ${c.title}`);
    });
  }

  if (unresolvedForks.length > 0 || unsureForks.length > 0) {
    lines.push("");
    lines.push(channel === "whatsapp" ? "*Open choices to lock scope:*" : "Open choices to lock scope:");
    [...unresolvedForks, ...unsureForks].forEach((f, idx) => {
      lines.push(`${idx + 1}. ${f.title} — ${f.question}`);
    });
  }

  if (missingAssets.length > 0 && tone !== "concise") {
    lines.push("");
    lines.push(
      channel === "whatsapp"
        ? "*Assets we'll need soon (to hit your date):*"
        : "Assets we'll need soon (to hit your target date):"
    );
    missingAssets.forEach((a) => {
      lines.push(`- ${a.title} (due ${formatShortDate(a.dueDate)})`);
    });
  }

  if (shareUrl) {
    lines.push("");
    lines.push(
      tone === "concise"
        ? `Pick options here (no login): ${shareUrl}`
        : `You can tap your choices directly here (no login needed, updates live price & delivery date):\n${shareUrl}`
    );
  }

  lines.push("");
  if (tone === "friendly") {
    lines.push(
      `Current estimate: ${formatMoney(project.pricing.grandTotalCost, project.currency)} · ETA ${formatShortDate(
        project.pricing.estimatedDeliveryDate
      )}. Happy to hop on a quick 10-min call if that's easier!`
    );
  } else if (tone === "professional") {
    lines.push(
      `Current estimate: ${formatMoney(project.pricing.grandTotalCost, project.currency)} (${project.pricing.totalHours}h) · Estimated delivery: ${formatShortDate(
        project.pricing.estimatedDeliveryDate
      )}.\n\nOnce confirmed, we will lock the approved brief and share the kickoff milestone invoice.\n\nBest regards,`
    );
  } else {
    lines.push(
      `ETA: ${formatShortDate(project.pricing.estimatedDeliveryDate)}. Reply with any questions!`
    );
  }

  const body =
    channel === "whatsapp"
      ? lines.join("\n")
      : lines.join("\n").replace(/\*/g, "");

  return { subject: channel === "email" ? subject : undefined, body };
}

export function exportHydratedBriefToMarkdown(project: HydratedProject): string {
  const { pricing } = project;
  const lines: string[] = [
    `# ${project.title}`,
    "",
    `- **Client:** ${project.clientName || "—"}`,
    `- **Status:** ${project.status.toUpperCase()}`,
    `- **Readiness:** ${project.readiness.score}% (${project.readiness.label})`,
    `- **Target Deadline:** ${project.targetDeadlineText || "Not specified"}`,
    `- **Estimated Delivery:** ${formatShortDate(pricing.estimatedDeliveryDate)} (${pricing.estimatedWorkingDays} working days)`,
    `- **Grand Total Quote:** ${formatMoney(pricing.grandTotalCost, pricing.currency)} (${pricing.totalHours}h)`,
    "",
    "## Executive Summary",
    project.briefSummary,
    "",
    "## Financial Quote Breakdown",
    `| Line Item | Hours | Cost |`,
    `|---|---:|---:|`,
    `| Base setup, discovery & QA | ${pricing.baseHours}h | ${formatMoney(pricing.baseCost, pricing.currency)} |`,
  ];

  for (const li of pricing.lineItems) {
    if (li.status === "unresolved") {
      lines.push(`| ${li.title} _(Unresolved)_ | — | TBD |`);
    } else {
      lines.push(
        `| ${li.title}: ${li.optionLabel} (P${li.phase}) | ${li.hours}h | ${formatMoney(li.cost, pricing.currency)} |`
      );
    }
  }

  lines.push(`| **Subtotal** | **${pricing.totalHours}h** | **${formatMoney(pricing.totalCost, pricing.currency)}** |`);
  if (pricing.contingencyAmount > 0) {
    lines.push(`| Contingency Buffer (${pricing.contingencyPct}%) | — | ${formatMoney(pricing.contingencyAmount, pricing.currency)} |`);
  }
  if (pricing.discountAmount > 0) {
    lines.push(`| Discount (${pricing.discountPct}%) | — | -${formatMoney(pricing.discountAmount, pricing.currency)} |`);
  }
  if (pricing.taxAmount > 0) {
    lines.push(`| Tax / GST (${pricing.taxPct}%) | — | ${formatMoney(pricing.taxAmount, pricing.currency)} |`);
  }
  lines.push(`| **Grand Total** | | **${formatMoney(pricing.grandTotalCost, pricing.currency)}** |`);
  lines.push("");

  lines.push("## Payment Milestones");
  for (const m of project.milestones) {
    lines.push(
      `- **${m.label} (${m.percentage}%):** ${formatMoney(m.amount, pricing.currency)} — ${m.dueWhen}${
        m.dueDate ? ` (Target: ${formatShortDate(m.dueDate)})` : ""
      }`
    );
  }
  lines.push("");

  lines.push("## Verified Requirements");
  for (const r of project.requirements) {
    const badge = r.status.toUpperCase();
    lines.push(`- **[${badge}] ${r.title}** (${r.category}) — ${r.detail}`);
    if (r.sourceQuote) {
      lines.push(`  > "${r.sourceQuote}" ${r.quoteVerified ? "(Verified verbatim)" : ""}`);
    }
  }
  lines.push("");

  lines.push("## Deliverables Checklist");
  for (const d of project.deliverables) {
    lines.push(
      `- [${d.checked ? "x" : " "}] **${d.title}** (Phase ${d.phase}, Owner: ${d.responsible}) — _Done when:_ ${d.doneWhen}`
    );
  }
  lines.push("");

  lines.push("## Client-Supplied Content & Access");
  for (const a of project.clientAssets) {
    lines.push(
      `- [${a.received ? "x" : " "}] **${a.title}** (${a.assetType}) — Due ${formatShortDate(a.dueDate)} · ${a.description}`
    );
  }
  lines.push("");

  if (project.scopeChanges.length > 0) {
    lines.push("## Scope Guard Change Requests");
    for (const sc of project.scopeChanges) {
      lines.push(
        `- **[${sc.classification.toUpperCase()} / ${sc.status.toUpperCase()}] ${sc.title}** — ${
          sc.costImpact > 0
            ? `+${formatMoney(sc.costImpact, pricing.currency)} (+${sc.hoursImpact}h)`
            : "Included"
        } — ${sc.rationale}`
      );
    }
    lines.push("");
  }

  if (project.briefVersions[0]) {
    const v = project.briefVersions[0];
    lines.push("## Latest Snapshot");
    lines.push(
      `- **${v.label}** · Fingerprint: \`${v.fingerprint}\` · By: ${v.approvedBy || "Developer"} · Total: ${formatMoney(v.totalCost, v.currency)}`
    );
  }

  return lines.join("\n");
}

function icsEscape(str: string): string {
  return str
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function toIcsDate(iso: string): string {
  const d = new Date(iso);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

/**
 * Generates an RFC 5545 `.ics` calendar file containing kickoff, client asset
 * due dates, payment milestones, and target delivery date.
 */
export function generateProjectICS(project: HydratedProject): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const events: string[] = [];

  const addEvent = (uid: string, dateIso: string | undefined, summary: string, description: string) => {
    if (!dateIso) return;
    const dStr = toIcsDate(dateIso);
    const nextDay = new Date(new Date(dateIso).getTime() + 86400000).toISOString();
    events.push(
      [
        "BEGIN:VEVENT",
        `UID:${uid}@brieflens.local`,
        `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${dStr}`,
        `DTEND;VALUE=DATE:${toIcsDate(nextDay)}`,
        `SUMMARY:${icsEscape(summary)}`,
        `DESCRIPTION:${icsEscape(description)}`,
        "END:VEVENT",
      ].join("\r\n")
    );
  };

  addEvent(
    `kickoff-${project.id}`,
    project.pricing.availableFrom,
    `[${project.title}] Project Kickoff`,
    `Start development sprint (${project.pricing.totalHours}h estimated).`
  );

  project.clientAssets
    .filter((a) => !a.received && a.dueDate)
    .forEach((a) => {
      addEvent(
        `asset-${a.id}`,
        a.dueDate,
        `[${project.title}] Asset Due: ${a.title}`,
        `${a.description} (${a.requiredBefore || "Needed on schedule"})`
      );
    });

  project.milestones.forEach((m) => {
    addEvent(
      `milestone-${project.id}-${m.id}`,
      m.dueDate,
      `[${project.title}] Milestone: ${m.label} (${formatMoney(m.amount, project.currency)})`,
      m.dueWhen
    );
  });

  addEvent(
    `launch-${project.id}`,
    project.pricing.estimatedDeliveryDate,
    `[${project.title}] Estimated Delivery / Launch`,
    `Target: ${project.targetDeadlineText || "Standard estimate"} · Grand total: ${formatMoney(project.pricing.grandTotalCost, project.currency)}`
  );

  if (project.targetDeadlineDate) {
    addEvent(
      `target-${project.id}`,
      project.targetDeadlineDate,
      `[${project.title}] Client Target Deadline (${project.targetDeadlineText || ""})`,
      "Hard target deadline requested by client."
    );
  }

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BriefLens//Project Schedule//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...events,
    "END:VCALENDAR",
  ].join("\r\n");
}

export interface SnapshotDiffResult {
  costDelta: number;
  hoursDelta: number;
  fromLabel: string;
  toLabel: string;
  changes: {
    forkKey: string;
    title: string;
    kind: "added" | "removed" | "changed";
    fromValue?: string;
    toValue?: string;
  }[];
}

interface SnapshotChoiceItem {
  forkKey: string;
  title: string;
  selectedOptionId?: string;
  selectedLabel: string;
  customAnswerText?: string;
}

export function extractSnapshotChoices(version: BriefVersionEntity): SnapshotChoiceItem[] {
  const raw = (version.snapshot as { choices?: unknown })?.choices;
  if (!Array.isArray(raw)) return [];
  return raw as SnapshotChoiceItem[];
}

export function diffProjectSnapshots(params: {
  fromVersion: BriefVersionEntity;
  toVersion?: BriefVersionEntity;
  liveProject?: HydratedProject;
}): SnapshotDiffResult {
  const { fromVersion, toVersion, liveProject } = params;

  const fromChoices = extractSnapshotChoices(fromVersion);
  const toChoices: SnapshotChoiceItem[] = toVersion
    ? extractSnapshotChoices(toVersion)
    : (liveProject?.visibleForks || []).map((f) => ({
        forkKey: f.forkKey,
        title: f.title,
        selectedOptionId: f.selectedOptionId,
        selectedLabel: f.options.find((o) => o.id === f.selectedOptionId)?.label || "Unresolved",
        customAnswerText: f.customAnswerText,
      }));

  const fromMap = new Map(fromChoices.map((c) => [c.forkKey, c]));
  const toMap = new Map(toChoices.map((c) => [c.forkKey, c]));
  const allKeys = Array.from(new Set([...fromMap.keys(), ...toMap.keys()]));

  const changes: SnapshotDiffResult["changes"] = [];
  for (const key of allKeys) {
    const a = fromMap.get(key);
    const b = toMap.get(key);
    if (!a && b) {
      changes.push({ forkKey: key, title: b.title, kind: "added", toValue: b.selectedLabel });
    } else if (a && !b) {
      changes.push({ forkKey: key, title: a.title, kind: "removed", fromValue: a.selectedLabel });
    } else if (a && b && (a.selectedOptionId !== b.selectedOptionId || a.customAnswerText !== b.customAnswerText)) {
      changes.push({
        forkKey: key,
        title: b.title || a.title,
        kind: "changed",
        fromValue: a.customAnswerText ? `${a.selectedLabel} (${a.customAnswerText})` : a.selectedLabel,
        toValue: b.customAnswerText ? `${b.selectedLabel} (${b.customAnswerText})` : b.selectedLabel,
      });
    }
  }

  const toCost = toVersion
    ? toVersion.totalCost
    : liveProject?.pricing.grandTotalCost ?? fromVersion.totalCost;
  const toHours = toVersion
    ? toVersion.totalHours
    : liveProject?.pricing.totalHours ?? fromVersion.totalHours;

  return {
    fromLabel: fromVersion.label,
    toLabel: toVersion ? toVersion.label : "Current Live Draft",
    costDelta: toCost - fromVersion.totalCost,
    hoursDelta: toHours - fromVersion.totalHours,
    changes,
  };
}

export interface ProjectTemplate {
  id: string;
  label: string;
  badge: string;
  title: string;
  clientName: string;
  budget: string;
  channelHint: "auto" | "whatsapp" | "email" | "paste";
  rawText: string;
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: "bakery_pongal",
    label: "Bakery (Pongal)",
    badge: "Flagship Demo",
    title: "Bakery Online Ordering Website",
    clientName: "SweetCrumb Bakery",
    budget: "35000",
    channelHint: "paste",
    rawText:
      "Need a website for my bakery, customers should order online, make it modern, need it before Pongal.",
  },
  {
    id: "tanglish_whatsapp",
    label: "Tanglish + PII",
    badge: "Mixed-Lang",
    title: "Sweet Shop (Tanglish WhatsApp)",
    clientName: "Kavitha Sweets",
    budget: "25000",
    channelHint: "whatsapp",
    rawText: `[25/12/26, 10:02 AM] Kavitha: Vanakkam bro! Namma sweet shop ku website venum.
[25/12/26, 10:03 AM] Kavitha: Online order panna option venum, modern ah irukkanum. Budget ₹25,000 kulla.
[25/12/26, 10:05 AM] Kavitha: Pongal ku munnaadi launch panna mudiyuma? My phone is 9876543210 email kavitha@sweets.in`,
  },
  {
    id: "clinic_booking",
    label: "Dental / Salon",
    badge: "Services",
    title: "Clinic Appointment Website",
    clientName: "SmileCraft Dental",
    budget: "40000",
    channelHint: "email",
    rawText: `From: dr.meena@smilecraft.example
Subject: Website redesign & online bookings

Hi, we need a clean modern website with Home, About, Services, Gallery, and Contact pages.
Patients should book appointments online and pay a consultation fee upfront if possible.
Please share how we can update timings and festive offers ourselves. Target launch in 4 weeks, budget around ₹40,000.`,
  },
  {
    id: "retail_boutique",
    label: "Boutique Store",
    badge: "E-Commerce",
    title: "Handloom Saree Boutique",
    clientName: "Kanchipuram Looms",
    budget: "65000",
    channelHint: "paste",
    rawText:
      "Looking to launch our saree boutique online before Diwali. Customers should browse collections, add to cart, pay online with Razorpay UPI, and check delivery charges by pin code. Need logo/photos polish and an easy way to update stock.",
  },
];

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
