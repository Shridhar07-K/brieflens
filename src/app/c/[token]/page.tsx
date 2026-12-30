import { ClientPortal } from "@/components/ClientPortal";

export default async function ClientSharePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <ClientPortal token={token} />;
}
