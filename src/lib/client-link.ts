import { readDB } from "./db/store";

export function findValidSharedProject(token: string) {
  const db = readDB();
  const project = db.projects.find((p) => p.shareToken === token);
  if (!project) return { error: "Invalid or revoked link.", status: 404 as const };
  if (
    project.shareExpiresAt &&
    new Date(project.shareExpiresAt).getTime() < Date.now()
  ) {
    return {
      error: "This client link has expired. Ask your developer for a new one.",
      status: 410 as const,
    };
  }
  const dev = db.users.find((u) => u.id === project.ownerId);
  if (!dev) return { error: "Developer account not found.", status: 404 as const };
  return { project, developer: dev };
}
