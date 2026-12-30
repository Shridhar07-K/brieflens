import {
  ClientAssetEntity,
  DeliverableEntity,
  ProjectForkEntity,
} from "./domain";
import { getVisibleForks, subtractDaysIso } from "./pricing";

export function generateDeliverablesFromForks(params: {
  projectId: string;
  forks: ProjectForkEntity[];
  hourlyRate: number;
}): Omit<DeliverableEntity, "id" | "createdAt" | "updatedAt">[] {
  const { projectId, forks } = params;
  const visible = getVisibleForks(forks);

  const deliverables: Omit<DeliverableEntity, "id" | "createdAt" | "updatedAt">[] = [
    {
      projectId,
      phase: 1,
      title: "Project Setup, Mobile-First Layout & Brand Styling",
      description: "Responsive base framework, typography, colors, header, and footer tested on mobile and desktop.",
      doneWhen: "Site loads cleanly on 375px mobile & 1440px desktop with zero horizontal scroll or console errors.",
      responsible: "developer",
      estimatedHours: 5,
      checked: false,
      sortOrder: 1,
    },
  ];

  let order = 2;
  for (const fork of visible) {
    const opt = fork.options.find((o) => o.id === fork.selectedOptionId);
    if (!opt || opt.isUnsure) {
      deliverables.push({
        projectId,
        phase: 1,
        title: `Finalize decision: ${fork.title}`,
        description: "Pending client answer before build can lock this component.",
        doneWhen: "Client selects a concrete option (or custom text is priced & approved).",
        responsible: "client",
        sourceForkKey: fork.forkKey,
        estimatedHours: 0,
        checked: false,
        sortOrder: order++,
      });
      continue;
    }

    const doneWhenMap: Record<string, string> = {
      ordering_mode:
        opt.id === "whatsapp_order"
          ? "Adding 2+ items opens WhatsApp with itemized order text & total accurately pre-filled."
          : opt.id === "online_cart"
          ? "Test customer adds items, selects delivery slot, completes checkout, and receives order ID email."
          : "Submitting the inquiry form delivers an email/notification with all fields validated.",
      payment_gateway:
        opt.id === "razorpay_upi"
          ? "Test-mode UPI & card payment succeeds, failed payment shows retry UI, and webhook logs paid status."
          : "Checkout displays chosen offline/UPI QR flow with confirmation screen and clear instructions.",
      refund_policy:
        opt.id === "self_serve_cancel"
          ? "Test order cancelled within cutoff triggers gateway refund status and confirmation message."
          : "Checkout requires ticking policy checkbox; policy page is accessible from footer.",
      delivery_charges:
        "Cart calculates pickup (₹0) or configured delivery fee accurately across sample order totals.",
      visual_design:
        "Client signs off on desktop & mobile preview matching the chosen visual direction.",
      page_scope:
        "All confirmed pages are reachable from navigation with working mobile menu and meta titles.",
      admin_cms:
        opt.id === "dev_or_sheet"
          ? "Updating a price/availability row in Google Sheet updates the live site within 2 minutes."
          : "Owner logs into admin portal, edits a product, and updates a test order status.",
      content_ownership:
        "All approved text, prices, and optimized WebP photos are live with no placeholder Lorem Ipsum.",
      hosting_handoff:
        "Custom domain resolves over HTTPS, repo access is transferred, and walkthrough guide is shared.",
    };

    deliverables.push({
      projectId,
      phase: opt.phase,
      title: `${fork.title}: ${opt.isCustom ? "Custom requirement" : opt.label}`,
      description:
        opt.isCustom && fork.customAnswerText
          ? fork.customAnswerText
          : opt.plainDescription,
      doneWhen:
        doneWhenMap[fork.forkKey] ||
        `Implemented per agreed spec and verified on staging by developer and client.`,
      responsible: fork.forkKey === "content_ownership" && opt.id === "client_supplies_all" ? "shared" : "developer",
      sourceForkKey: fork.forkKey,
      estimatedHours: opt.hours,
      checked: false,
      sortOrder: order++,
    });
  }

  deliverables.push({
    projectId,
    phase: 1,
    title: "Cross-Device QA & Pre-Launch Acceptance",
    description: "End-to-end walkthrough of happy paths, broken links, Lighthouse performance, and launch sign-off.",
    doneWhen: "All critical user journeys pass on iOS Safari, Android Chrome, and desktop Chrome with client sign-off.",
    responsible: "shared",
    estimatedHours: 3,
    checked: false,
    sortOrder: order,
  });

  return deliverables;
}

export function generateClientAssetsChecklist(params: {
  projectId: string;
  forks: ProjectForkEntity[];
  deliveryDateIso: string;
}): Omit<ClientAssetEntity, "id" | "createdAt" | "updatedAt">[] {
  const { projectId, forks, deliveryDateIso } = params;
  const visible = getVisibleForks(forks);
  const byKey = new Map<string, ProjectForkEntity>();
  visible.forEach((f) => byKey.set(f.forkKey, f));

  const assets: Omit<ClientAssetEntity, "id" | "createdAt" | "updatedAt">[] = [
    {
      projectId,
      title: "Logo & Brand Colors",
      description: "High-res PNG/SVG logo and preferred brand colors (or note if we should pick warm bakery tones).",
      assetType: "brand",
      dueDate: subtractDaysIso(deliveryDateIso, 10),
      requiredBefore: "Before visual design starts",
      received: false,
    },
    {
      projectId,
      title: "Menu / Product List & Prices",
      description: "Spreadsheet or message listing item names, weights/sizes, prices, and bestseller tags.",
      assetType: "content",
      dueDate: subtractDaysIso(deliveryDateIso, 8),
      requiredBefore: "Before menu & cart setup",
      received: false,
    },
    {
      projectId,
      title: "Domain Registrar Access (DNS)",
      description: "Login or collaborator invite for your domain (e.g., GoDaddy/Namecheap/Cloudflare) to point HTTPS live.",
      assetType: "access",
      dueDate: subtractDaysIso(deliveryDateIso, 3),
      requiredBefore: "Before production launch",
      received: false,
    },
    {
      projectId,
      title: "Business Address, Hours & Contact Number",
      description: "Exact store pickup address, Google Maps pin, opening hours, and WhatsApp order number.",
      assetType: "content",
      dueDate: subtractDaysIso(deliveryDateIso, 7),
      requiredBefore: "Before footer & contact setup",
      received: false,
    },
  ];

  const contentOpt = byKey.get("content_ownership")?.selectedOptionId;
  if (contentOpt !== "copy_and_polish") {
    assets.push({
      projectId,
      title: "Product Photography Folder",
      description: "Clean, well-lit photos of your top items uploaded to Google Drive (no WhatsApp compression if possible).",
      assetType: "content",
      dueDate: subtractDaysIso(deliveryDateIso, 7),
      requiredBefore: "Before storefront polish & QA",
      received: false,
    });
  }

  const payOpt = byKey.get("payment_gateway")?.selectedOptionId;
  if (payOpt === "razorpay_upi") {
    assets.push({
      projectId,
      title: "Razorpay Account & Business KYC",
      description: "Active Razorpay merchant keys (Test + Live) and bank/GST/PAN KYC approval so live payments work.",
      assetType: "access",
      dueDate: subtractDaysIso(deliveryDateIso, 6),
      requiredBefore: "Before live payment activation",
      received: false,
    });
    assets.push({
      projectId,
      title: "Privacy, Terms & Refund Policy Details",
      description: "Confirm legal business name, support email, and cancellation cutoff window.",
      assetType: "legal",
      dueDate: subtractDaysIso(deliveryDateIso, 5),
      requiredBefore: "Required for payment gateway approval",
      received: false,
    });
  }

  if (byKey.get("admin_cms")?.selectedOptionId === "dev_or_sheet") {
    assets.push({
      projectId,
      title: "Google Account for Menu Sheet",
      description: "Email to share editing ownership of the live product/price Google Sheet.",
      assetType: "access",
      dueDate: subtractDaysIso(deliveryDateIso, 5),
      requiredBefore: "Before menu sync handoff",
      received: false,
    });
  }

  return assets;
}
