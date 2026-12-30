import { CATEGORY_META } from "./rubrics";
import {
  BriefVersion,
  CategoryScore,
  ParsedMessage,
  RequirementItem,
  VersionDiff,
  VersionDiffEntry,
} from "./types";

function normalizeForMatch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, " ")
    .replace(/[.,!?;:()\[\]{}"]/g, "")
    .trim();
}

/**
 * Verifies that an extracted quote genuinely exists inside the source messages.
 * Also attempts to recover the exact matching messageId if omitted or wrong.
 */
export function verifyEvidenceQuote(
  quote: string | undefined,
  messages: ParsedMessage[],
  claimedMessageId?: string
): { verified: boolean; matchedMessageId?: string; cleanQuote?: string } {
  if (!quote || quote.trim().length < 4) {
    return { verified: false, matchedMessageId: claimedMessageId };
  }

  const trimmed = quote.trim().replace(/^["']|["']$/g, "");
  const needle = normalizeForMatch(trimmed);
  if (needle.length < 4) {
    return { verified: false, matchedMessageId: claimedMessageId };
  }

  // First check the claimed message
  if (claimedMessageId) {
    const claimed = messages.find((m) => m.id === claimedMessageId);
    if (claimed && normalizeForMatch(claimed.text).includes(needle)) {
      return { verified: true, matchedMessageId: claimed.id, cleanQuote: trimmed };
    }
  }

  // Search across all messages
  for (const msg of messages) {
    if (normalizeForMatch(msg.text).includes(needle)) {
      return { verified: true, matchedMessageId: msg.id, cleanQuote: trimmed };
    }
  }

  // Fuzzy token-overlap fallback (handles ellipses or minor quote truncation)
  const needleTokens = needle.split(" ").filter((t) => t.length > 2);
  if (needleTokens.length >= 3) {
    let bestMsg: ParsedMessage | undefined;
    let bestRatio = 0;
    for (const msg of messages) {
      const hay = normalizeForMatch(msg.text);
      const hits = needleTokens.filter((t) => hay.includes(t)).length;
      const ratio = hits / needleTokens.length;
      if (ratio > bestRatio) {
        bestRatio = ratio;
        bestMsg = msg;
      }
    }
    if (bestRatio >= 0.8 && bestMsg) {
      return { verified: true, matchedMessageId: bestMsg.id, cleanQuote: trimmed };
    }
  }

  return { verified: false, matchedMessageId: claimedMessageId, cleanQuote: trimmed };
}

export function computeReadiness(requirements: RequirementItem[]): {
  readinessScore: number;
  readinessLabel: string;
  categoryScores: CategoryScore[];
} {
  const categoryScores: CategoryScore[] = CATEGORY_META.map((meta) => {
    const items = requirements.filter((r) => r.category === meta.key);
    const confirmed = items.filter((r) => r.status === "confirmed").length;
    const unclear = items.filter((r) => r.status === "unclear").length;
    const missing = items.filter((r) => r.status === "missing").length;
    const total = items.length;
    const rawScore = total === 0 ? 100 : ((confirmed + unclear * 0.4) / total) * 100;

    return {
      category: meta.key,
      label: meta.shortLabel,
      weight: meta.weight,
      confirmed,
      unclear,
      missing,
      total,
      score: Math.round(rawScore),
    };
  });

  const activeWeightSum = categoryScores
    .filter((c) => c.total > 0)
    .reduce((acc, c) => acc + c.weight, 0);

  const weighted =
    activeWeightSum === 0
      ? 0
      : categoryScores.reduce((acc, c) => {
          if (c.total === 0) return acc;
          return acc + (c.score * c.weight) / activeWeightSum;
        }, 0);

  const readinessScore = Math.max(0, Math.min(100, Math.round(weighted)));
  const readinessLabel = getReadinessLabel(readinessScore);

  return { readinessScore, readinessLabel, categoryScores };
}

export function getReadinessLabel(score: number): string {
  if (score >= 85) return "Ready for Kickoff";
  if (score >= 65) return "Nearly Ready";
  if (score >= 45) return "Needs Clarification";
  return "High Risk — Gaps Open";
}

export function computeVersionDiff(
  previous: BriefVersion,
  nextRequirements: RequirementItem[],
  nextScore: number,
  remainingBlockers: number,
  toVersionNumber: number
): VersionDiff {
  const entries: VersionDiffEntry[] = [];
  const prevByKey = new Map<string, RequirementItem>();
  previous.requirements.forEach((r) => {
    const key = (r.rubricKey || r.title).toLowerCase().trim();
    prevByKey.set(key, r);
  });

  const rank = { missing: 0, unclear: 1, confirmed: 2 };
  let resolvedCount = 0;
  let newlyAddedCount = 0;

  for (const curr of nextRequirements) {
    const key = (curr.rubricKey || curr.title).toLowerCase().trim();
    const prev = prevByKey.get(key);
    if (!prev) {
      newlyAddedCount += 1;
      entries.push({
        requirementId: curr.id,
        title: curr.title,
        category: curr.category,
        changeType: "added",
        newStatus: curr.status,
        note: "Newly surfaced in follow-up thread.",
      });
      continue;
    }

    if (rank[curr.status] > rank[prev.status]) {
      resolvedCount += 1;
      entries.push({
        requirementId: curr.id,
        title: curr.title,
        category: curr.category,
        changeType: "promoted",
        previousStatus: prev.status,
        newStatus: curr.status,
        note: `${prev.status} → ${curr.status}`,
      });
    } else if (rank[curr.status] < rank[prev.status]) {
      entries.push({
        requirementId: curr.id,
        title: curr.title,
        category: curr.category,
        changeType: "downgraded",
        previousStatus: prev.status,
        newStatus: curr.status,
        note: `Changed from ${prev.status} to ${curr.status}`,
      });
    } else if (prev.detail !== curr.detail) {
      entries.push({
        requirementId: curr.id,
        title: curr.title,
        category: curr.category,
        changeType: "updated",
        previousStatus: prev.status,
        newStatus: curr.status,
        note: "Additional detail captured.",
      });
    }
  }

  const scoreDelta = nextScore - previous.readinessScore;
  const parts: string[] = [];
  if (resolvedCount > 0) parts.push(`${resolvedCount} requirement${resolvedCount === 1 ? "" : "s"} clarified`);
  if (newlyAddedCount > 0) parts.push(`${newlyAddedCount} new item${newlyAddedCount === 1 ? "" : "s"} added`);
  if (scoreDelta !== 0) parts.push(`readiness ${scoreDelta > 0 ? "+" : ""}${scoreDelta}%`);
  if (remainingBlockers > 0) parts.push(`${remainingBlockers} blocker${remainingBlockers === 1 ? "" : "s"} left`);

  return {
    fromVersion: previous.versionNumber,
    toVersion: toVersionNumber,
    scoreDelta,
    resolvedCount,
    newlyAddedCount,
    remainingBlockers,
    summary: parts.length > 0 ? parts.join(" · ") : "No major requirement status changes detected.",
    entries,
  };
}
