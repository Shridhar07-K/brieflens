import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser, sanitizeUser } from "@/lib/auth";
import { getStorageMode, mutateDB } from "@/lib/db/store";
import { getActiveLLMMode } from "@/lib/llm/provider";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null, storageMode: getStorageMode(), llmMode: getActiveLLMMode() });
  }
  return NextResponse.json({
    user: sanitizeUser(user),
    storageMode: getStorageMode(),
    llmMode: getActiveLLMMode(),
  });
}

const UpdateProfileSchema = z.object({
  name: z.string().min(2).max(80).optional(),
  currency: z.enum(["INR", "USD", "EUR", "GBP"]).optional(),
  hourlyRate: z.number().int().min(100).max(100000).optional(),
  hoursPerDay: z.number().int().min(1).max(16).optional(),
  workDays: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(),
  availableFrom: z.string().optional(),
  defaultTaxPct: z.number().min(0).max(35).optional(),
  defaultContingencyPct: z.number().min(0).max(50).optional(),
  defaultMilestonePreset: z.enum(["50_50", "40_30_30", "30_40_30", "100_upfront"]).optional(),
  whatsappNumber: z.string().max(24).optional(),
});

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const parsed = UpdateProfileSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid developer settings" }, { status: 400 });
  }

  const updated = mutateDB((db) => {
    const target = db.users.find((u) => u.id === user.id);
    if (!target) return null;
    if (parsed.data.name !== undefined) target.name = parsed.data.name;
    if (parsed.data.currency !== undefined) target.currency = parsed.data.currency;
    if (parsed.data.hourlyRate !== undefined) target.hourlyRate = parsed.data.hourlyRate;
    if (parsed.data.hoursPerDay !== undefined) target.hoursPerDay = parsed.data.hoursPerDay;
    if (parsed.data.workDays !== undefined) target.workDays = parsed.data.workDays;
    if (parsed.data.availableFrom !== undefined) target.availableFrom = parsed.data.availableFrom;
    if (parsed.data.defaultTaxPct !== undefined) target.defaultTaxPct = parsed.data.defaultTaxPct;
    if (parsed.data.defaultContingencyPct !== undefined) {
      target.defaultContingencyPct = parsed.data.defaultContingencyPct;
    }
    if (parsed.data.defaultMilestonePreset !== undefined) {
      target.defaultMilestonePreset = parsed.data.defaultMilestonePreset;
    }
    if (parsed.data.whatsappNumber !== undefined) {
      target.whatsappNumber = parsed.data.whatsappNumber.trim() || undefined;
    }
    target.updatedAt = new Date().toISOString();
    return target;
  });

  if (!updated) return NextResponse.json({ error: "User not found" }, { status: 404 });
  return NextResponse.json({ user: sanitizeUser(updated) });
}
