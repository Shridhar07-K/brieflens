import { z } from "zod";

export const ProjectTypeSchema = z.enum([
  "auto",
  "marketing_website",
  "web_app_saas",
  "ecommerce",
  "mobile_app",
  "api_backend",
]);

export type ProjectType = z.infer<typeof ProjectTypeSchema>;
export type ConcreteProjectType = Exclude<ProjectType, "auto">;

export const RequirementCategorySchema = z.enum([
  "pages",
  "features",
  "content",
  "integrations",
  "deadlines",
  "deliverables",
  "constraints",
]);

export type RequirementCategory = z.infer<typeof RequirementCategorySchema>;

export const RequirementStatusSchema = z.enum([
  "confirmed",
  "unclear",
  "missing",
]);

export type RequirementStatus = z.infer<typeof RequirementStatusSchema>;

export const PrioritySchema = z.enum(["blocker", "important", "nice_to_have"]);
export type Priority = z.infer<typeof PrioritySchema>;

export const DeliverableStateSchema = z.enum([
  "confirmed",
  "conditional",
  "assumed",
]);
export type DeliverableState = z.infer<typeof DeliverableStateSchema>;

export const AnalysisEngineSchema = z.enum([
  "gemini",
  "openai",
  "local_smart",
]);
export type AnalysisEngine = z.infer<typeof AnalysisEngineSchema>;

export const ParsedMessageSchema = z.object({
  id: z.string(),
  index: z.number(),
  sender: z.string(),
  timestamp: z.string().optional(),
  channel: z.enum(["email", "chat", "note"]),
  text: z.string(),
  isFollowUp: z.boolean().optional(),
});
export type ParsedMessage = z.infer<typeof ParsedMessageSchema>;

export const RequirementItemSchema = z.object({
  id: z.string(),
  rubricKey: z.string().optional(),
  category: RequirementCategorySchema,
  title: z.string(),
  status: RequirementStatusSchema,
  detail: z.string(),
  ambiguityReason: z.string().optional(),
  suggestedOptions: z.array(z.string()).optional(),
  evidenceQuote: z.string().optional(),
  messageId: z.string().optional(),
  quoteVerified: z.boolean().optional(),
  isManualOverride: z.boolean().optional(),
  resolvedInVersion: z.number().optional(),
});
export type RequirementItem = z.infer<typeof RequirementItemSchema>;

export const ContradictionSchema = z.object({
  id: z.string(),
  title: z.string(),
  explanation: z.string(),
  severity: z.enum(["high", "medium", "low"]),
  relatedMessageIds: z.array(z.string()),
  evidenceQuotes: z.array(z.string()).optional(),
});
export type Contradiction = z.infer<typeof ContradictionSchema>;

export const DeliverableSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  phase: z.string(),
  state: DeliverableStateSchema,
  linkedRequirementIds: z.array(z.string()),
  checked: z.boolean(),
});
export type Deliverable = z.infer<typeof DeliverableSchema>;

export const ClarificationQuestionSchema = z.object({
  id: z.string(),
  priority: PrioritySchema,
  category: RequirementCategorySchema,
  question: z.string(),
  whyItMatters: z.string(),
  suggestedOptions: z.array(z.string()).optional(),
  targetRequirementId: z.string().optional(),
  answered: z.boolean(),
});
export type ClarificationQuestion = z.infer<typeof ClarificationQuestionSchema>;

export const CategoryScoreSchema = z.object({
  category: RequirementCategorySchema,
  label: z.string(),
  weight: z.number(),
  confirmed: z.number(),
  unclear: z.number(),
  missing: z.number(),
  total: z.number(),
  score: z.number(),
});
export type CategoryScore = z.infer<typeof CategoryScoreSchema>;

export const VersionDiffEntrySchema = z.object({
  requirementId: z.string(),
  title: z.string(),
  category: RequirementCategorySchema,
  changeType: z.enum(["promoted", "downgraded", "added", "updated"]),
  previousStatus: RequirementStatusSchema.optional(),
  newStatus: RequirementStatusSchema,
  note: z.string().optional(),
});
export type VersionDiffEntry = z.infer<typeof VersionDiffEntrySchema>;

export const VersionDiffSchema = z.object({
  fromVersion: z.number(),
  toVersion: z.number(),
  scoreDelta: z.number(),
  resolvedCount: z.number(),
  newlyAddedCount: z.number(),
  remainingBlockers: z.number(),
  summary: z.string(),
  entries: z.array(VersionDiffEntrySchema),
});
export type VersionDiff = z.infer<typeof VersionDiffSchema>;

export const BriefVersionSchema = z.object({
  id: z.string(),
  versionNumber: z.number(),
  label: z.string(),
  createdAt: z.string(),
  sourceText: z.string(),
  replyText: z.string().optional(),
  messages: z.array(ParsedMessageSchema),
  projectTitle: z.string(),
  projectSummary: z.string(),
  detectedType: z.enum([
    "marketing_website",
    "web_app_saas",
    "ecommerce",
    "mobile_app",
    "api_backend",
  ]),
  engine: AnalysisEngineSchema,
  engineNote: z.string().optional(),
  readinessScore: z.number(),
  readinessLabel: z.string(),
  categoryScores: z.array(CategoryScoreSchema),
  requirements: z.array(RequirementItemSchema),
  contradictions: z.array(ContradictionSchema),
  deliverables: z.array(DeliverableSchema),
  clarificationQuestions: z.array(ClarificationQuestionSchema),
  assumptions: z.array(z.string()),
  risks: z.array(z.string()),
  diffFromPrevious: VersionDiffSchema.optional(),
});
export type BriefVersion = z.infer<typeof BriefVersionSchema>;

export const ProjectRecordSchema = z.object({
  id: z.string(),
  title: z.string(),
  projectType: ProjectTypeSchema,
  createdAt: z.string(),
  updatedAt: z.string(),
  sampleScenarioId: z.string().optional(),
  versions: z.array(BriefVersionSchema),
});
export type ProjectRecord = z.infer<typeof ProjectRecordSchema>;

export const AnalyzeRequestSchema = z.object({
  rawText: z.string().min(10, "Please paste at least a short client message."),
  projectType: ProjectTypeSchema.default("auto"),
  projectTitle: z.string().optional(),
  preferredEngine: z.enum(["auto", "gemini", "openai", "local_smart"]).default("auto"),
  sampleScenarioId: z.string().optional(),
  previousVersion: BriefVersionSchema.optional(),
  replyText: z.string().optional(),
});
export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

// Schema expected from LLM responses (before server-side verification & scoring)
export const LLMAnalysisOutputSchema = z.object({
  projectTitle: z.string(),
  projectSummary: z.string(),
  detectedType: z.enum([
    "marketing_website",
    "web_app_saas",
    "ecommerce",
    "mobile_app",
    "api_backend",
  ]),
  requirements: z.array(
    z.object({
      rubricKey: z.string().optional(),
      category: RequirementCategorySchema,
      title: z.string(),
      status: RequirementStatusSchema,
      detail: z.string(),
      ambiguityReason: z.string().optional(),
      suggestedOptions: z.array(z.string()).optional(),
      evidenceQuote: z.string().optional(),
      messageId: z.string().optional(),
    })
  ),
  contradictions: z.array(
    z.object({
      title: z.string(),
      explanation: z.string(),
      severity: z.enum(["high", "medium", "low"]),
      relatedMessageIds: z.array(z.string()),
      evidenceQuotes: z.array(z.string()).optional(),
    })
  ),
  deliverables: z.array(
    z.object({
      title: z.string(),
      description: z.string(),
      phase: z.string(),
      state: DeliverableStateSchema,
      linkedRequirementTitles: z.array(z.string()).optional(),
    })
  ),
  clarificationQuestions: z.array(
    z.object({
      priority: PrioritySchema,
      category: RequirementCategorySchema,
      question: z.string(),
      whyItMatters: z.string(),
      suggestedOptions: z.array(z.string()).optional(),
      targetRequirementTitle: z.string().optional(),
    })
  ),
  assumptions: z.array(z.string()),
  risks: z.array(z.string()),
});
export type LLMAnalysisOutput = z.infer<typeof LLMAnalysisOutputSchema>;
