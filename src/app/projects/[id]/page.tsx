import { notFound, redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { readDB } from "@/lib/db/store";
import { hydrateProject } from "@/lib/service";
import { ProjectWorkspace } from "@/components/ProjectWorkspace";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const { id } = await params;
  const db = readDB();
  const raw = db.projects.find((p) => p.id === id);
  if (!raw) notFound();
  if (raw.ownerId !== user.id) {
    redirect("/dashboard");
  }

  const project = hydrateProject(id, user);
  if (!project) notFound();

  return <ProjectWorkspace initialProject={project} />;
}
