import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { ROLE_HOME } from "@/lib/roles"

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in to access your programmes, certificates, and dashboard.",
};

export default async function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (session) {
    redirect(ROLE_HOME[session.role] ?? "/student");
  }

  return <>{children}</>;
}
