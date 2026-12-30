import { ForkOption, RequirementCategory } from "../domain";

export interface LibraryForkTemplate {
  forkKey: string;
  category: RequirementCategory;
  title: string;
  question: string;
  plainDescription: string;
  isRequired: boolean;
  isBlocking: boolean;
  dependsOnForkKey?: string;
  dependsOnOptionIds?: string[];
  matchKeywords: string[];
  sortOrder: number;
  options: ForkOption[];
}

export function withStandardTailOptions(options: ForkOption[]): ForkOption[] {
  const base = options.filter((o) => !o.isUnsure && !o.isCustom);
  return [
    ...base,
    {
      id: "not_sure",
      label: "Not sure",
      plainDescription:
        "Leave this open for now — we'll discuss it together on a quick call. This stays Unresolved until confirmed.",
      hours: 0,
      phase: 1,
      mockupType: "unsure",
      isUnsure: true,
      tags: ["unresolved"],
    },
    {
      id: "something_else",
      label: "Something else",
      plainDescription: "Describe your preferred approach in your own words.",
      hours: 0,
      phase: 1,
      mockupType: "custom",
      isCustom: true,
      tags: ["custom"],
    },
  ];
}

export const SMALL_BUSINESS_FORK_LIBRARY: LibraryForkTemplate[] = [
  {
    forkKey: "ordering_mode",
    category: "features",
    title: "How Customers Place Orders",
    question: "How would you like customers to place an order on your website?",
    plainDescription:
      "This is the biggest choice for scope, cost, and launch date. Simpler ordering launches faster and costs less.",
    isRequired: true,
    isBlocking: true,
    matchKeywords: ["order", "online", "bakery", "cake", "shop", "buy", "cart", "checkout", "book", "menu", "panna"],
    sortOrder: 1,
    options: withStandardTailOptions([
      {
        id: "whatsapp_order",
        label: "WhatsApp Order Cart (Fastest)",
        plainDescription:
          "Customers pick items and tap 'Send Order on WhatsApp' with their list pre-filled. You confirm payment by UPI/cash manually.",
        hours: 8,
        phase: 1,
        mockupType: "whatsapp",
        mockupSpec: {
          title: "SweetCrumb Bakery",
          subtitle: "Fresh Bakes · WhatsApp Checkout",
          accent: "emerald",
          badge: "Fastest Launch",
          items: ["Chocolate Truffle Cake — ₹650", "Sourdough Loaf — ₹220", "Box of 6 Cupcakes — ₹360"],
          ctaLabel: "Send Order on WhatsApp →",
        },
        tags: ["whatsapp", "no_gateway", "fast"],
      },
      {
        id: "online_cart",
        label: "Full Online Cart & Checkout",
        plainDescription:
          "Complete cart, customer address, delivery slot picker, automatic order confirmation, and online payment gateway.",
        hours: 18,
        phase: 1,
        mockupType: "checkout",
        mockupSpec: {
          title: "Checkout · 3 Items",
          subtitle: "Pay securely online",
          accent: "indigo",
          badge: "Full E-commerce",
          items: ["Subtotal: ₹1,230", "Delivery Slot: Tomorrow 10–12 PM", "UPI / Card / NetBanking"],
          ctaLabel: "Pay ₹1,280 Now",
        },
        tags: ["online_payment", "checkout", "ecommerce"],
      },
      {
        id: "inquiry_form",
        label: "Pre-Order Inquiry Form",
        plainDescription:
          "Customers browse the menu and submit a custom cake/bulk request form. You call or message them back with a quote.",
        hours: 5,
        phase: 1,
        mockupType: "form",
        mockupSpec: {
          title: "Custom Order Request",
          subtitle: "Reply within 2 hours",
          accent: "amber",
          badge: "Lowest Cost",
          items: ["Event Date & Flavour", "Serving Size (kg / boxes)", "Name & Phone Number"],
          ctaLabel: "Request Quote",
        },
        tags: ["inquiry", "no_gateway", "simple"],
      },
    ]),
  },
  // DEPENDENCY: Only shown when ordering_mode === "online_cart"
  {
    forkKey: "payment_gateway",
    category: "features",
    title: "Online Payment Method",
    question: "Which payment setup should we connect for online checkout?",
    plainDescription:
      "Only needed for Full Online Checkout. Razorpay requires KYC verification before live payments work.",
    isRequired: true,
    isBlocking: true,
    dependsOnForkKey: "ordering_mode",
    dependsOnOptionIds: ["online_cart"],
    matchKeywords: ["payment", "gateway", "razorpay", "stripe", "upi", "cod", "card", "no payment"],
    sortOrder: 2,
    options: withStandardTailOptions([
      {
        id: "razorpay_upi",
        label: "Razorpay (UPI, Cards & Wallets)",
        plainDescription:
          "Accepts GPay, PhonePe, Paytm, cards, and netbanking. Standard 2% gateway fee; requires business KYC.",
        hours: 8,
        phase: 1,
        mockupType: "payment",
        mockupSpec: {
          title: "Select Payment Method",
          subtitle: "Powered by Razorpay",
          accent: "indigo",
          items: ["UPI (GPay / PhonePe / Paytm)", "Debit & Credit Cards", "Instant Payment Receipt"],
          ctaLabel: "Complete Payment",
        },
        tags: ["online_payment", "kyc_required"],
      },
      {
        id: "cod_and_upi_link",
        label: "Cash on Delivery + Static UPI QR",
        plainDescription:
          "Skip payment gateway setup entirely. Customers pay on delivery or scan your UPI QR and upload a screenshot.",
        hours: 3,
        phase: 1,
        mockupType: "qr",
        mockupSpec: {
          title: "Pay at Doorstep or UPI",
          subtitle: "No gateway fees",
          accent: "emerald",
          badge: "No KYC Delay",
          items: ["Cash on Delivery", "Scan Bakery UPI QR", "Manual Verification"],
          ctaLabel: "Confirm Order",
        },
        tags: ["no_gateway", "fast"],
      },
      {
        id: "no_gateway",
        label: "No Payment Gateway (Pay Offline)",
        plainDescription:
          "Keep the cart for order recording, but handle payment offline via bank transfer or pickup counter.",
        hours: 1,
        phase: 1,
        mockupType: "offline",
        mockupSpec: {
          title: "Reserve Now, Pay at Store",
          subtitle: "Zero gateway setup",
          accent: "slate",
          items: ["Order saved with Order ID", "Customer pays at pickup", "No refund automation"],
          ctaLabel: "Reserve Order",
        },
        tags: ["no_gateway"],
      },
    ]),
  },
  // DEPENDENCY: Only shown when online payment is selected
  {
    forkKey: "refund_policy",
    category: "features",
    title: "Cancellations & Refund Handling",
    question: "How should order cancellations and refunds work for online payments?",
    plainDescription:
      "Important whenever you accept money online — avoids disputes over perishable items like cakes and festival boxes.",
    isRequired: true,
    isBlocking: true,
    dependsOnForkKey: "payment_gateway",
    dependsOnOptionIds: ["razorpay_upi"],
    matchKeywords: ["refund", "cancel", "cancellation", "policy", "return"],
    sortOrder: 3,
    options: withStandardTailOptions([
      {
        id: "manual_cutoff_policy",
        label: "24-Hour Cutoff + Manual Refund",
        plainDescription:
          "Show clear policy (no refunds within 24h of baking). You issue approved refunds manually from Razorpay dashboard.",
        hours: 2,
        phase: 1,
        mockupType: "policy",
        mockupSpec: {
          title: "Cancellation Policy",
          subtitle: "Clear checkout checkbox",
          accent: "amber",
          items: ["Cancel 24h+ before delivery: 100% refund", "Within 24h: Store credit only", "Manual refund via dashboard"],
          ctaLabel: "I Agree to Policy",
        },
        tags: ["fast"],
      },
      {
        id: "self_serve_cancel",
        label: "Self-Serve Cancel + Auto Refund",
        plainDescription:
          "Customers click a link in their order confirmation to cancel automatically within the cutoff window via API.",
        hours: 6,
        phase: 2,
        mockupType: "automation",
        mockupSpec: {
          title: "Order #BK-1042",
          subtitle: "Automated Refund Flow",
          accent: "indigo",
          items: ["One-click cancel button", "Razorpay Refund API trigger", "Email confirmation sent"],
          ctaLabel: "Cancel & Refund",
        },
        tags: ["automation"],
      },
    ]),
  },
  // DEPENDENCY: Only shown when online_cart is selected
  {
    forkKey: "delivery_charges",
    category: "features",
    title: "Delivery Zones & Charges",
    question: "How do you want to charge for local delivery and pickup?",
    plainDescription:
      "Determines checkout calculation logic and whether customers see pickup-only or doorstep delivery slots.",
    isRequired: true,
    isBlocking: true,
    dependsOnForkKey: "ordering_mode",
    dependsOnOptionIds: ["online_cart"],
    matchKeywords: ["delivery", "shipping", "pickup", "charge", "fee", "zone", "pincode"],
    sortOrder: 4,
    options: withStandardTailOptions([
      {
        id: "pickup_only",
        label: "Store Pickup Only (Free)",
        plainDescription:
          "Customers pick a date & time slot to collect fresh orders directly from your bakery counter.",
        hours: 2,
        phase: 1,
        mockupType: "pickup",
        mockupSpec: {
          title: "Choose Pickup Slot",
          subtitle: "Free counter collection",
          accent: "emerald",
          items: ["Today 4–7 PM", "Tomorrow 10 AM–1 PM", "Pongal Morning Special"],
          ctaLabel: "Confirm Pickup",
        },
        tags: ["fast"],
      },
      {
        id: "flat_rate_delivery",
        label: "Flat Local Fee + Free Above ₹X",
        plainDescription:
          "Single city delivery fee (e.g., ₹60) with automatic free delivery above a minimum order amount.",
        hours: 4,
        phase: 1,
        mockupType: "delivery",
        mockupSpec: {
          title: "Delivery Calculation",
          subtitle: "Simple transparent rate",
          accent: "indigo",
          items: ["Flat fee: ₹60 local delivery", "Free delivery over ₹1,000", "Free store pickup option"],
          ctaLabel: "Apply Delivery Fee",
        },
        tags: ["balanced"],
      },
      {
        id: "pincode_zones",
        label: "Pin-Code / Distance-Based Rates",
        plainDescription:
          "Different fees and availability rules per pin code (e.g., Zone A ₹40, Zone B ₹80, outside city blocked).",
        hours: 8,
        phase: 2,
        mockupType: "map",
        mockupSpec: {
          title: "Check Delivery Availability",
          subtitle: "Pin-code rate table",
          accent: "rose",
          items: ["600001–600020: ₹40 (Same day)", "600021–600050: ₹90 (Next day)", "Editable zone list"],
          ctaLabel: "Check Pin Code",
        },
        tags: ["complex"],
      },
    ]),
  },
  {
    forkKey: "visual_design",
    category: "design",
    title: "Visual Design Style ('Modern')",
    question: "What does 'modern' look like for your brand?",
    plainDescription:
      "Clients mean very different things by 'modern'. Picking a direction upfront prevents complete redesign rework.",
    isRequired: true,
    isBlocking: false,
    matchKeywords: ["modern", "design", "look", "clean", "sleek", "aesthetic", "style", "theme", "beautiful"],
    sortOrder: 5,
    options: withStandardTailOptions([
      {
        id: "warm_artisan",
        label: "Warm Artisan (Editorial Bakery)",
        plainDescription:
          "Cream background, bold serif headings, rich cake photography, cozy café feel. Fast to build and very appetizing.",
        hours: 6,
        phase: 1,
        mockupType: "artisan",
        mockupSpec: {
          title: "Baked Fresh Every Morning",
          subtitle: "Warm cream · Editorial serif",
          accent: "amber",
          badge: "Recommended",
          items: ["Full-bleed product hero", "Warm terracotta CTAs", "Fast mobile menu grid"],
          ctaLabel: "Explore Menu",
        },
        tags: ["modern", "balanced"],
      },
      {
        id: "minimal_clean",
        label: "Minimal Crisp Grid",
        plainDescription:
          "Ultra-clean white canvas, generous spacing, high-contrast black buttons, Apple-like product clarity.",
        hours: 4,
        phase: 1,
        mockupType: "minimal",
        mockupSpec: {
          title: "FRESH. DAILY.",
          subtitle: "Pure white · Crisp sans-serif",
          accent: "slate",
          badge: "Fastest",
          items: ["Clean 2-column menu", "Zero clutter", "Instant load speed"],
          ctaLabel: "Order Now",
        },
        tags: ["fast", "modern"],
      },
      {
        id: "bespoke_animated",
        label: "Bespoke Motion & Custom Art",
        plainDescription:
          "Custom illustrations, scroll-linked animations, floating pastry transitions, and boutique storytelling.",
        hours: 16,
        phase: 2,
        mockupType: "motion",
        mockupSpec: {
          title: "Crafted Sensory Story",
          subtitle: "Custom animations & parallax",
          accent: "violet",
          badge: "Premium / Longer",
          items: ["Custom scroll choreography", "Interactive cake gallery", "Bespoke micro-interactions"],
          ctaLabel: "Experience Our Craft",
        },
        tags: ["expensive", "slow", "custom_design"],
      },
    ]),
  },
  {
    forkKey: "page_scope",
    category: "pages",
    title: "Website Pages Included",
    question: "Which exact pages do you need ready for launch?",
    plainDescription:
      "Each extra page adds layout, responsive testing, and content writing effort.",
    isRequired: true,
    isBlocking: true,
    matchKeywords: ["page", "pages", "home", "about", "contact", "gallery", "blog", "menu", "story"],
    sortOrder: 6,
    options: withStandardTailOptions([
      {
        id: "single_page_launch",
        label: "Single-Page Storefront",
        plainDescription:
          "Hero, Featured Specials, full Menu/Order section, Story snippet, Location & Contact — all on one scrollable mobile-first page.",
        hours: 4,
        phase: 1,
        mockupType: "single",
        mockupSpec: {
          title: "One Fast Scrollable Page",
          subtitle: "Great for festival launches",
          accent: "emerald",
          badge: "Best for Tight Deadlines",
          items: ["Hero + Festival Banner", "Interactive Menu & Cart", "Location, Hours & Map"],
          ctaLabel: "Scroll Sections",
        },
        tags: ["fast"],
      },
      {
        id: "five_page_site",
        label: "Classic 4–5 Page Website",
        plainDescription:
          "Home, Menu/Shop, About Our Story, Gallery/Catering, and Contact/Location as separate clean pages.",
        hours: 9,
        phase: 1,
        mockupType: "multipage",
        mockupSpec: {
          title: "Home · Menu · Story · Gallery · Contact",
          subtitle: "Stronger SEO structure",
          accent: "indigo",
          items: ["Dedicated product/menu view", "Festival gift box landing", "SEO-friendly URLs"],
          ctaLabel: "Browse Pages",
        },
        tags: ["balanced"],
      },
    ]),
  },
  {
    forkKey: "admin_cms",
    category: "deliverables",
    title: "Menu & Price Updates",
    question: "How do you want to update items, prices, and festival specials later?",
    plainDescription:
      "A full custom dashboard adds days of work; a Google Sheet sync or lightweight CMS saves time while keeping control.",
    isRequired: false,
    isBlocking: false,
    matchKeywords: ["admin", "cms", "dashboard", "update", "edit", "manage", "menu"],
    sortOrder: 7,
    options: withStandardTailOptions([
      {
        id: "dev_or_sheet",
        label: "Google Sheet Menu Sync",
        plainDescription:
          "Change prices or mark items 'Sold Out' right from a simple Google Sheet — your website reflects updates automatically.",
        hours: 5,
        phase: 1,
        mockupType: "sheet",
        mockupSpec: {
          title: "Live Sheet → Website",
          subtitle: "Zero dashboard learning curve",
          accent: "emerald",
          badge: "Smart MVP",
          items: ["Item | Price | In Stock", "Toggle festival specials", "Works from phone"],
          ctaLabel: "Sync Menu",
        },
        tags: ["fast"],
      },
      {
        id: "custom_admin_panel",
        label: "Custom Admin Dashboard",
        plainDescription:
          "Password-protected backend to manage orders, daily baking lists, stock counts, and promo codes.",
        hours: 16,
        phase: 2,
        mockupType: "admin",
        mockupSpec: {
          title: "Bakery Admin Portal",
          subtitle: "Full order & inventory control",
          accent: "violet",
          badge: "Phase 2 Candidate",
          items: ["Order status workflow", "Product & variant CRUD", "Daily sales summary"],
          ctaLabel: "Open Dashboard",
        },
        tags: ["expensive", "slow"],
      },
    ]),
  },
  {
    forkKey: "content_ownership",
    category: "content",
    title: "Photos & Menu Copywriting",
    question: "Who will provide product photos, logo, and written menu descriptions?",
    plainDescription:
      "Waiting on client photos is the #1 reason festival launches slip past their deadline.",
    isRequired: true,
    isBlocking: false,
    matchKeywords: ["photo", "image", "logo", "copy", "text", "content", "brand", "write"],
    sortOrder: 8,
    options: withStandardTailOptions([
      {
        id: "client_supplies_all",
        label: "We Will Supply Photos & Copy",
        plainDescription:
          "You send logo, menu list, prices, and product photos via Drive/WhatsApp. We optimize and upload them.",
        hours: 2,
        phase: 1,
        mockupType: "upload",
        mockupSpec: {
          title: "Client Asset Upload",
          subtitle: "Due 6 days before launch",
          accent: "emerald",
          items: ["Logo (PNG/SVG)", "Menu spreadsheet + prices", "Product photos"],
          ctaLabel: "Upload Folder",
        },
        tags: ["fast"],
      },
      {
        id: "copy_and_polish",
        label: "Help Write Copy + Curate Stock Photos",
        plainDescription:
          "We draft crisp bakery copy, headlines, and select licensed high-res photos until your photoshoot is ready.",
        hours: 6,
        phase: 1,
        mockupType: "editorial",
        mockupSpec: {
          title: "Done-For-You Copy & Visuals",
          subtitle: "Launch even without a shoot",
          accent: "indigo",
          items: ["Conversion-focused headlines", "Menu item descriptions", "Licensed food photography"],
          ctaLabel: "Review Draft",
        },
        tags: ["balanced"],
      },
    ]),
  },
  {
    forkKey: "hosting_handoff",
    category: "deliverables",
    title: "Hosting, Domain & Handoff",
    question: "What should be included when we launch and hand over the site?",
    plainDescription:
      "Defines ownership of your domain name, code repository, and post-launch support window.",
    isRequired: true,
    isBlocking: false,
    matchKeywords: ["hosting", "domain", "handoff", "deliverable", "deploy", "support", "warranty", "maintenance"],
    sortOrder: 9,
    options: withStandardTailOptions([
      {
        id: "launch_and_handoff",
        label: "Live Launch + Domain + Walkthrough",
        plainDescription:
          "We deploy live on your domain with HTTPS, transfer full code access, and record a 10-minute video guide.",
        hours: 3,
        phase: 1,
        mockupType: "launch",
        mockupSpec: {
          title: "Launch Handoff Pack",
          subtitle: "100% client owned",
          accent: "emerald",
          items: ["Custom domain + SSL live", "Code repository transferred", "Video guide + 14-day bug fix"],
          ctaLabel: "Go Live",
        },
        tags: ["fast"],
      },
      {
        id: "managed_care",
        label: "Launch + 30-Day Priority Care",
        plainDescription:
          "Everything in Live Launch plus 30 days of priority edits, seasonal banner swaps, and uptime checks.",
        hours: 6,
        phase: 2,
        mockupType: "care",
        mockupSpec: {
          title: "30-Day Launch Care",
          subtitle: "Peace of mind post-festival",
          accent: "indigo",
          items: ["2 seasonal promo updates", "Priority WhatsApp support", "Performance & SEO check"],
          ctaLabel: "Enable Care",
        },
        tags: ["support"],
      },
    ]),
  },
];

export function findLibraryFork(forkKey: string): LibraryForkTemplate | undefined {
  return SMALL_BUSINESS_FORK_LIBRARY.find((f) => f.forkKey === forkKey);
}

/**
 * Selects all matching reusable forks (plus their conditional children so
 * Phase 2 dependencies work immediately as the client clicks!).
 */
export function selectRelevantLibraryForks(
  combinedText: string,
  requiredKeys: string[] = []
): LibraryForkTemplate[] {
  const lower = combinedText.toLowerCase();
  const selected = new Set<string>(requiredKeys);

  for (const item of SMALL_BUSINESS_FORK_LIBRARY) {
    if (item.dependsOnForkKey) continue; // included automatically with its parent below
    const hits = item.matchKeywords.some((kw) => lower.includes(kw));
    if (hits || item.isRequired) {
      selected.add(item.forkKey);
    }
  }

  // Always attach conditional child forks if their parent is selected
  for (const item of SMALL_BUSINESS_FORK_LIBRARY) {
    if (item.dependsOnForkKey && selected.has(item.dependsOnForkKey)) {
      selected.add(item.forkKey);
    }
  }
  // Second pass for grandchildren (e.g. refund_policy depends on payment_gateway)
  for (const item of SMALL_BUSINESS_FORK_LIBRARY) {
    if (item.dependsOnForkKey && selected.has(item.dependsOnForkKey)) {
      selected.add(item.forkKey);
    }
  }

  return SMALL_BUSINESS_FORK_LIBRARY.filter((f) => selected.has(f.forkKey)).sort(
    (a, b) => a.sortOrder - b.sortOrder
  );
}
