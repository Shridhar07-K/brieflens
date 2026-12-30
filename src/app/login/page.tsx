import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { LoginView } from "@/components/LoginView";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  return <LoginView />;
}
