import { ProjectType } from "./types";

export interface SampleScenario {
  id: string;
  label: string;
  subtitle: string;
  projectType: ProjectType;
  projectTitle: string;
  rawText: string;
  sampleReplyText: string;
  sampleReplyLabel: string;
}

export const SAMPLE_SCENARIOS: SampleScenario[] = [
  {
    id: "roast-ecom",
    label: "Specialty Coffee E-commerce",
    subtitle: "WhatsApp + email thread · vague payments & deadline clash",
    projectType: "ecommerce",
    projectTitle: "BeanCraft Online Storefront",
    rawText: `[09:42 AM] Maya (Client): Hey! We're launching our specialty coffee brand BeanCraft and need an online store ASAP — ideally live in 2 weeks before our pop-up event.
[09:44 AM] Maya (Client): We need a clean, modern site like Blue Bottle. Should have Home, Shop, Product Details, Cart, Checkout, and an About page.
[09:47 AM] Maya (Client): Also we want a custom admin dashboard to track orders, roast batches, and wholesale customers. Maybe a subscription club too later?
[10:05 AM] Maya (Client): For payments just add online payments and maybe Cash on Delivery. We'll send product photos and descriptions next week once our photographer wraps up.
[10:07 AM] Maya (Client): Keep the budget reasonable! Oh and our co-founder Sam might want a few tweaks once he sees it, plus a blog with brew guides.
[10:15 AM] Dev: Got it — roughly how many coffee SKUs and grind/size variants are you launching with?
[10:18 AM] Maya (Client): A bunch of products! Probably 15–20 blends eventually, still finalizing pricing and shipping rules for outside our city.`,
    sampleReplyLabel: "Load Maya's follow-up answers (v2)",
    sampleReplyText: `[02:10 PM] Maya (Client): Hey! Checked with Sam — answers below so we can lock scope:
1. Launch date: Pop-up is 6 weeks out now (June 15), so let's target June 10 for MVP launch and review milestones every Friday.
2. Catalog: Launching with 12 coffee SKUs in 2 sizes (250g / 1kg) and whole bean/ground variants. Spreadsheet will be ready by Monday.
3. Payments & Shipping: Razorpay (UPI + cards) in INR, no COD for v1. Flat-rate domestic shipping ₹99 (free above ₹1,200), GST 5% included, plus one promo code LAUNCH10.
4. Admin & Scope: Built-in Medusa/Shopify admin is totally fine for v1 — let's push custom roast-batch dashboard and subscriptions to Phase 2!
5. Deliverables & Handoff: Deployed live on our existing Vercel account + domain beancraft.in, GitHub repo transfer, and a short Loom walkthrough. 2 revision rounds included.
6. Approvals & Budget: Budget is ₹2,50,000 ($3,000) and I'll be the single approver. We have the logo and brand colors ready; brew guide blog can be Phase 2.`,
  },
  {
    id: "fieldops-saas",
    label: "FieldOps Client Portal SaaS",
    subtitle: "Scattered email thread · missing roles, auth & handoff",
    projectType: "web_app_saas",
    projectTitle: "FieldOps Inspection Portal",
    rawText: `From: David Park <david@fieldops.co>
Subject: New client portal MVP
Date: Tue, May 12

Hi team,
We need a web app where our field technicians can submit inspection reports and our office managers can review them. Right now everything is stuck in messy Google Sheets.

Must-haves:
- A dashboard showing open vs. completed inspections
- Form to create inspections with photo uploads and pass/fail status
- Export reports as PDF for our clients
- Different users need login stuff so clients can't see internal notes

We also want some smart AI auto-summary features if it's easy, and maybe integrate tools like Slack alerts when something fails.

We're hoping to demo this to our board next month (around 4 weeks), so we need something turnkey and ready to go. Budget depends on your quote — let's keep it lean.

Thanks,
David`,
    sampleReplyLabel: "Load David's follow-up answers (v2)",
    sampleReplyText: `From: David Park <david@fieldops.co>
Subject: Re: New client portal MVP
Date: Wed, May 13

Good questions! Here's what we confirmed:
- Auth & Roles: Email/password + Google SSO via Supabase. Three roles: Admin (full access), Technician (create/edit own inspections), Client Viewer (read-only approved PDFs, no internal notes).
- Core MVP screens: Login, Dashboard overview, Inspection List/Table, Create/Edit Inspection form, Report Detail & PDF Preview, Settings.
- Phase 2 (skip for MVP): AI auto-summary and Slack alerts can wait until after the board demo.
- Timeline: Target June 15 for board demo MVP (5 weeks). Weekly staging demos on Thursdays.
- Hosting & Handoff: Deploy to our AWS/Vercel account, transfer GitHub repository, include OpenAPI/README docs, and 14-day bug-fix warranty after launch.
- Brand & Budget: We have brand colors and logo SVG; use clean system fonts and Tailwind defaults. Budget is $12,000, and I'm the sole approver.`,
  },
  {
    id: "studio-portfolio",
    label: "Design Studio Website Redesign",
    subtitle: "Brief Slack message · heavy ambiguity & missing SEO/CMS",
    projectType: "marketing_website",
    projectTitle: "Kora Studio Portfolio Redesign",
    rawText: `Elena: Hey! Can you redesign our architecture studio website? The current one feels super outdated.
Elena: We want something minimalist with cool animations and strong wow factor — similar to top Nordic studios.
Elena: Need a Home page, Work page with case studies, About, and a Contact form so leads reach us.
Elena: Make sure it's easy to update ourselves whenever we finish a new project.
Elena: Timeline: we'd love it soon, definitely before our summer press feature. No logo changes, we'll drop copy and project photos in Drive eventually.`,
    sampleReplyLabel: "Load Elena's follow-up answers (v2)",
    sampleReplyText: `Elena: Here are the specifics after our team standup!
- Exact sitemap: 6 pages total — Home, Selected Work (filterable grid), Case Study detail template, About/Studio, Press, Contact.
- CMS: Let's use Sanity headless CMS so our studio manager can add new case studies and press links without touching code.
- Content: All 8 case study write-ups and high-res compressed photos will be uploaded to Google Drive by May 22; we already have logo + typography guidelines.
- SEO & Analytics: Add meta tags, OpenGraph previews, sitemap.xml, 301 redirects from old URLs, and Plausible analytics.
- Launch date: Hard deadline July 3 for the press feature. Staging review on June 19.
- Deliverables & Budget: Live on Vercel with our existing domain korastudio.co, GitHub repo, 15-min Loom CMS guide, 2 revision rounds. Budget $5,500; Elena signs off.`,
  },
];

export function getSampleScenario(id?: string): SampleScenario | undefined {
  if (!id) return undefined;
  return SAMPLE_SCENARIOS.find((s) => s.id === id);
}
