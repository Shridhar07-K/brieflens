import { z } from "zod";

export const RequirementCategorySchema = z.enum([
  "pages",
  "features",
  "content",
  "design",
  "deadline",
  "budget",
  "deliverables",
]);
export type RequirementCategory = z.infer<typeof RequirementCategorySchema>;

export const CATEGORY_LABELS: Record<RequirementCategory, string> = {
  pages: "Pages",
  features: "Features",
  content: "Content",
  design: "Design",
  deadline: "Deadline",
  budget: "Budget",
  deliverables: "Deliverables",
};

export const ALL_CATEGORIES: RequirementCategory[] = [
  "pages",
  "features",
  "content",
  "design",
  "deadline",
  "budget",
  "deliverables",
];

export const RequirementStatusSchema = z.enum(["confirmed", "unclear", "missing"]);
export type RequirementStatus = z.infer<typeof RequirementStatusSchema>;

export const ForkOptionSchema = z.object({
  id: z.string(),
  label: z.string(),
  plainDescription: z.string(),
  hours: z.number().min(0),
  phase: z.union([z.literal(1), z.literal(2)]).default(1),
  mockupType: z.string().default("card"),
  mockupHtml: z.string().optional(), // safe declarative snippet / preview metadata
  mockupSpec: z
    .object({
      title: z.string(),
      subtitle: z.string().optional(),
      accent: z.string().default("indigo"),
      items: z.array(z.string()).default([]),
      ctaLabel: z.string().optional(),
      badge: z.string().optional(),
    })
    .optional(),
  isUnsure: z.boolean().optional(),
  isCustom: z.boolean().optional(),
  tags: z.array(z.string()).default([]),
});
export type ForkOption = z.infer<typeof ForkOptionSchema>;

export type MilestonePreset = "50_50" | "40_30_30" | "30_40_30" | "100_upfront";

export interface PaymentMilestone {
  id: string;
  label: string;
  percentage: number;
  amount: number;
  dueWhen: string;
  dueDate?: string;
}

export interface ActivityEventEntity {
  id: string;
  projectId: string;
  kind:
    | "project_created"
    | "messages_analyzed"
    | "share_created"
    | "share_revoked"
    | "client_choice"
    | "developer_choice"
    | "snapshot_created"
    | "approved"
    | "scope_checked"
    | "scope_decided"
    | "followup_sent"
    | "project_duplicated";
  actor: string;
  message: string;
  createdAt: string;
}

export interface UserEntity {
  id: string;
  email: string;
  name: string;
  passwordHash: string;
  currency: string;
  hourlyRate: number;
  hoursPerDay: number;
  workDays: number[]; // 0=Sun..6=Sat
  availableFrom: string; // ISO date
  defaultTaxPct?: number;
  defaultContingencyPct?: number;
  defaultMilestonePreset?: MilestonePreset;
  whatsappNumber?: string;
  createdAt: string;
  updatedAt: string;
}

export type PublicUser = Omit<UserEntity, "passwordHash">;

export interface SourceMessageEntity {
  id: string;
  projectId: string;
  msgIndex: number;
  sender: string;
  channel: "whatsapp" | "email" | "paste";
  timestamp?: string;
  rawText: string;
  contentHash: string;
  language?: string;
  processed: boolean;
  createdAt: string;
}

export interface RequirementEntity {
  id: string;
  projectId: string;
  category: RequirementCategory;
  title: string;
  status: RequirementStatus;
  detail: string;
  sourceQuote?: string;
  sourceMessageId?: string;
  quoteVerified: boolean;
  originalLanguage?: string;
  isBlocking: boolean;
  isManualOverride: boolean;
  mergedFromIds: string[];
  forkKey?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectForkEntity {
  id: string;
  projectId: string;
  forkKey: string;
  requirementId?: string;
  category: RequirementCategory;
  title: string;
  question: string;
  plainDescription: string;
  source: "library" | "generated";
  isRequired: boolean;
  isBlocking: boolean;
  dependsOnForkKey?: string;
  dependsOnOptionIds: string[];
  options: ForkOption[];
  selectedOptionId?: string; // undefined => Unresolved!
  customAnswerText?: string;
  answeredAt?: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface DeliverableEntity {
  id: string;
  projectId: string;
  phase: 1 | 2;
  title: string;
  description: string;
  doneWhen: string;
  responsible: "developer" | "client" | "shared";
  sourceForkKey?: string;
  estimatedHours: number;
  checked: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface ClientAssetEntity {
  id: string;
  projectId: string;
  title: string;
  description: string;
  assetType: "content" | "brand" | "access" | "legal";
  dueDate?: string;
  requiredBefore?: string;
  received: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ConflictEntity {
  id: string;
  projectId: string;
  conflictType: "contradiction" | "deadline_risk" | "budget_risk" | "choice_mismatch";
  severity: "high" | "medium" | "low";
  title: string;
  explanation: string;
  evidence: { label: string; quote?: string; messageId?: string }[];
  resolved: boolean;
  createdAt: string;
}

export interface BriefVersionEntity {
  id: string;
  projectId: string;
  versionNumber: number;
  label: string;
  locked: boolean;
  isManualSnapshot?: boolean;
  approvedBy?: string;
  approvedEmail?: string;
  approvedAt?: string;
  clientNote?: string;
  fingerprint: string;
  totalCost: number;
  totalHours: number;
  currency: string;
  deliveryDate?: string;
  snapshot: Record<string, unknown>;
  createdAt: string;
}

export interface ScopeChangeEntity {
  id: string;
  projectId: string;
  rawMessage: string;
  classification: "included" | "changed" | "new";
  title: string;
  rationale: string;
  costImpact: number;
  hoursImpact: number;
  daysImpact: number;
  status: "pending" | "approved" | "declined";
  decidedBy?: string;
  decidedAt?: string;
  createdAt: string;
}

export interface ProjectEntity {
  id: string;
  ownerId: string;
  title: string;
  clientName?: string;
  projectType: string;
  targetDeadlineText?: string;
  targetDeadlineDate?: string;
  statedBudget?: number;
  currency: string;
  status: "draft" | "awaiting_client" | "approved" | "in_progress";
  shareToken?: string;
  shareExpiresAt?: string;
  briefSummary: string;
  briefNotes: string;
  taxPct?: number;
  contingencyPct?: number;
  discountPct?: number;
  milestonePreset?: MilestonePreset;
  createdAt: string;
  updatedAt: string;
}

export interface PricingBreakdown {
  currency: string;
  hourlyRate: number;
  hoursPerDay: number;
  availableFrom: string;
  baseHours: number;
  selectedHours: number;
  totalHours: number;
  phase1Hours: number;
  phase2Hours: number;
  baseCost: number;
  selectedCost: number;
  totalCost: number; // subtotal (base + selected)
  contingencyPct: number;
  contingencyAmount: number;
  discountPct: number;
  discountAmount: number;
  taxPct: number;
  taxAmount: number;
  grandTotalCost: number; // final quote incl. contingency, discount & tax
  phase1Cost: number;
  phase2Cost: number;
  estimatedWorkingDays: number;
  estimatedDeliveryDate: string;
  phase1DeliveryDate: string;
  targetDeadlineDate?: string;
  targetDeadlineText?: string;
  daysRemainingToTarget?: number;
  exceedsDeadline: boolean;
  exceedsBudget: boolean;
  budgetDelta?: number;
  lineItems: {
    forkKey: string;
    title: string;
    optionLabel: string;
    hours: number;
    cost: number;
    phase: 1 | 2;
    status: "resolved" | "unresolved" | "unsure" | "custom";
  }[];
  phaseSplitSuggestion?: {
    needed: boolean;
    reason: string;
    phase1Items: string[];
    phase2Items: string[];
    phase1Cost: number;
    phase1Days: number;
    phase1DeliveryDate: string;
    savedCost: number;
    savedDays: number;
  };
}

export interface ReadinessSummary {
  score: number;
  label: string;
  blockers: {
    id: string;
    kind: "unresolved_fork" | "unsure_fork" | "conflict" | "missing_asset" | "unverified_quote";
    title: string;
    detail: string;
  }[];
  counts: {
    confirmed: number;
    unclear: number;
    missing: number;
    resolvedForks: number;
    unresolvedForks: number;
    totalVisibleForks: number;
    openConflicts: number;
    pendingAssets: number;
  };
}

export interface HydratedProject extends ProjectEntity {
  messages: SourceMessageEntity[];
  requirements: RequirementEntity[];
  forks: ProjectForkEntity[];
  visibleForks: ProjectForkEntity[];
  deliverables: DeliverableEntity[];
  clientAssets: ClientAssetEntity[];
  conflicts: ConflictEntity[];
  briefVersions: BriefVersionEntity[];
  scopeChanges: ScopeChangeEntity[];
  activityEvents: ActivityEventEntity[];
  milestones: PaymentMilestone[];
  pricing: PricingBreakdown;
  readiness: ReadinessSummary;
  storageMode: "postgres" | "local_json";
  llmMode: "gemini" | "mock";
  developerWhatsapp?: string;
}

// Strict Zod schema for LLM extraction responses
export const LLMExtractionSchema = z.object({
  projectTitle: z.string().min(2).max(120),
  briefSummary: z.string().min(10).max(600),
  targetDeadlineText: z.string().optional().nullable(),
  statedBudget: z.number().int().positive().optional().nullable(),
  requirements: z.array(
    z.object({
      category: RequirementCategorySchema,
      title: z.string().min(2).max(120),
      status: RequirementStatusSchema,
      detail: z.string().min(2).max(500),
      sourceQuote: z.string().optional().nullable(),
      sourceMessageIndex: z.number().int().positive().optional().nullable(),
      originalLanguage: z.string().optional().nullable(),
      isBlocking: z.boolean().optional().default(false),
      suggestedForkKey: z.string().optional().nullable(),
    })
  ),
  conflicts: z
    .array(
      z.object({
        conflictType: z.enum(["contradiction", "deadline_risk", "budget_risk", "choice_mismatch"]),
        severity: z.enum(["high", "medium", "low"]),
        title: z.string(),
        explanation: z.string(),
        quote: z.string().optional().nullable(),
      })
    )
    .default([]),
});
export type LLMExtraction = z.infer<typeof LLMExtractionSchema>;

export const LLMGeneratedForkSchema = z.object({
  title: z.string().min(2).max(80),
  question: z.string().min(5).max(240),
  plainDescription: z.string().min(5).max(320),
  options: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(2).max(60),
        plainDescription: z.string().min(5).max(220),
        complexity: z.enum(["low", "medium", "high"]).default("medium"),
        phase: z.union([z.literal(1), z.literal(2)]).default(1),
        items: z.array(z.string()).default([]),
      })
    )
    .min(2)
    .max(3),
});
export type LLMGeneratedFork = z.infer<typeof LLMGeneratedForkSchema>;

export const LLMScopeCheckSchema = z.object({
  classification: z.enum(["included", "changed", "new"]),
  title: z.string().min(2).max(100),
  rationale: z.string().min(5).max(400),
  complexity: z.enum(["none", "small", "medium", "large"]).default("small"),
});
export type LLMScopeCheck = z.infer<typeof LLMScopeCheckSchema>;
