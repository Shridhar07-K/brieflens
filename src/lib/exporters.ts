import { CATEGORY_LABEL_MAP, PROJECT_TYPE_LABELS } from "./rubrics";
import { BriefVersion } from "./types";

export type MessageTone = "friendly" | "professional" | "concise";
export type MessageChannel = "email" | "chat";

export function buildClientFollowUpMessage(
  brief: BriefVersion,
  tone: MessageTone,
  channel: MessageChannel
): string {
  const openQuestions = brief.clarificationQuestions.filter((q) => !q.answered);
  if (openQuestions.length === 0) {
    return tone === "concise"
      ? `Everything for ${brief.projectTitle} looks clear! Ready to kick off as soon as you confirm.`
      : `Hi! Thanks for sharing all the details for ${brief.projectTitle}. Everything looks clear on our side — we're ready to finalize the proposal and kick off once you give the green light.`;
  }

  const blockers = openQuestions.filter((q) => q.priority === "blocker");
  const others = openQuestions.filter((q) => q.priority !== "blocker");

  const greeting =
    tone === "friendly"
      ? `Hi there! Thanks for reaching out about ${brief.projectTitle} — excited to get this moving.`
      : tone === "professional"
      ? `Hello,\n\nThank you for sharing your requirements for ${brief.projectTitle}. To ensure an accurate timeline, quote, and smooth delivery, could you confirm a few quick details below?`
      : `Quick clarifications needed before quoting ${brief.projectTitle}:`;

  const formatList = (items: typeof openQuestions, startNum: number) =>
    items
      .map((q, idx) => {
        const opts =
          q.suggestedOptions && q.suggestedOptions.length > 0 && tone !== "concise"
            ? `\n   Options: ${q.suggestedOptions.join(" / ")}`
            : "";
        return `${startNum + idx}. ${q.question}${opts}`;
      })
      .join(channel === "email" ? "\n\n" : "\n");

  const sections: string[] = [];
  if (channel === "email") {
    sections.push(`Subject: Quick clarifications for ${brief.projectTitle}`);
  }
  sections.push(greeting);

  if (blockers.length > 0) {
    sections.push(
      tone === "concise"
        ? formatList(blockers, 1)
        : `**Must-have details to lock scope:**\n${formatList(blockers, 1)}`
    );
  }

  if (others.length > 0) {
    const start = blockers.length + 1;
    sections.push(
      tone === "concise"
        ? formatList(others, start)
        : `**Helpful to confirm as well:**\n${formatList(others, start)}`
    );
  }

  const closing =
    tone === "friendly"
      ? "Once we have these, I'll send over the finalized brief, milestone plan, and quote right away. Happy to jump on a quick 15-min call if that's easier!"
      : tone === "professional"
      ? "Once confirmed, we will share the finalized project brief, deliverables checklist, and delivery schedule.\n\nBest regards,"
      : "Reply inline with numbers or let me know if a 10-min call is faster!";

  sections.push(closing);
  return sections.join("\n\n");
}

export function exportBriefToMarkdown(brief: BriefVersion): string {
  const confirmed = brief.requirements.filter((r) => r.status === "confirmed");
  const unclear = brief.requirements.filter((r) => r.status === "unclear");
  const missing = brief.requirements.filter((r) => r.status === "missing");

  const lines: string[] = [
    `# ${brief.projectTitle}`,
    "",
    `- **Project Type:** ${PROJECT_TYPE_LABELS[brief.detectedType]}`,
    `- **Version:** v${brief.versionNumber} (${brief.label})`,
    `- **Scope Readiness Score:** ${brief.readinessScore}% — *${brief.readinessLabel}*`,
    `- **Generated:** ${new Date(brief.createdAt).toLocaleString()}`,
    "",
    "## Executive Summary",
    brief.projectSummary,
    "",
  ];

  if (brief.contradictions.length > 0) {
    lines.push("## Conflicts & Scope Risks");
    brief.contradictions.forEach((c) => {
      lines.push(`- **[${c.severity.toUpperCase()}] ${c.title}:** ${c.explanation}`);
    });
    lines.push("");
  }

  const writeReqSection = (title: string, items: typeof confirmed) => {
    lines.push(`## ${title} (${items.length})`);
    if (items.length === 0) {
      lines.push("_None._");
    } else {
      items.forEach((r) => {
        const quote = r.evidenceQuote ? `\n  > "${r.evidenceQuote}" (${r.messageId || "source"})` : "";
        const reason = r.ambiguityReason ? `\n  - *Why unclear:* ${r.ambiguityReason}` : "";
        lines.push(
          `- **${r.title}** _(${CATEGORY_LABEL_MAP[r.category]})_ — ${r.detail}${reason}${quote}`
        );
      });
    }
    lines.push("");
  };

  writeReqSection("Confirmed Requirements", confirmed);
  writeReqSection("Unclear / Ambiguous Requirements", unclear);
  writeReqSection("Missing Requirements", missing);

  lines.push("## Deliverables Checklist");
  const phases = Array.from(new Set(brief.deliverables.map((d) => d.phase)));
  phases.forEach((phase) => {
    lines.push(`### ${phase}`);
    brief.deliverables
      .filter((d) => d.phase === phase)
      .forEach((d) => {
        lines.push(
          `- [${d.checked ? "x" : " "}] **${d.title}** _(${d.state})_ — ${d.description}`
        );
      });
    lines.push("");
  });

  lines.push("## Clarification Questions");
  brief.clarificationQuestions.forEach((q, idx) => {
    lines.push(
      `${idx + 1}. [${q.priority.toUpperCase()}] ${q.answered ? "~~" : ""}${q.question}${q.answered ? "~~ (Answered)" : ""}`
    );
    lines.push(`   - *Why it matters:* ${q.whyItMatters}`);
  });
  lines.push("");

  if (brief.assumptions.length > 0) {
    lines.push("## Standard Assumptions");
    brief.assumptions.forEach((a) => lines.push(`- ${a}`));
    lines.push("");
  }

  return lines.join("\n");
}

export function downloadTextFile(filename: string, content: string, mimeType: string) {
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
