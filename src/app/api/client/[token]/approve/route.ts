import { NextResponse } from "next/server";
import { z } from "zod";
import { lockApprovalSnapshot } from "@/lib/service";
import { findValidSharedProject } from "@/lib/client-link";

const ApproveSchema = z.object({
  approvedBy: z.string().min(2, "Please enter your full name to approve.").max(100),
  approvedEmail: z.string().email().optional().or(z.literal("")),
  clientNote: z.string().max(600).optional(),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token } = await context.params;
  const found = findValidSharedProject(token);
  if ("error" in found) {
    return NextResponse.json({ error: found.error }, { status: found.status });
  }

  const parsed = ApproveSchema.safeParse(await req.json());
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Please enter your name." },
      { status: 400 }
    );
  }

  const result = lockApprovalSnapshot({
    projectId: found.project.id,
    approvedBy: parsed.data.approvedBy,
    approvedEmail: parsed.data.approvedEmail || undefined,
    clientNote: parsed.data.clientNote || undefined,
  });

  if (result.error || !result.version) {
    return NextResponse.json(
      { error: result.error || "Could not lock approval snapshot." },
      { status: 409 }
    );
  }

  return NextResponse.json({ version: result.version }, { status: 201 });
}
