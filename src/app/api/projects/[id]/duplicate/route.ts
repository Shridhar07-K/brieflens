import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { duplicateProject } from "@/lib/service";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await context.params;
  const project = duplicateProject({ projectId: id, developer: user });
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  return NextResponse.json({ project }, { status: 201 });
}
