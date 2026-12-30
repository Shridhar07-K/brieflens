import { runGeminiAnalysis, runOpenAIAnalysis } from "./llm-adapter";
import { runLocalSmartAnalysis } from "./local-engine";
import { detectProjectType } from "./rubrics";
import { segmentThread } from "./segmenter";
import {
  AnalyzeRequest,
  AnalysisEngine,
  BriefVersion,
  ClarificationQuestion,
  ConcreteProjectType,
  Deliverable,
  LLMAnalysisOutput,
  RequirementItem,
} from "./types";
import { computeReadiness, computeVersionDiff, verifyEvidenceQuote } from "./verifier";

function makeId(prefix: string, idx: number): string {
  return `${prefix}_${idx + 1}`;
}

export async function executeBriefAnalysis(
  request: AnalyzeRequest
): Promise<BriefVersion> {
  const prev = request.previousVersion;
  const versionNumber = prev ? prev.versionNumber + 1 : 1;

  // Segment initial messages + optional follow-up reply messages
  const baseMessages = prev
    ? prev.messages
    : segmentThread(request.rawText, false, 1);

  const followUpMessages = request.replyText?.trim()
    ? segmentThread(request.replyText, true, baseMessages.length + 1)
    : [];

  const allMessages = [...baseMessages, ...followUpMessages];
  const combinedSourceText = request.replyText?.trim()
    ? `${prev ? prev.sourceText : request.rawText}\n\n--- Client Follow-up (v${versionNumber}) ---\n${request.replyText.trim()}`
    : request.rawText;

  const detectedType: ConcreteProjectType =
    request.projectType !== "auto"
      ? request.projectType
      : prev?.detectedType || detectProjectType(combinedSourceText);

  let rawOutput: LLMAnalysisOutput | undefined;
  let usedEngine: AnalysisEngine = "local_smart";
  let engineNote: string | undefined;

  const tryGemini =
    (request.preferredEngine === "auto" || request.preferredEngine === "gemini") &&
    Boolean(process.env.GEMINI_API_KEY);
  const tryOpenAI =
    (request.preferredEngine === "auto" || request.preferredEngine === "openai") &&
    Boolean(process.env.OPENAI_API_KEY);

  if (tryGemini) {
    try {
      rawOutput = await runGeminiAnalysis(allMessages, detectedType);
      usedEngine = "gemini";
      engineNote = "Analyzed via Gemini structured output + quote verifier.";
    } catch (err) {
      engineNote = `Gemini unavailable (${err instanceof Error ? err.message : "error"}); used Smart Local Engine.`;
    }
  }

  if (!rawOutput && tryOpenAI) {
    try {
      rawOutput = await runOpenAIAnalysis(allMessages, detectedType);
      usedEngine = "openai";
      engineNote = "Analyzed via OpenAI structured output + quote verifier.";
    } catch (err) {
      engineNote = `OpenAI unavailable (${err instanceof Error ? err.message : "error"}); used Smart Local Engine.`;
    }
  }

  if (!rawOutput) {
    rawOutput = runLocalSmartAnalysis(
      allMessages,
      detectedType,
      request.projectTitle || prev?.projectTitle
    );
    usedEngine = "local_smart";
    if (!engineNote) {
      engineNote =
        request.preferredEngine === "local_smart"
          ? "Smart Local Engine (rubric + verbatim evidence verifier)."
          : "No API key detected — using Smart Local Engine (add GEMINI_API_KEY or OPENAI_API_KEY in .env.local for LLM mode).";
    }
  }

  // Stage 4: Verify every quote verbatim against source messages
  const requirements: RequirementItem[] = rawOutput.requirements.map((item, idx) => {
    const verification = verifyEvidenceQuote(
      item.evidenceQuote,
      allMessages,
      item.messageId
    );
    return {
      id: makeId("req", idx),
      rubricKey: item.rubricKey,
      category: item.category,
      title: item.title,
      status: item.status,
      detail: item.detail,
      ambiguityReason: item.ambiguityReason,
      suggestedOptions: item.suggestedOptions,
      evidenceQuote: verification.cleanQuote ?? item.evidenceQuote,
      messageId: verification.matchedMessageId ?? item.messageId,
      quoteVerified: item.evidenceQuote ? verification.verified : undefined,
      resolvedInVersion: prev ? versionNumber : undefined,
    };
  });

  // Preserve manual overrides from previous version when unchanged
  if (prev) {
    const manualOverrides = prev.requirements.filter((r) => r.isManualOverride);
    for (const ov of manualOverrides) {
      const idx = requirements.findIndex(
        (r) =>
          (ov.rubricKey && r.rubricKey === ov.rubricKey) ||
          r.title.toLowerCase() === ov.title.toLowerCase()
      );
      if (idx >= 0 && !followUpMessages.some((m) => m.text.toLowerCase().includes(ov.title.toLowerCase().split(" ")[0]))) {
        requirements[idx] = { ...ov };
      }
    }
  }

  // Map requirement titles to IDs for cross-linking
  const reqIdByTitle = new Map<string, string>();
  requirements.forEach((r) => reqIdByTitle.set(r.title.toLowerCase(), r.id));

  const deliverables: Deliverable[] = rawOutput.deliverables.map((d, idx) => ({
    id: makeId("del", idx),
    title: d.title,
    description: d.description,
    phase: d.phase,
    state: d.state,
    linkedRequirementIds: (d.linkedRequirementTitles || [])
      .map((t) => reqIdByTitle.get(t.toLowerCase()))
      .filter(Boolean) as string[],
    checked: prev?.deliverables.find((pd) => pd.title === d.title)?.checked ?? false,
  }));

  const clarificationQuestions: ClarificationQuestion[] =
    rawOutput.clarificationQuestions.map((q, idx) => ({
      id: makeId("q", idx),
      priority: q.priority,
      category: q.category,
      question: q.question,
      whyItMatters: q.whyItMatters,
      suggestedOptions: q.suggestedOptions,
      targetRequirementId: q.targetRequirementTitle
        ? reqIdByTitle.get(q.targetRequirementTitle.toLowerCase())
        : undefined,
      answered: false,
    }));

  const contradictions = rawOutput.contradictions.map((c, idx) => ({
    id: makeId("con", idx),
    ...c,
  }));

  const { readinessScore, readinessLabel, categoryScores } =
    computeReadiness(requirements);

  const remainingBlockers = clarificationQuestions.filter(
    (q) => q.priority === "blocker" && !q.answered
  ).length;

  const diffFromPrevious = prev
    ? computeVersionDiff(
        prev,
        requirements,
        readinessScore,
        remainingBlockers,
        versionNumber
      )
    : undefined;

  return {
    id: `ver_${Date.now()}_${versionNumber}`,
    versionNumber,
    label: versionNumber === 1 ? "Initial Request" : `After Client Reply #${versionNumber - 1}`,
    createdAt: new Date().toISOString(),
    sourceText: combinedSourceText,
    replyText: request.replyText?.trim() || undefined,
    messages: allMessages,
    projectTitle: request.projectTitle?.trim() || rawOutput.projectTitle,
    projectSummary: rawOutput.projectSummary,
    detectedType,
    engine: usedEngine,
    engineNote,
    readinessScore,
    readinessLabel,
    categoryScores,
    requirements,
    contradictions,
    deliverables,
    clarificationQuestions,
    assumptions: rawOutput.assumptions,
    risks: rawOutput.risks,
    diffFromPrevious,
  };
}
