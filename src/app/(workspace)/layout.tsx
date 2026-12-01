import { AppShell } from "@/components/AppShell";
import { getWorkspaceContext } from "@/lib/auth-server";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile, outlet } = await getWorkspaceContext();

  return (
    <AppShell profile={profile} outlet={outlet}>
      {children}
    </AppShell>
  );
}
