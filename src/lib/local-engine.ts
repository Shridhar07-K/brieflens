import { PROJECT_RUBRICS, RubricItem } from "./rubrics";
import {
  ConcreteProjectType,
  LLMAnalysisOutput,
  ParsedMessage,
  RequirementStatus,
} from "./types";

function extractSnippet(text: string, matchedKeyword: string): string {
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 6);

  const lowerKw = matchedKeyword.toLowerCase();
  const match = sentences.find((s) => s.toLowerCase().includes(lowerKw));
  const raw = match || sentences[0] || text;
  if (raw.length <= 160) return raw;
  const idx = raw.toLowerCase().indexOf(lowerKw);
  if (idx === -1) return raw.slice(0, 155).trim();
  const start = Math.max(0, idx - 55);
  const end = Math.min(raw.length, idx + matchedKeyword.length + 85);
  return raw.slice(start, end).trim();
}

function findEvidenceForRubric(
  item: RubricItem,
  messages: ParsedMessage[]
): {
  status: RequirementStatus;
  evidenceQuote?: string;
  messageId?: string;
  detail: string;
  ambiguityReason?: string;
} {
  // Prefer later follow-up messages when clients clarify earlier ambiguity
  const ordered = [...messages].reverse();

  let bestMessage: ParsedMessage | undefined;
  let bestKeyword: string | undefined;
  let hitCount = 0;
  let matchedVagueHint: string | undefined;

  for (const msg of ordered) {
    const lower = msg.text.toLowerCase();

    const matchedKeywords = item.keywords.filter((kw) => lower.includes(kw));
    const matchedVagues = (item.vagueHints || []).filter((vh) => lower.includes(vh));

    if (matchedKeywords.length > 0 || matchedVagues.length > 0) {
      // Score this message; follow-up messages get a strong tie-break boost
      const score =
        matchedKeywords.length * 2 +
        (msg.isFollowUp ? 3 : 0) +
        (matchedVagues.length > 0 && !msg.isFollowUp ? 0.5 : 0);

      if (score > hitCount) {
        hitCount = score;
        bestMessage = msg;
        bestKeyword = matchedKeywords[0] || matchedVagues[0];
        matchedVagueHint = matchedVagues[0];
      }
    }
  }

  if (!bestMessage || !bestKeyword) {
    return {
      status: "missing",
      detail: `Not mentioned in the client thread. ${item.description}`,
    };
  }

  const snippet = extractSnippet(bestMessage.text, bestKeyword);
  const snippetLower = snippet.toLowerCase();

  // Check if snippet contains concrete numbers/named tools/dates or explicit deferrals
  const hasSpecifics =
    /\b(\d+\s*(?:week|month|day|page|sku|product|blend|size|role|revision|round|hour|min|case stud|%)s?)\b/i.test(snippet) ||
    /\b(stripe|razorpay|paypal|upi|supabase|firebase|vercel|netlify|aws|shopify|medusa|sanity|webflow|framer|wordpress|plausible|ga4|github|figma|loom|jwt|oauth|rest|graphql|postgres|ios|android|flutter|react native|june|july|aug|may|april|march|jan|feb|sep|oct|nov|dec|phase 2|skip for mvp|push .+ to phase 2|flat-rate|gst|vat|301 redirect|sso|₹|\$|€|£)\b/i.test(snippet) ||
    (item.keywords.filter((kw) => snippetLower.includes(kw)).length >= 3) ||
    (bestMessage.isFollowUp && snippet.length >= 25);

  const hasVagueSignal =
    Boolean(matchedVagueHint && snippetLower.includes(matchedVagueHint)) ||
    /\b(maybe|probably|eventually|tbd|later|roughly|some |a bunch|few |asap|soon|reasonable|depends|next week|still finalizing|might want|if it's easy|turnkey|stuff|cool animation|wow factor)\b/i.test(snippet);

  if (hasVagueSignal && !hasSpecifics) {
    return {
      status: "unclear",
      evidenceQuote: snippet,
      messageId: bestMessage.id,
      detail: `Referenced in thread, but lacks concrete acceptance criteria.`,
      ambiguityReason: matchedVagueHint
        ? `Uses open-ended phrasing ("${matchedVagueHint}") without measurable scope or deadline.`
        : `Tentative or incomplete wording detected; needs explicit confirmation before build.`,
    };
  }

  if (hasSpecifics && (!hasVagueSignal || bestMessage.isFollowUp)) {
    return {
      status: "confirmed",
      evidenceQuote: snippet,
      messageId: bestMessage.id,
      detail: snippet,
    };
  }

  // Mentioned once with moderate clarity
  return {
    status: "unclear",
    evidenceQuote: snippet,
    messageId: bestMessage.id,
    detail: `Mentioned briefly: "${snippet}"`,
    ambiguityReason: `Needs confirmation on exact scope, edge cases, or ownership details.`,
  };
}

function detectContradictions(
  messages: ParsedMessage[],
  fullText: string
): LLMAnalysisOutput["contradictions"] {
  const contradictions: LLMAnalysisOutput["contradictions"] = [];
  const lower = fullText.toLowerCase();

  // Check 1: Aggressive timeline vs complex scope
  const hasShortDeadline = /\b(1 week|2 weeks|two weeks|asap|next week|few days|this friday)\b/i.test(lower);
  const hasHeavyScope =
    /\b(custom admin|admin dashboard|subscription|multi-tenant|ai |mobile app|ios.+android|marketplace|crm)\b/i.test(lower);
  const resolvedTimeline = /\b(6 weeks|5 weeks|8 weeks|phase 2|push .+ to phase 2|june 10|june 15|july 3)\b/i.test(lower);

  if (hasShortDeadline && hasHeavyScope && !resolvedTimeline) {
    const deadlineMsg = messages.find((m) =>
      /\b(1 week|2 weeks|two weeks|asap|next week|few days|this friday)\b/i.test(m.text)
    );
    const scopeMsg = messages.find((m) =>
      /\b(custom admin|admin dashboard|subscription|multi-tenant|ai |mobile app|marketplace|crm)\b/i.test(m.text)
    );
    contradictions.push({
      title: "Aggressive deadline vs. broad feature scope",
      explanation:
        "The requested launch timeline conflicts with complex custom features (e.g., admin portal, subscriptions, or AI workflows). Clarify an MVP cut or extend the delivery window.",
      severity: "high",
      relatedMessageIds: [deadlineMsg?.id, scopeMsg?.id].filter(Boolean) as string[],
      evidenceQuotes: [
        deadlineMsg ? extractSnippet(deadlineMsg.text, "week") : undefined,
        scopeMsg ? extractSnippet(scopeMsg.text, "admin") : undefined,
      ].filter(Boolean) as string[],
    });
  }

  // Check 2: Budget sensitivity vs extra stakeholders / "like major brand" expectations
  const mentionsTightBudget = /\b(reasonable|cheap|affordable|lean|small budget|depends on your quote)\b/i.test(lower);
  const mentionsExtraStakeholder = /\b(co-founder|stakeholder|board|manager|partner)\b/i.test(lower);
  const mentionsSingleApprover = /\b(single approver|sole approver|signs off)\b/i.test(lower);

  if (mentionsTightBudget && mentionsExtraStakeholder && !mentionsSingleApprover) {
    const budgetMsg = messages.find((m) =>
      /\b(reasonable|cheap|affordable|lean|small budget|depends on your quote)\b/i.test(m.text)
    );
    const stakeMsg = messages.find((m) =>
      /\b(co-founder|stakeholder|board|manager|partner)\b/i.test(m.text)
    );
    contradictions.push({
      title: "Open-ended budget with multiple reviewers",
      explanation:
        "The client expects a lean/reasonable budget while introducing additional stakeholders who may request revisions without a defined sign-off limit.",
      severity: "medium",
      relatedMessageIds: [budgetMsg?.id, stakeMsg?.id].filter(Boolean) as string[],
    });
  }

  // Check 3: "Launch soon" while client assets are not ready yet
  const assetsDelayed = /\b(next week|eventually|still finalizing|send .+ later|once our photographer)\b/i.test(lower);
  const hasRealDate = /\b(by may 22|will be ready by monday|uploaded to google drive by)\b/i.test(lower);
  if (assetsDelayed && !hasRealDate && (hasShortDeadline || /\b(summer|next month|press feature)\b/i.test(lower))) {
    const assetMsg = messages.find((m) =>
      /\b(next week|eventually|still finalizing|send .+ later|once our photographer)\b/i.test(m.text)
    );
    contradictions.push({
      title: "Content dependency risks launch date",
      explanation:
        "The target launch depends on photos, copy, or pricing data that the client has not finalized yet—build and QA cannot finish without a content freeze date.",
      severity: "medium",
      relatedMessageIds: assetMsg ? [assetMsg.id] : [],
    });
  }

  // Check 4: "Ready to go / turnkey" without handoff or hosting specified
  if (/\b(turnkey|ready to go|complete package)\b/i.test(lower) && !/\b(vercel|aws|github|repo|warranty)\b/i.test(lower)) {
    const turnkeyMsg = messages.find((m) => /\b(turnkey|ready to go|complete package)\b/i.test(m.text));
    contradictions.push({
      title: "Undefined 'turnkey' handoff expectations",
      explanation:
        "Asking for a 'turnkey' solution without specifying hosting ownership, documentation, or post-launch support frequently leads to end-of-project scope disputes.",
      severity: "low",
      relatedMessageIds: turnkeyMsg ? [turnkeyMsg.id] : [],
    });
  }

  return contradictions;
}

function buildTitleFromText(text: string, projectType: ConcreteProjectType): string {
  const subjectMatch = text.match(/Subject:\s*(.+)/i);
  if (subjectMatch?.[1]) return subjectMatch[1].replace(/^Re:\s*/i, "").trim().slice(0, 60);

  const brandMatch = text.match(/(?:brand|called|named|for our|studio)\s+([A-Z][A-Za-z0-9&\- ]{2,28})/);
  if (brandMatch?.[1]) return `${brandMatch[1].trim()} Project Brief`;

  const fallbackMap: Record<ConcreteProjectType, string> = {
    ecommerce: "E-commerce Storefront Brief",
    web_app_saas: "Web App / SaaS MVP Brief",
    marketing_website: "Website Redesign Brief",
    mobile_app: "Mobile App MVP Brief",
    api_backend: "API & Backend Service Brief",
  };
  return fallbackMap[projectType];
}

function parseBulletExtras(messages: ParsedMessage[], existingKeywords: string[]): string[] {
  const extras: string[] = [];
  for (const msg of messages) {
    const lines = msg.text.split("\n");
    for (const line of lines) {
      const m = line.trim().match(/^(?:[-*•]|\d+[.)])\s+(.{12,110})$/);
      if (m) {
        const cleaned = m[1].trim();
        const lower = cleaned.toLowerCase();
        const alreadyCovered = existingKeywords.some((k) => lower.includes(k));
        if (!alreadyCovered && extras.length < 2) {
          extras.push(cleaned);
        }
      }
    }
  }
  return extras;
}

export function runLocalSmartAnalysis(
  messages: ParsedMessage[],
  projectType: ConcreteProjectType,
  preferredTitle?: string
): LLMAnalysisOutput {
  const fullText = messages.map((m) => m.text).join("\n\n");
  const rubric = PROJECT_RUBRICS[projectType];

  const requirements: LLMAnalysisOutput["requirements"] = rubric.map((item) => {
    const match = findEvidenceForRubric(item, messages);
    return {
      rubricKey: item.key,
      category: item.category,
      title: item.title,
      status: match.status,
      detail: match.detail,
      ambiguityReason: match.ambiguityReason,
      suggestedOptions: match.status !== "confirmed" ? item.suggestedOptions : undefined,
      evidenceQuote: match.evidenceQuote,
      messageId: match.messageId,
    };
  });

  // Also capture explicit Phase 2 / out-of-scope deferrals noted in follow-ups as clarity wins
  const deferredRegex = /\b(phase 2|push .+ to phase 2|skip for mvp|can wait until)\b/i;
  const deferralMsg = [...messages].reverse().find((m) => deferredRegex.test(m.text));
  if (deferralMsg) {
    const snip = extractSnippet(deferralMsg.text, "phase 2");
    requirements.push({
      rubricKey: "mvp_exclusions",
      category: "features",
      title: "Explicit Out-of-Scope / Phase 2 Deferrals",
      status: "confirmed",
      detail: `Clearly deferred from MVP: ${snip}`,
      evidenceQuote: snip,
      messageId: deferralMsg.id,
    });
  }

  // Capture any extra explicit bullets not already represented
  const allRubricKw = rubric.flatMap((r) => r.keywords);
  const bulletExtras = parseBulletExtras(messages, allRubricKw);
  bulletExtras.forEach((b, idx) => {
    const msg = messages.find((m) => m.text.includes(b));
    requirements.push({
      rubricKey: `extra_bullet_${idx}`,
      category: "features",
      title: b.length > 52 ? `${b.slice(0, 49).trim()}…` : b,
      status: /\b(maybe|if easy|later|smart)\b/i.test(b) ? "unclear" : "confirmed",
      detail: b,
      ambiguityReason: /\b(maybe|if easy|later|smart)\b/i.test(b)
        ? "Marked as optional/conditional—confirm whether it belongs in MVP."
        : undefined,
      evidenceQuote: b,
      messageId: msg?.id,
    });
  });

  const contradictions = detectContradictions(messages, fullText);

  // Build Deliverables Checklist linked to requirements
  const deliverables: LLMAnalysisOutput["deliverables"] = rubric
    .filter((r) => r.deliverable)
    .map((r) => {
      const req = requirements.find((q) => q.rubricKey === r.key);
      const state =
        req?.status === "confirmed"
          ? "confirmed"
          : req?.status === "unclear"
          ? "conditional"
          : "assumed";
      return {
        title: r.deliverable!.title,
        description: r.deliverable!.description,
        phase: r.deliverable!.phase,
        state,
        linkedRequirementTitles: [r.title],
      };
    });

  // Always include a QA & Cross-browser verification deliverable
  deliverables.push({
    title: "Responsive QA & Pre-Launch Acceptance Sign-off",
    description: "End-to-end verification across desktop/mobile breakpoints, broken links, and core happy paths.",
    phase: "QA & Launch",
    state: "assumed",
    linkedRequirementTitles: ["Expected Deliverables & Handoff Format"],
  });

  // Clarification Questions for every missing/unclear item, ordered blockers first
  const clarificationQuestions: LLMAnalysisOutput["clarificationQuestions"] = rubric
    .map((r) => {
      const req = requirements.find((q) => q.rubricKey === r.key);
      if (!req || req.status === "confirmed") return null;
      const priority =
        r.blocker || req.status === "missing"
          ? r.blocker
            ? "blocker"
            : "important"
          : "important";
      return {
        priority: r.blocker ? "blocker" : req.status === "missing" ? priority : "nice_to_have",
        category: r.category,
        question: r.question,
        whyItMatters: r.whyItMatters,
        suggestedOptions: r.suggestedOptions,
        targetRequirementTitle: r.title,
      };
    })
    .filter(Boolean) as LLMAnalysisOutput["clarificationQuestions"];

  // Sort blockers -> important -> nice_to_have
  const pOrder = { blocker: 0, important: 1, nice_to_have: 2 };
  clarificationQuestions.sort((a, b) => pOrder[a.priority] - pOrder[b.priority]);

  const confirmedCount = requirements.filter((r) => r.status === "confirmed").length;
  const unclearCount = requirements.filter((r) => r.status === "unclear").length;
  const missingCount = requirements.filter((r) => r.status === "missing").length;

  const projectSummary = `Parsed ${messages.length} client message${messages.length === 1 ? "" : "s"} against the ${projectType.replace(/_/g, " ")} rubric: ${confirmedCount} confirmed, ${unclearCount} unclear, and ${missingCount} missing requirement${missingCount === 1 ? "" : "s"}.${contradictions.length > 0 ? ` Flagged ${contradictions.length} potential scope/timeline risk${contradictions.length === 1 ? "" : "s"}.` : " No major contradictions detected."}`;

  const assumptions = [
    "Standard modern responsive layout (desktop & mobile) unless native/custom breakpoints are requested.",
    "Placeholder content will be used during staging if final client copy and media arrive after content freeze.",
    "Up to 2 consolidated revision rounds included; out-of-scope additions move to Phase 2.",
  ];

  const risks = [
    ...contradictions.map((c) => `${c.title}: ${c.explanation}`),
    ...(missingCount >= 3
      ? ["High gap count increases the likelihood of missed expectations, quote variance, and rework."]
      : []),
  ];

  return {
    projectTitle: preferredTitle?.trim() || buildTitleFromText(fullText, projectType),
    projectSummary,
    detectedType: projectType,
    requirements,
    contradictions,
    deliverables,
    clarificationQuestions,
    assumptions,
    risks,
  };
}
