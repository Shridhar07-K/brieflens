import { NextResponse } from "next/server";
import { z } from "zod";
import { createSession, registerUser, sanitizeUser } from "@/lib/auth";

const RegisterSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6).max(120),
  currency: z.enum(["INR", "USD", "EUR", "GBP"]).optional(),
  hourlyRate: z.number().int().positive().max(100000).optional(),
});

export async function POST(req: Request) {
  try {
    const parsed = RegisterSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please complete all fields (password min 6 chars)." },
        { status: 400 }
      );
    }

    const { user, error } = registerUser(parsed.data);
    if (error || !user) {
      return NextResponse.json({ error: error || "Could not create account" }, { status: 409 });
    }

    await createSession(user.id);
    return NextResponse.json({ user: sanitizeUser(user) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed" },
      { status: 500 }
    );
  }
}
