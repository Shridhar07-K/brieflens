import { ProjectRecord } from "./types";

const STORAGE_KEY = "brieflens_projects_v1";

export function loadProjects(): ProjectRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveProjects(projects: ProjectRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function upsertProject(project: ProjectRecord): ProjectRecord[] {
  const existing = loadProjects();
  const idx = existing.findIndex((p) => p.id === project.id);
  const updated =
    idx >= 0
      ? existing.map((p) => (p.id === project.id ? project : p))
      : [project, ...existing];
  updated.sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
  saveProjects(updated);
  return updated;
}

export function deleteProject(id: string): ProjectRecord[] {
  const remaining = loadProjects().filter((p) => p.id !== id);
  saveProjects(remaining);
  return remaining;
}
