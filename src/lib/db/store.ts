import crypto from "crypto";
import fs from "fs";
import path from "path";
import {
  ActivityEventEntity,
  BriefVersionEntity,
  ClientAssetEntity,
  ConflictEntity,
  DeliverableEntity,
  ProjectEntity,
  ProjectForkEntity,
  RequirementEntity,
  ScopeChangeEntity,
  SourceMessageEntity,
  UserEntity,
} from "../domain";
import { hashPassword, sha256 } from "../security";
import { SMALL_BUSINESS_FORK_LIBRARY } from "../forks/library";

export interface SessionRecord {
  id: string;
  tokenHash: string;
  userId: string;
  expiresAt: string;
  createdAt: string;
}

export interface CacheRecord {
  cacheKey: string;
  provider: string;
  responseJson: unknown;
  createdAt: string;
}

export interface DatabaseState {
  users: UserEntity[];
  sessions: SessionRecord[];
  projects: ProjectEntity[];
  messages: SourceMessageEntity[];
  requirements: RequirementEntity[];
  forks: ProjectForkEntity[];
  deliverables: DeliverableEntity[];
  clientAssets: ClientAssetEntity[];
  conflicts: ConflictEntity[];
  briefVersions: BriefVersionEntity[];
  scopeChanges: ScopeChangeEntity[];
  activityEvents: ActivityEventEntity[];
  cache: CacheRecord[];
  seeded: boolean;
}

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "brieflens-db.json");

export function newId(prefix = "id"): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

export function getStorageMode(): "postgres" | "local_json" {
  // When running with a live DATABASE_URL + USE_PRISMA=true, swap in Prisma client.
  // Default seamlessly runs on persisted server-side store so zero-setup demos always work.
  return process.env.USE_PRISMA === "true" && Boolean(process.env.DATABASE_URL)
    ? "postgres"
    : "local_json";
}

function createInitialSeed(): DatabaseState {
  const now = new Date().toISOString();
  const demoUserId = "user_demo_dev";

  const demoUser: UserEntity = {
    id: demoUserId,
    email: "dev@brieflens.local",
    name: "Arjun (Indie Dev)",
    passwordHash: hashPassword("demo1234"),
    currency: "INR",
    hourlyRate: 1200,
    hoursPerDay: 6,
    workDays: [1, 2, 3, 4, 5],
    availableFrom: now,
    createdAt: now,
    updatedAt: now,
  };

  // Seed Project 1: The mandatory Bakery-before-Pongal test scenario!
  const bakeryId = "proj_bakery_pongal";
  const bakeryRaw =
    "Need a website for my bakery, customers should order online, make it modern, need it before Pongal.";
  const bakeryMsgId = "msg_bakery_1";

  const bakeryProject: ProjectEntity = {
    id: bakeryId,
    ownerId: demoUserId,
    title: "Online Bakery Storefront (Pongal Launch)",
    clientName: "Sri Lakshmi Bakes",
    projectType: "small_business_website",
    targetDeadlineText: "before Pongal",
    targetDeadlineDate: "2027-01-13T00:00:00.000Z",
    statedBudget: 35000,
    currency: "INR",
    status: "awaiting_client",
    shareToken: "demo-bakery-pongal-link",
    shareExpiresAt: new Date(Date.now() + 14 * 86400000).toISOString(),
    briefSummary:
      "Analyzed 1 client message (English): 1 confirmed, 3 unclear, and 3 missing items. Interactive decision forks are ready so the client can lock ordering flow, design style, and Pongal launch scope.",
    briefNotes: "Focus on fast mobile ordering so festival cake & sweet box pre-orders go live before Pongal.",
    createdAt: now,
    updatedAt: now,
  };

  const bakeryMessages: SourceMessageEntity[] = [
    {
      id: bakeryMsgId,
      projectId: bakeryId,
      msgIndex: 1,
      sender: "Client",
      channel: "paste",
      rawText: bakeryRaw,
      contentHash: sha256(`paste:${bakeryRaw}`),
      language: "English",
      processed: true,
      createdAt: now,
    },
  ];

  const bakeryRequirements: RequirementEntity[] = [
    {
      id: "req_bk_1",
      projectId: bakeryId,
      category: "features",
      title: "Online Ordering Flow",
      status: "unclear",
      detail:
        "Client wants customers to order online, but has not chosen between WhatsApp Order Cart, Full Online Checkout with payment gateway, or Inquiry Form.",
      sourceQuote: "customers should order online",
      sourceMessageId: bakeryMsgId,
      quoteVerified: true,
      originalLanguage: "English",
      isBlocking: true,
      isManualOverride: false,
      mergedFromIds: [],
      forkKey: "ordering_mode",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "req_bk_2",
      projectId: bakeryId,
      category: "design",
      title: "Visual Design Direction ('Modern')",
      status: "unclear",
      detail:
        "Requested a 'modern' aesthetic — subjective term that needs concrete visual options before layout work begins.",
      sourceQuote: "make it modern",
      sourceMessageId: bakeryMsgId,
      quoteVerified: true,
      originalLanguage: "English",
      isBlocking: false,
      isManualOverride: false,
      mergedFromIds: [],
      forkKey: "visual_design",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "req_bk_3",
      projectId: bakeryId,
      category: "deadline",
      title: "Target Launch Deadline (Before Pongal)",
      status: "confirmed",
      detail:
        "Requested launch before Pongal (2027-01-13 target buffer). Exact working-day fit is computed in code.",
      sourceQuote: "need it before Pongal",
      sourceMessageId: bakeryMsgId,
      quoteVerified: true,
      originalLanguage: "English",
      isBlocking: true,
      isManualOverride: false,
      mergedFromIds: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "req_bk_4",
      projectId: bakeryId,
      category: "pages",
      title: "Website Pages & Sitemap",
      status: "missing",
      detail: "Exact pages (Single-page storefront vs. Home/Menu/About/Gallery/Contact) not specified.",
      quoteVerified: false,
      isBlocking: true,
      isManualOverride: false,
      mergedFromIds: [],
      forkKey: "page_scope",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "req_bk_5",
      projectId: bakeryId,
      category: "content",
      title: "Logo, Product Photos & Menu Prices",
      status: "missing",
      detail: "Unclear whether bakery has logo, cake photos, prices, and Pongal hamper list ready.",
      quoteVerified: false,
      isBlocking: true,
      isManualOverride: false,
      mergedFromIds: [],
      forkKey: "content_ownership",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "req_bk_6",
      projectId: bakeryId,
      category: "budget",
      title: "Project Budget Range",
      status: "missing",
      detail: "No explicit budget cap was given in the original message (placeholder ₹35,000 set by developer for budget-fit preview).",
      quoteVerified: false,
      isBlocking: false,
      isManualOverride: true,
      mergedFromIds: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: "req_bk_7",
      projectId: bakeryId,
      category: "deliverables",
      title: "Hosting, Domain & Handoff",
      status: "missing",
      detail: "Domain ownership, menu editing workflow, and post-launch support not discussed yet.",
      quoteVerified: false,
      isBlocking: false,
      isManualOverride: false,
      mergedFromIds: [],
      forkKey: "hosting_handoff",
      createdAt: now,
      updatedAt: now,
    },
  ];

  const bakeryForks: ProjectForkEntity[] = SMALL_BUSINESS_FORK_LIBRARY.map((lib) => ({
    id: `fork_bk_${lib.forkKey}`,
    projectId: bakeryId,
    forkKey: lib.forkKey,
    category: lib.category,
    title: lib.title,
    question: lib.question,
    plainDescription: lib.plainDescription,
    source: "library",
    isRequired: lib.isRequired,
    isBlocking: lib.isBlocking,
    dependsOnForkKey: lib.dependsOnForkKey,
    dependsOnOptionIds: lib.dependsOnOptionIds || [],
    options: lib.options,
    selectedOptionId: undefined, // Unresolved until client clicks!
    sortOrder: lib.sortOrder,
    createdAt: now,
    updatedAt: now,
  }));

  // Seed Project 2: Mixed-language Tanglish WhatsApp export demo
  const tanglishId = "proj_tanglish_cakes";
  const tanglishMsg = "Vanakkam bro! Namma home bakery ku oru site venum. Cake order panna online payment venum, budget konjam tight ₹20,000. No payment gateway if possible, Diwali kulla ready mudiyuma?";
  const tanglishProject: ProjectEntity = {
    id: tanglishId,
    ownerId: demoUserId,
    title: "Home Bakery (Tanglish WhatsApp Thread)",
    clientName: "Karthik Sweets",
    projectType: "small_business_website",
    targetDeadlineText: "before Diwali",
    targetDeadlineDate: "2027-11-06T00:00:00.000Z",
    statedBudget: 20000,
    currency: "INR",
    status: "draft",
    briefSummary:
      "Mixed-language Tanglish WhatsApp message analyzed with verbatim quotes preserved untouched. Flagged contradiction: requested online payment AND 'no payment gateway'.",
    briefNotes: "",
    createdAt: now,
    updatedAt: now,
  };

  return {
    users: [demoUser],
    sessions: [],
    projects: [bakeryProject, tanglishProject],
    messages: [
      ...bakeryMessages,
      {
        id: "msg_tg_1",
        projectId: tanglishId,
        msgIndex: 1,
        sender: "Karthik",
        channel: "whatsapp",
        timestamp: "25/12/26, 09:30 AM",
        rawText: tanglishMsg,
        contentHash: sha256(`whatsapp:Karthik:${tanglishMsg}`),
        language: "Tanglish (mixed)",
        processed: true,
        createdAt: now,
      },
    ],
    requirements: [
      ...bakeryRequirements,
      {
        id: "req_tg_1",
        projectId: tanglishId,
        category: "features",
        title: "Online Cake Ordering & Payment",
        status: "unclear",
        detail:
          "Wants customers to order cakes online with payment, yet also says 'no payment gateway if possible' — major contradiction to clarify.",
        sourceQuote: "Cake order panna online payment venum",
        sourceMessageId: "msg_tg_1",
        quoteVerified: true,
        originalLanguage: "Tanglish (mixed)",
        isBlocking: true,
        isManualOverride: false,
        mergedFromIds: [],
        forkKey: "ordering_mode",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "req_tg_2",
        projectId: tanglishId,
        category: "budget",
        title: "Stated Budget (₹20,000)",
        status: "confirmed",
        detail: "Client states a tight budget of ₹20,000 — WhatsApp Order Cart fits cleanly inside budget.",
        sourceQuote: "budget konjam tight ₹20,000",
        sourceMessageId: "msg_tg_1",
        quoteVerified: true,
        originalLanguage: "Tanglish (mixed)",
        isBlocking: false,
        isManualOverride: false,
        mergedFromIds: [],
        createdAt: now,
        updatedAt: now,
      },
    ],
    forks: [
      ...bakeryForks,
      ...SMALL_BUSINESS_FORK_LIBRARY.map((lib) => ({
        id: `fork_tg_${lib.forkKey}`,
        projectId: tanglishId,
        forkKey: lib.forkKey,
        category: lib.category,
        title: lib.title,
        question: lib.question,
        plainDescription: lib.plainDescription,
        source: "library" as const,
        isRequired: lib.isRequired,
        isBlocking: lib.isBlocking,
        dependsOnForkKey: lib.dependsOnForkKey,
        dependsOnOptionIds: lib.dependsOnOptionIds || [],
        options: lib.options,
        selectedOptionId:
          lib.forkKey === "ordering_mode"
            ? "online_cart"
            : lib.forkKey === "payment_gateway"
            ? "no_gateway"
            : undefined,
        sortOrder: lib.sortOrder,
        createdAt: now,
        updatedAt: now,
      })),
    ],
    deliverables: [],
    clientAssets: [],
    conflicts: [
      {
        id: "conf_tg_1",
        projectId: tanglishId,
        conflictType: "contradiction",
        severity: "high",
        title: "Online payment requested alongside 'no payment gateway'",
        explanation:
          "The WhatsApp message asks for online payment ('online payment venum') and simultaneously excludes a gateway ('No payment gateway if possible').",
        evidence: [
          {
            label: "Tanglish message conflict",
            quote: "No payment gateway if possible",
            messageId: "msg_tg_1",
          },
        ],
        resolved: false,
        createdAt: now,
      },
    ],
    briefVersions: [],
    scopeChanges: [],
    activityEvents: [
      {
        id: "act_bk_init",
        projectId: bakeryId,
        kind: "project_created",
        actor: demoUser.name,
        message: "Created Online Bakery Storefront from client inquiry and generated interactive decision forks.",
        createdAt: now,
      },
      {
        id: "act_bk_share",
        projectId: bakeryId,
        kind: "share_created",
        actor: demoUser.name,
        message: "Generated expiring client review link for Sri Lakshmi Bakes.",
        createdAt: now,
      },
      {
        id: "act_tg_init",
        projectId: tanglishId,
        kind: "project_created",
        actor: demoUser.name,
        message: "Imported Tanglish WhatsApp message and flagged online payment vs. no-gateway contradiction.",
        createdAt: now,
      },
    ],
    cache: [],
    seeded: true,
  };
}

let memoryState: DatabaseState | null = null;

export function readDB(): DatabaseState {
  if (memoryState) return memoryState;

  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as DatabaseState;
      if (parsed && Array.isArray(parsed.users) && parsed.seeded) {
        if (!Array.isArray(parsed.activityEvents)) parsed.activityEvents = [];
        memoryState = parsed;
        return memoryState;
      }
    }
  } catch {
    // Re-seed below if corrupted
  }

  memoryState = createInitialSeed();
  writeDB(memoryState);
  return memoryState;
}

export function writeDB(state: DatabaseState): void {
  memoryState = state;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), "utf8");
  } catch {
    // Keep in-memory state working even on read-only FS
  }
}

export function mutateDB<T>(fn: (db: DatabaseState) => T): T {
  const db = readDB();
  const result = fn(db);
  writeDB(db);
  return result;
}
