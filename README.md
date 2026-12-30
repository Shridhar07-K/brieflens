# BriefLens — Client Request Analyzer, Visual Forks & Approval Platform

Turn messy client chats, WhatsApp exports, and `.eml` emails into **verified requirements**, **interactive visual decision forks with live code-calculated pricing**, **testable deliverables checklists**, **conflict & budget-fit detection**, **Scope Guard change requests**, and **locked client approvals**.

## Quick Start (Zero Setup — Runs Immediately Without PostgreSQL or API Keys)

```bash
npm install
npm run dev
```

Open `http://localhost:3000` and click **Try Demo Account** (`dev@brieflens.local` / `demo1234`).

Includes two seeded demo projects:
1. **Online Bakery Storefront (Pongal Launch)** — tested with `"Need a website for my bakery, customers should order online, make it modern, need it before Pongal."`
2. **Home Bakery (Tanglish WhatsApp Thread)** — mixed-language Tanglish quote verification + contradiction detection (`online payment` vs. `"no payment gateway"`).

## Enabling PostgreSQL (Prisma) & Gemini API

1. Start PostgreSQL:
   ```bash
   docker compose up -d
   ```
2. Copy `.env.example` to `.env` and configure `DATABASE_URL` and `GEMINI_API_KEY`:
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```
   *(If `GEMINI_API_KEY` is omitted, BriefLens uses its deterministic **Mock LLM Provider** behind the same `LLMProvider` interface.)*

## Architecture Highlights

- **Prisma Schema**: `prisma/schema.prisma` (PostgreSQL models for `User`, `Session`, `Project`, `SourceMessage`, `Requirement`, `ForkLibraryItem`, `ProjectFork`, `Deliverable`, `ClientAsset`, `Conflict`, `BriefVersion`, `ScopeChangeRequest`, `AnalysisCache`).
- **One LLM Provider Interface**: `src/lib/llm/provider.ts` (`GeminiProvider` with 1 retry + strict Zod validation + `MockProvider`).
- **Security & Trust**:
  - PII masking (`[EMAIL_1]`, `[PHONE_1]`, `[SECRET_1]`) before every outbound LLM call (`src/lib/security.ts`).
  - Untrusted client messages wrapped in `<untrusted_client_data>` delimiters.
  - Verbatim quote verification strictly rejects any quote not found in source text.
  - Per-user server-side `httpOnly` sessions (`scrypt` + SHA-256 session tokens) enforcing strict project ownership.
  - Incremental SHA-256 message caching so only brand-new messages are processed.
- **Deterministic Pricing & Dates**: `src/lib/pricing.ts` calculates all costs, working days, Pongal/festival dates, and Phase-1/Phase-2 splits strictly in code from the developer's rates & availability.
- **Mobile-First Client Link**: `/c/[token]` — no login, expiring token, live price & delivery date, dynamic dependency reveals (`Online Cart → Payment Gateway → Refund Policy`), HTML mockup cards, `"Not sure"` / `"Something else"`, and immutable locked approval snapshots with SHA-256 fingerprints.
