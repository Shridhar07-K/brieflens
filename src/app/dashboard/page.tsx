import { redirect } from "next/navigation";
import { getSessionUser, sanitizeUser } from "@/lib/auth";
import { getStorageMode } from "@/lib/db/store";
import { getActiveLLMMode } from "@/lib/llm/provider";
import { listProjectsForUser } from "@/lib/service";
import { DashboardClient } from "@/components/DashboardClient";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const projects = listProjectsForUser(user.id);
  return (
    <DashboardClient
      initialUser={sanitizeUser(user)}
      initialProjects={projects}
      storageMode={getStorageMode()}
      llmMode={getActiveLLMMode()}
    />
  );
}
