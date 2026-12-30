import { ConcreteProjectType, RequirementCategory } from "./types";

export interface CategoryMeta {
  key: RequirementCategory;
  label: string;
  shortLabel: string;
  weight: number;
  description: string;
}

export const CATEGORY_META: CategoryMeta[] = [
  {
    key: "features",
    label: "Features & Flows",
    shortLabel: "Features",
    weight: 0.25,
    description: "Core user actions, workflows, roles, and functional behavior.",
  },
  {
    key: "pages",
    label: "Pages & Screens",
    shortLabel: "Pages",
    weight: 0.15,
    description: "Exact sitemap, views, modals, or mobile screens in scope.",
  },
  {
    key: "deliverables",
    label: "Deliverables & Handoff",
    shortLabel: "Deliverables",
    weight: 0.15,
    description: "Concrete outputs, source code, staging link, QA, and post-launch support.",
  },
  {
    key: "deadlines",
    label: "Deadlines & Milestones",
    shortLabel: "Timeline",
    weight: 0.15,
    description: "Target launch date, review checkpoints, and approval turnaround.",
  },
  {
    key: "content",
    label: "Content & Assets",
    shortLabel: "Content",
    weight: 0.15,
    description: "Copywriting, branding, logo, photos, product data, and legal pages.",
  },
  {
    key: "integrations",
    label: "Tech & Integrations",
    shortLabel: "Integrations",
    weight: 0.1,
    description: "Payments, auth, CMS, analytics, APIs, hosting, and domain setup.",
  },
  {
    key: "constraints",
    label: "Budget & Approvals",
    shortLabel: "Constraints",
    weight: 0.05,
    description: "Budget range, browser/device targets, compliance, and decision maker.",
  },
];

export const CATEGORY_LABEL_MAP: Record<RequirementCategory, string> =
  CATEGORY_META.reduce(
    (acc, item) => {
      acc[item.key] = item.label;
      return acc;
    },
    {} as Record<RequirementCategory, string>
  );

export const PROJECT_TYPE_LABELS: Record<ConcreteProjectType, string> = {
  marketing_website: "Marketing Website",
  web_app_saas: "Web App / SaaS",
  ecommerce: "E-commerce Store",
  mobile_app: "Mobile App",
  api_backend: "API / Backend Service",
};

export interface RubricItem {
  key: string;
  category: RequirementCategory;
  title: string;
  description: string;
  question: string;
  whyItMatters: string;
  suggestedOptions: string[];
  keywords: string[];
  vagueHints?: string[];
  blocker?: boolean;
  deliverable?: {
    title: string;
    phase: string;
    description: string;
  };
}

const SHARED_CORE: RubricItem[] = [
  {
    key: "launch_deadline",
    category: "deadlines",
    title: "Target Launch Date & Milestones",
    description: "Specific launch deadline and intermediate review dates.",
    question: "What is your exact target launch date, and are there key review milestones along the way?",
    whyItMatters: "Schedules developer capacity, sprint pacing, and realistic MVP cuts.",
    suggestedOptions: ["Flexible (6–8 weeks)", "Fixed event date", "MVP in 3–4 weeks"],
    keywords: ["deadline", "launch", "by ", "week", "month", "date", "timeline", "milestone", "jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec", "friday", "monday"],
    vagueHints: ["asap", "soon", "quickly", "urgent", "fast", "rush", "eventually", "no rush", "yesterday"],
    blocker: true,
    deliverable: {
      title: "Project Schedule & Milestone Sign-off",
      phase: "Discovery & Setup",
      description: "Confirmed timeline covering design, build, QA, and launch checkpoints.",
    },
  },
  {
    key: "handoff_deliverables",
    category: "deliverables",
    title: "Expected Deliverables & Handoff Format",
    description: "What constitutes done: repo access, deployment, docs, Figma, QA, or training.",
    question: "Which deliverables should be included at handoff (deployed site, Git repo, Figma files, documentation, or walkthrough video)?",
    whyItMatters: "Prevents end-of-project disputes about what counts as complete.",
    suggestedOptions: ["Deployed live + Git repo", "Deployed + repo + Loom walkthrough", "Full Figma + code + 30-day support"],
    keywords: ["deliverable", "handoff", "repository", "git", "github", "source code", "figma", "documentation", "docs", "training", "walkthrough", "staging", "deploy", "deployment", "qa", "testing", "support"],
    vagueHints: ["everything ready", "turnkey", "complete package", "ready to go"],
    blocker: true,
    deliverable: {
      title: "Production Deployment & Code Handoff",
      phase: "QA & Launch",
      description: "Live deployment, repository transfer, environment docs, and final QA checklist.",
    },
  },
  {
    key: "brand_copy_assets",
    category: "content",
    title: "Branding, Copywriting & Visual Assets",
    description: "Who provides logo, brand colors, photos, videos, and final written copy.",
    question: "Will you provide final copy, logo, brand guidelines, and images, or should we include copywriting/stock assets in scope?",
    whyItMatters: "Missing client content is the #1 cause of launch delays and extra revision rounds.",
    suggestedOptions: ["Client provides all copy & assets", "Client provides logo; dev uses placeholders/stock", "Include copywriting & brand polish"],
    keywords: ["logo", "brand", "color", "palette", "font", "copy", "text", "content", "photo", "image", "video", "asset", "figma", "guideline", "wireframe", "mockup"],
    vagueHints: ["modern", "clean", "sleek", "nice photos", "placeholder", "we'll send later", "tbd", "similar to"],
    deliverable: {
      title: "Content & Brand Asset Integration",
      phase: "Design & Content",
      description: "All approved copy, typography, colors, and media integrated and optimized.",
    },
  },
  {
    key: "hosting_domain",
    category: "integrations",
    title: "Hosting, Domain & Infrastructure Ownership",
    description: "Where the project will be hosted and who owns cloud/domain accounts.",
    question: "Do you already have a domain and hosting account (e.g. Vercel, AWS, Shopify, DigitalOcean), or should we help set them up?",
    whyItMatters: "Clarifies DNS cutover, billing ownership, and deployment permissions.",
    suggestedOptions: ["Existing Vercel/Netlify + domain", "Client needs account setup", "Deploy on client AWS/VPS"],
    keywords: ["hosting", "domain", "vercel", "netlify", "aws", "cloud", "server", "dns", "ssl", "heroku", "render", "railway", "shopify", "wordpress", "webflow", "vps", "digitalocean"],
    deliverable: {
      title: "Hosting, Domain & SSL Configuration",
      phase: "QA & Launch",
      description: "Connected custom domain, HTTPS, and production environment variables.",
    },
  },
  {
    key: "budget_approvals",
    category: "constraints",
    title: "Budget Range & Primary Decision Maker",
    description: "Target budget bracket and who gives final sign-off on revisions.",
    question: "What is your approximate budget range, and who is the single point of contact for approvals?",
    whyItMatters: "Aligns technical trade-offs early and avoids stalled multi-stakeholder reviews.",
    suggestedOptions: ["Under $2,500", "$2,500 – $7,500", "$7,500 – $15,000", "$15,000+"],
    keywords: ["budget", "$", "usd", "inr", "eur", "£", "price", "cost", "quote", "approve", "approval", "stakeholder", "decision maker", "sign off", "sign-off", "revision", "feedback"],
    vagueHints: ["affordable", "cheap", "reasonable", "small budget", "depends", "flexible budget"],
  },
  {
    key: "revision_support",
    category: "deliverables",
    title: "Post-Launch Support & Revision Rounds",
    description: "Number of included design/build revision rounds and bug-fix warranty window.",
    question: "How many revision rounds do you expect during build, and do you need ongoing maintenance after launch?",
    whyItMatters: "Prevents unbounded scope creep and post-launch maintenance expectations.",
    suggestedOptions: ["2 revision rounds + 14-day bug warranty", "2 revision rounds + monthly retainer", "One-time handoff only"],
    keywords: ["revision", "maintenance", "warranty", "retainer", "bug fix", "post-launch", "ongoing", "monthly support"],
  },
];

export const PROJECT_RUBRICS: Record<ConcreteProjectType, RubricItem[]> = {
  ecommerce: [
    {
      key: "ecom_pages",
      category: "pages",
      title: "Storefront Pages & Navigation",
      description: "List of pages (Home, Shop/Catalog, Product Detail, Cart, Checkout, Account, About, Contact, Policy pages).",
      question: "Which exact storefront pages are needed at launch (e.g., Home, Catalog, Product Detail, Cart, Checkout, Account, FAQ, Legal)?",
      whyItMatters: "Determines UI build volume and responsive QA effort.",
      suggestedOptions: ["Home, Catalog, PDP, Cart, Checkout, Contact", "Above + Customer Account & Order History", "Above + Blog & Lookbook"],
      keywords: ["home", "catalog", "shop", "product page", "pdp", "cart", "checkout", "account", "about", "contact", "faq", "policy", "privacy", "refund", "pages"],
      vagueHints: ["few pages", "standard pages", "basic store", "usual stuff"],
      blocker: true,
      deliverable: {
        title: "Responsive Storefront Pages",
        phase: "Build",
        description: "Desktop and mobile layouts for all confirmed storefront pages.",
      },
    },
    {
      key: "ecom_catalog",
      category: "content",
      title: "Product Catalog Size, Variants & Data",
      description: "SKU count, product variants (size/color), categories, and CSV/spreadsheet readiness.",
      question: "How many products/SKUs and variants (size, color, bundles) are you launching with, and do you have them in a spreadsheet?",
      whyItMatters: "Catalog structure directly impacts filtering, CMS/DB schema, and data import time.",
      suggestedOptions: ["< 25 products (manual entry)", "25–200 products (CSV import)", "200+ products / multi-variant"],
      keywords: ["sku", "product", "products", "variant", "size", "color", "category", "categories", "inventory", "stock", "csv", "spreadsheet", "collection"],
      vagueHints: ["bunch of products", "several items", "some products", "growing catalog"],
      blocker: true,
      deliverable: {
        title: "Product Catalog & Variant Setup",
        phase: "Design & Content",
        description: "Structured categories, variants, stock rules, and initial product upload.",
      },
    },
    {
      key: "ecom_payments",
      category: "integrations",
      title: "Payment Gateway & Currencies",
      description: "Stripe, Razorpay, PayPal, COD, supported currencies, and subscription/one-time billing.",
      question: "Which payment providers and currencies must checkout support (e.g., Stripe, Razorpay, PayPal, Cash on Delivery)?",
      whyItMatters: "Payment integrations affect security, webhooks, and regional compliance.",
      suggestedOptions: ["Stripe (Cards + Apple/Google Pay)", "Razorpay / UPI + Cards", "Stripe + PayPal + COD"],
      keywords: ["stripe", "razorpay", "paypal", "upi", "payment", "pay", "checkout", "currency", "inr", "usd", "cod", "cash on delivery", "apple pay", "google pay"],
      vagueHints: ["online payments", "maybe payments", "accept cards", "some gateway"],
      blocker: true,
      deliverable: {
        title: "Checkout & Payment Gateway Integration",
        phase: "Build",
        description: "Tested payment flow with order confirmation, failure handling, and webhooks.",
      },
    },
    {
      key: "ecom_shipping_tax",
      category: "features",
      title: "Shipping Rules, Taxes & Discount Codes",
      description: "Domestic vs. international shipping, flat/weight rates, GST/VAT/sales tax, promo codes.",
      question: "What are your shipping zones/rates, tax requirements (e.g., GST/VAT), and do you need discount/coupon codes?",
      whyItMatters: "Checkout math and carrier integrations can add significant complexity if discovered late.",
      suggestedOptions: ["Domestic flat-rate + tax + coupons", "Carrier live rates (Shiprocket/Shippo)", "International multi-zone shipping"],
      keywords: ["shipping", "delivery", "tax", "gst", "vat", "coupon", "discount", "promo", "international", "domestic", "free shipping", "carrier", "shiprocket"],
      vagueHints: ["normal shipping", "maybe discounts"],
      deliverable: {
        title: "Shipping, Tax & Promo Engine",
        phase: "Build",
        description: "Configured checkout rules for shipping zones, tax calculations, and coupons.",
      },
    },
    {
      key: "ecom_admin",
      category: "features",
      title: "Order Management & Admin Dashboard",
      description: "How the client manages orders, inventory, refunds, and emails after launch.",
      question: "Do you need a custom admin dashboard for orders/inventory, or is a platform backend (like Shopify/Medusa) sufficient?",
      whyItMatters: "Custom admin portals can double the project effort compared to managed backends.",
      suggestedOptions: ["Platform built-in admin (Shopify/Medusa)", "Simple custom admin panel", "Full admin + analytics + roles"],
      keywords: ["admin", "dashboard", "order management", "refund", "fulfill", "track order", "manage products", "inventory", "email notification", "cms"],
      vagueHints: ["easy to manage", "manage it myself", "simple backend"],
      blocker: true,
      deliverable: {
        title: "Admin & Order Management Flow",
        phase: "Build",
        description: "Product editing, order status tracking, and transactional email notifications.",
      },
    },
    {
      key: "ecom_accounts_wishlist",
      category: "features",
      title: "Customer Accounts, Reviews & Search",
      description: "Guest checkout vs. login, wishlist, product reviews, filters, and search behavior.",
      question: "Should shoppers be able to checkout as guests, create accounts, leave reviews, or save wishlists?",
      whyItMatters: "Separates essential MVP checkout from nice-to-have engagement features.",
      suggestedOptions: ["Guest checkout + basic filters", "Guest + customer login & order history", "Accounts + reviews + wishlist"],
      keywords: ["guest checkout", "customer login", "customer account", "user account", "wishlist", "product review", "customer review", "rating", "product filter", "search bar"],
    },
    ...SHARED_CORE,
  ],

  web_app_saas: [
    {
      key: "saas_roles_auth",
      category: "features",
      title: "Authentication, User Roles & Permissions",
      description: "Signup/login method (email, Google SSO, magic link) and role matrix (admin, member, viewer).",
      question: "What login methods and user roles do you need (e.g., Admin, Team Member, Client) and what can each role access?",
      whyItMatters: "Access control shapes the database schema, API security, and UI navigation.",
      suggestedOptions: ["Email/password + Google SSO (single role)", "Email/SSO + Admin & User roles", "Multi-tenant workspaces + RBAC"],
      keywords: ["auth", "login", "signup", "sign up", "sso", "oauth", "google", "role", "roles", "permission", "rbac", "admin", "workspace", "team", "tenant"],
      vagueHints: ["user accounts", "different users", "login stuff", "secure login"],
      blocker: true,
      deliverable: {
        title: "Authentication & Role-Based Access",
        phase: "Build",
        description: "Signup/login, password reset, session security, and role permission guards.",
      },
    },
    {
      key: "saas_screens",
      category: "pages",
      title: "Core App Screens & User Flows",
      description: "Exact screens/views in MVP (dashboard, list/detail views, settings, onboarding, billing).",
      question: "Which exact screens are in the MVP release (e.g., Dashboard, Core Workflow View, Settings, Admin Panel, Billing)?",
      whyItMatters: "Directly defines frontend scope and prevents hidden screen creep.",
      suggestedOptions: ["Auth, Dashboard, Core CRUD, Settings", "Above + Admin Panel & Analytics", "Above + Onboarding Wizard & Public Marketing Page"],
      keywords: ["dashboard", "screen", "view", "page", "settings", "onboarding", "profile", "panel", "landing", "table", "modal", "kanban", "calendar", "portal"],
      vagueHints: ["simple app", "clean dashboard", "basic ui", "a few screens"],
      blocker: true,
      deliverable: {
        title: "Core Application UI & Flows",
        phase: "Build",
        description: "Interactive, responsive screens covering primary MVP user journeys.",
      },
    },
    {
      key: "saas_data_model",
      category: "features",
      title: "Core Data Entities & Business Logic",
      description: "Key objects users create/edit, statuses, automation rules, and reporting/export needs.",
      question: "What are the main objects users create and manage (e.g., projects, tasks, invoices), and what automations or exports are required?",
      whyItMatters: "Establishes backend scope, database migrations, and edge-case rules.",
      suggestedOptions: ["Basic CRUD + search/filter", "CRUD + status workflows & notifications", "CRUD + automations + CSV/PDF export"],
      keywords: ["crud", "database", "workflow", "export", "csv", "pdf", "report", "analytics", "chart", "notification", "alert", "email", "automation", "crm", "booking", "task", "invoice"],
      vagueHints: ["smart features", "ai stuff", "manage everything", "like notion", "like uber"],
      blocker: true,
      deliverable: {
        title: "Backend API & Database Schema",
        phase: "Build",
        description: "Validated API endpoints, relational schema, migrations, and seed data.",
      },
    },
    {
      key: "saas_billing",
      category: "integrations",
      title: "Subscriptions, Plans & Third-Party APIs",
      description: "Free vs. paid tiers, Stripe Billing, email provider, SMS, Slack, or external webhooks.",
      question: "Will the MVP include paid subscriptions/billing (e.g., Stripe) or third-party integrations (email, Slack, calendar, CRM)?",
      whyItMatters: "Billing, webhooks, and external API rate limits require extra setup and QA.",
      suggestedOptions: ["No billing in MVP (free beta)", "Stripe monthly/annual plans + free trial", "Stripe + email/webhook integrations"],
      keywords: ["stripe", "subscription", "billing", "plan", "tier", "pricing", "trial", "api", "integration", "webhook", "slack", "zapier", "twilio", "sendgrid", "resend", "openai", "gemini", "calendar"],
      vagueHints: ["maybe payments", "monetize later", "integrate tools"],
      deliverable: {
        title: "Third-Party & Billing Integrations",
        phase: "Build",
        description: "Configured external services, webhooks, error retries, and environment secrets.",
      },
    },
    {
      key: "saas_nonfunctional",
      category: "constraints",
      title: "Scale, Security & Compliance Needs",
      description: "Expected user volume, mobile responsiveness, GDPR/SOC2/HIPAA, or performance targets.",
      question: "Are there specific scale, compliance (GDPR/HIPAA), or browser/mobile support requirements for launch?",
      whyItMatters: "Compliance or high concurrency changes architecture decisions from day one.",
      suggestedOptions: ["Standard web MVP (< 1k users, responsive)", "High-traffic public SaaS", "Regulated data (GDPR/HIPAA/audit logs)"],
      keywords: ["gdpr", "hipaa", "soc2", "security", "compliance", "audit", "scale", "users", "performance", "mobile responsive", "accessibility", "wcag", "dark mode"],
    },
    ...SHARED_CORE,
  ],

  marketing_website: [
    {
      key: "mkt_sitemap",
      category: "pages",
      title: "Sitemap & Total Page Count",
      description: "Exact pages required (Home, About, Services, Pricing, Portfolio/Case Studies, Blog, Contact).",
      question: "Exactly how many pages are in scope (e.g., Home, About, Services, Work/Portfolio, Blog, Contact)?",
      whyItMatters: "Every unique page layout adds design, development, and responsive QA time.",
      suggestedOptions: ["Single landing page", "5-page brochure site", "8–12 pages incl. Blog/Case Studies"],
      keywords: ["home", "about", "service", "services", "portfolio", "work", "case study", "case studies", "pricing", "blog", "contact", "faq", "team", "careers", "landing page", "page", "pages", "sitemap"],
      vagueHints: ["few pages", "simple site", "basic website", "some sections"],
      blocker: true,
      deliverable: {
        title: "Responsive Website Pages",
        phase: "Build",
        description: "Pixel-accurate, mobile-friendly builds for every confirmed page in the sitemap.",
      },
    },
    {
      key: "mkt_interactive",
      category: "features",
      title: "Forms, Animations & Interactive Elements",
      description: "Contact/lead form, newsletter signup, booking embed, sliders, or custom scroll animations.",
      question: "Which interactive features do you need (lead form, newsletter, Calendly embed, filtering, or custom motion animations)?",
      whyItMatters: "Custom scroll animations and lead routing require significantly more time than static sections.",
      suggestedOptions: ["Contact form + subtle hover animations", "Forms + booking embed + CMS filters", "Rich interactive motion & micro-interactions"],
      keywords: ["form", "contact form", "newsletter", "calendly", "booking", "animation", "motion", "parallax", "slider", "carousel", "filter", "search", "popup", "chat widget", "dark mode"],
      vagueHints: ["cool animations", "pop", "wow factor", "super interactive", "flashy"],
      deliverable: {
        title: "Interactive Features & Lead Capture",
        phase: "Build",
        description: "Working forms with validation, spam protection, email delivery, and animations.",
      },
    },
    {
      key: "mkt_cms",
      category: "integrations",
      title: "CMS & Self-Editing Requirements",
      description: "Whether the client needs to edit text, blog posts, or case studies without code.",
      question: "Do you need a CMS (e.g., Sanity, Webflow, WordPress, Contentful) to update text, blog posts, or portfolio items yourself?",
      whyItMatters: "Adding CMS schemas and admin previews changes both stack and timeline.",
      suggestedOptions: ["Static code (dev handles updates)", "Headless CMS for blog/portfolio", "Full visual editing (Webflow/Framer)"],
      keywords: ["cms", "sanity", "contentful", "strapi", "wordpress", "webflow", "framer", "edit myself", "update content", "blog post"],
      vagueHints: ["easy to update", "change text myself"],
      deliverable: {
        title: "CMS Setup & Editing Guide",
        phase: "Build",
        description: "Content models, preview workflow, and quick guide for self-service edits.",
      },
    },
    {
      key: "mkt_seo_analytics",
      category: "integrations",
      title: "SEO, Analytics & Conversion Tracking",
      description: "Meta tags, OpenGraph previews, sitemap.xml, GA4/Plausible, Meta Pixel, Search Console.",
      question: "Do you need analytics tracking (GA4, Plausible, Pixel) and on-page SEO setup (meta tags, schema, sitemap, redirects)?",
      whyItMatters: "Prevents missed launch checklists and protects search rankings on redesigns.",
      suggestedOptions: ["Basic SEO meta + sitemap + GA4", "Full redesign redirects + schema + Pixels", "Minimal (no analytics yet)"],
      keywords: ["seo", "meta", "opengraph", "sitemap", "analytics", "ga4", "google analytics", "plausible", "pixel", "redirect", "performance", "lighthouse", "speed"],
      deliverable: {
        title: "SEO Baseline & Analytics Wiring",
        phase: "QA & Launch",
        description: "Meta tags, OG images, robots/sitemap, 301 redirects (if redesign), and analytics.",
      },
    },
    ...SHARED_CORE,
  ],

  mobile_app: [
    {
      key: "mob_platforms",
      category: "constraints",
      title: "Target Platforms (iOS, Android, Store Release)",
      description: "iOS only, Android only, or cross-platform (React Native / Flutter) + App Store/Play Store submission.",
      question: "Which platforms should we target (iOS, Android, or both), and do you already have Apple/Google developer accounts?",
      whyItMatters: "Store submission, provisioning, and cross-device QA add concrete lead time.",
      suggestedOptions: ["iOS + Android (React Native / Flutter)", "iOS only MVP", "Android only MVP"],
      keywords: ["ios", "android", "iphone", "ipad", "app store", "play store", "react native", "flutter", "expo", "swift", "kotlin", "cross-platform"],
      vagueHints: ["mobile app", "on phones", "both platforms maybe"],
      blocker: true,
      deliverable: {
        title: "Mobile Builds & Store Submission Support",
        phase: "QA & Launch",
        description: "Signed TestFlight / Play Internal builds and store metadata checklist.",
      },
    },
    {
      key: "mob_screens",
      category: "pages",
      title: "App Screens & Navigation Structure",
      description: "Onboarding, tab navigation, detail views, profile, settings, and empty/error states.",
      question: "Which core screens and navigation tabs are included in v1?",
      whyItMatters: "Each screen multiplies across screen sizes, safe areas, and OS states.",
      suggestedOptions: ["5–8 core screens + tab bar", "8–15 screens incl. onboarding & settings", "15+ screens"],
      keywords: ["screen", "screens", "onboarding", "tab", "navigation", "home", "feed", "profile", "settings", "map", "camera", "chat"],
      blocker: true,
      deliverable: {
        title: "Native-Feel App Screens & States",
        phase: "Build",
        description: "All confirmed screens with loading, empty, error, and safe-area handling.",
      },
    },
    {
      key: "mob_device_features",
      category: "features",
      title: "Offline Mode, Push & Device Permissions",
      description: "Push notifications, camera/gallery, GPS/location, biometrics, background sync, offline caching.",
      question: "Does the app require push notifications, offline support, GPS/maps, camera access, or biometric login?",
      whyItMatters: "Native device capabilities require extra testing on physical hardware and OS permissions.",
      suggestedOptions: ["Online only + push notifications", "Offline caching + push", "Camera/GPS/biometrics + offline sync"],
      keywords: ["push", "notification", "offline", "sync", "gps", "location", "map", "camera", "photo", "biometric", "face id", "bluetooth", "background"],
      deliverable: {
        title: "Device APIs & Push Notification Setup",
        phase: "Build",
        description: "Permission prompts, push provider wiring, and fallback UX when denied.",
      },
    },
    {
      key: "mob_backend_auth",
      category: "integrations",
      title: "Backend API, Auth & In-App Purchases",
      description: "Existing API vs. new backend, social login (Apple Sign-In required if third-party SSO on iOS), IAP.",
      question: "Will the app connect to an existing backend API, or should we build it? Also, are in-app purchases or social login required?",
      whyItMatters: "Apple rejects iOS apps with Google/FB login without Sign in with Apple; IAP carries store fee rules.",
      suggestedOptions: ["Existing API provided", "New backend + Firebase/Supabase", "New backend + Stripe/IAP subscriptions"],
      keywords: ["backend", "api", "firebase", "supabase", "login", "auth", "apple sign", "in-app purchase", "subscription", "iap"],
      blocker: true,
    },
    ...SHARED_CORE,
  ],

  api_backend: [
    {
      key: "api_endpoints",
      category: "features",
      title: "Core Endpoints, Resources & Contracts",
      description: "REST/GraphQL style, primary resources, pagination, filtering, and request/response examples.",
      question: "What API style (REST/GraphQL) and core endpoints/resources must be built in this phase?",
      whyItMatters: "Clear API contracts prevent frontend/backend integration rework.",
      suggestedOptions: ["REST API + OpenAPI/Swagger spec", "GraphQL API + typed schema", "Webhook & worker service"],
      keywords: ["rest", "graphql", "endpoint", "endpoints", "route", "api", "crud", "swagger", "openapi", "webhook", "pagination", "filter"],
      blocker: true,
      deliverable: {
        title: "Typed API Service & OpenAPI Documentation",
        phase: "Build",
        description: "Validated endpoints, error schema, and interactive API docs.",
      },
    },
    {
      key: "api_data_sources",
      category: "pages",
      title: "Data Sources, Migrations & Consumers",
      description: "Existing databases, third-party feeds, legacy migrations, and client consumers (web/mobile/partners).",
      question: "What existing databases or external services must this API connect to, and who will consume it?",
      whyItMatters: "Legacy schemas and third-party rate limits dictate integration effort.",
      suggestedOptions: ["Greenfield Postgres DB", "Existing DB (read/write migration)", "Proxy/orchestrate external APIs"],
      keywords: ["postgres", "mysql", "mongo", "mongodb", "redis", "database", "migration", "legacy", "csv", "third-party", "consumer", "partner", "internal"],
      blocker: true,
    },
    {
      key: "api_security_auth",
      category: "integrations",
      title: "Authentication, Rate Limits & SLA",
      description: "API keys, JWT/OAuth2, rate limiting, logging, uptime SLA, and audit trails.",
      question: "How should clients authenticate (API keys, JWT, OAuth2), and are there rate-limit, throughput, or SLA targets?",
      whyItMatters: "Defines middleware, observability, and deployment architecture.",
      suggestedOptions: ["JWT Bearer + basic rate limit", "API keys + webhook HMAC signing", "OAuth2 + RBAC + audit logs"],
      keywords: ["jwt", "oauth", "api key", "auth", "rate limit", "sla", "throughput", "latency", "uptime", "logging", "monitoring", "sentry", "security", "audit"],
      blocker: true,
      deliverable: {
        title: "Auth, Rate Limiting & Automated Test Suite",
        phase: "QA & Launch",
        description: "Security middleware, integration tests, structured logs, and CI checks.",
      },
    },
    ...SHARED_CORE,
  ],
};

export function detectProjectType(text: string): ConcreteProjectType {
  const lower = text.toLowerCase();
  const scores: Record<ConcreteProjectType, number> = {
    ecommerce: 0,
    web_app_saas: 0,
    marketing_website: 0,
    mobile_app: 0,
    api_backend: 0,
  };

  const signals: Record<ConcreteProjectType, string[]> = {
    ecommerce: ["store", "shop", "ecommerce", "e-commerce", "cart", "checkout", "sku", "product", "shipping", "shopify", "razorpay", "inventory", "coupon", "order"],
    web_app_saas: ["saas", "dashboard", "web app", "portal", "workspace", "rbac", "tenant", "subscription", "crm", "booking", "kanban", "analytics", "admin panel", "login", "platform"],
    marketing_website: ["portfolio", "landing page", "brochure", "website redesign", "marketing site", "company website", "agency site", "case studies", "seo", "webflow", "framer", "about page"],
    mobile_app: ["mobile app", "ios", "android", "app store", "play store", "react native", "flutter", "push notification", "iphone", "expo", "offline mode"],
    api_backend: ["rest api", "graphql", "backend service", "microservice", "endpoint", "webhook", "openapi", "swagger", "postgres migration", "rate limit", "cron job"],
  };

  (Object.keys(signals) as ConcreteProjectType[]).forEach((type) => {
    for (const term of signals[type]) {
      if (lower.includes(term)) {
        scores[type] += term.includes(" ") ? 3 : 1.5;
      }
    }
  });

  let best: ConcreteProjectType = "web_app_saas";
  let bestScore = -1;
  (Object.keys(scores) as ConcreteProjectType[]).forEach((type) => {
    if (scores[type] > bestScore) {
      bestScore = scores[type];
      best = type;
    }
  });

  return bestScore > 0 ? best : "marketing_website";
}
