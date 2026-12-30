import { PROJECT_RUBRICS } from "./rubrics";
import {
  AnalysisEngine,
  ConcreteProjectType,
  LLMAnalysisOutput,
  LLMAnalysisOutputSchema,
  ParsedMessage,
} from "./types";

function buildSystemPrompt(projectType: ConcreteProjectType): string {
  const rubricSummary = PROJECT_RUBRICS[projectType]
    .map(
      (r) =>
        `- key: "${r.key}" | category: "${r.category}" | title: "${r.title}" | blocker: ${Boolean(r.blocker)} | check: ${r.description}`
    )
    .join("\n");

  return `You are BriefLens, an expert technical project scoping analyst.
Your job is to analyze unstructured client messages (chats, emails, notes) and return ONLY valid JSON matching the exact schema below.

Strict grounding rules:
1. Evaluate EVERY rubric item below and set its "rubricKey" exactly to the key provided.
2. Mark "confirmed" ONLY when the client states a concrete, actionable commitment.
3. Mark "unclear" when mentioned vaguely, tentatively ("maybe", "ASAP", "modern", "reasonable"), or missing acceptance criteria. Explain why in "ambiguityReason".
4. Mark "missing" when not addressed in the messages.
5. For every "confirmed" or "unclear" item, "evidenceQuote" MUST be an exact verbatim substring copied from the message text, and "messageId" MUST match the message ID (e.g. "msg_1").
6. Identify real contradictions (e.g., aggressive deadline vs. big scope, tight budget vs. unlimited revisions, launch date vs. pending content).
7. Generate practical, phased deliverables ("Discovery & Setup", "Design & Content", "Build", "QA & Launch") and prioritized clarification questions ("blocker" | "important" | "nice_to_have") for every unclear/missing item.
8. If follow-up reply messages are present (marked isFollowUp: true), treat newer answers as overriding earlier ambiguity.

Domain Rubric (${projectType}):
${rubricSummary}

Required JSON shape:
{
  "projectTitle": "string",
  "projectSummary": "string (2 concise sentences)",
  "detectedType": "marketing_website" | "web_app_saas" | "ecommerce" | "mobile_app" | "api_backend",
  "requirements": [
    {
      "rubricKey": "string",
      "category": "pages" | "features" | "content" | "integrations" | "deadlines" | "deliverables" | "constraints",
      "title": "string",
      "status": "confirmed" | "unclear" | "missing",
      "detail": "string",
      "ambiguityReason": "string (optional)",
      "suggestedOptions": ["string"],
      "evidenceQuote": "exact substring (optional)",
      "messageId": "msg_1 (optional)"
    }
  ],
  "contradictions": [
    {
      "title": "string",
      "explanation": "string",
      "severity": "high" | "medium" | "low",
      "relatedMessageIds": ["msg_1"],
      "evidenceQuotes": ["string"]
    }
  ],
  "deliverables": [
    {
      "title": "string",
      "description": "string",
      "phase": "string",
      "state": "confirmed" | "conditional" | "assumed",
      "linkedRequirementTitles": ["string"]
    }
  ],
  "clarificationQuestions": [
    {
      "priority": "blocker" | "important" | "nice_to_have",
      "category": "pages" | "features" | "content" | "integrations" | "deadlines" | "deliverables" | "constraints",
      "question": "string",
      "whyItMatters": "string",
      "suggestedOptions": ["string"],
      "targetRequirementTitle": "string"
    }
  ],
  "assumptions": ["string"],
  "risks": ["string"]
}`;
}

function formatMessagesForPrompt(messages: ParsedMessage[]): string {
  return messages
    .map(
      (m) =>
        `[${m.id}] sender="${m.sender}" channel="${m.channel}"${m.isFollowUp ? " isFollowUp=true" : ""}\n${m.text}`
    )
    .join("\n\n---\n\n");
}

function extractJsonObject(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  if (first !== -1 && last > first) {
    return trimmed.slice(first, last + 1);
  }
  return trimmed;
}

export async function runGeminiAnalysis(
  messages: ParsedMessage[],
  projectType: ConcreteProjectType
): Promise<LLMAnalysisOutput> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: buildSystemPrompt(projectType) }],
      },
      contents: [
        {
          role: "user",
          parts: [
            {
              text: `Analyze the following client messages:\n\n${formatMessagesForPrompt(
                messages
              )}`,
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.15,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (typeof text !== "string") {
    throw new Error("Gemini returned an empty response");
  }

  const parsed = JSON.parse(extractJsonObject(text));
  return LLMAnalysisOutputSchema.parse(parsed);
}

export async function runOpenAIAnalysis(
  messages: ParsedMessage[],
  projectType: ConcreteProjectType
): Promise<LLMAnalysisOutput> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error("OPENAI_API_KEY not configured");

  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.15,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: buildSystemPrompt(projectType) },
        {
          role: "user",
          content: `Analyze the following client messages:\n\n${formatMessagesForPrompt(
            messages
          )}`,
        },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`OpenAI HTTP ${res.status}: ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string") {
    throw new Error("OpenAI returned an empty response");
  }

  const parsed = JSON.parse(extractJsonObject(text));
  return LLMAnalysisOutputSchema.parse(parsed);
}

export function getAvailableEngines(): {
  gemini: boolean;
  openai: boolean;
  defaultEngine: AnalysisEngine;
} {
  const gemini = Boolean(process.env.GEMINI_API_KEY);
  const openai = Boolean(process.env.OPENAI_API_KEY);
  const defaultEngine: AnalysisEngine = gemini
    ? "gemini"
    : openai
    ? "openai"
    : "local_smart";
  return { gemini, openai, defaultEngine };
}
