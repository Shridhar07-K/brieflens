import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { mutateDB, newId, readDB } from "@/lib/db/store";
import { evaluateScopeChange, hydrateProject } from "@/lib/service";

const CheckScopeSchema = z.object({
  newMessage: z.string().min(5, "Please paste the new client request."),
});

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const db = readDB();
  const project = db.projects.find((p) => p.id === id);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (project.ownerId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const parsed = CheckScopeSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid message" },
        { status: 400 }
      );
    }
    const changeRequest = await evaluateScopeChange({
      projectId: id,
      developer: user,
      newMessage: parsed.data.newMessage,
    });
    return NextResponse.json({ changeRequest, project: hydrateProject(id, user) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Scope check failed" },
      { status: 500 }
    );
  }
}

const DecideSchema = z.object({
  changeRequestId: z.string(),
  status: z.enum(["approved", "declined", "pending"]),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const db = readDB();
  const project = db.projects.find((p) => p.id === id);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (project.ownerId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = DecideSchema.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid decision" }, { status: 400 });

  mutateDB((state) => {
    const sc = state.scopeChanges.find(
      (x) => x.projectId === id && x.id === parsed.data.changeRequestId
    );
    if (!sc) return;
    sc.status = parsed.data.status;
    sc.decidedBy = user.name;
    sc.decidedAt = new Date().toISOString();
    if (!Array.isArray(state.activityEvents)) state.activityEvents = [];
    state.activityEvents.push({
      id: newId("act"),
      projectId: id,
      kind: "scope_decided",
      actor: user.name,
      message: `Marked change request "${sc.title}" as ${parsed.data.status.toUpperCase()}.`,
      createdAt: sc.decidedAt,
    });
  });

  return NextResponse.json({ project: hydrateProject(id, user) });
}
