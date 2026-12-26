import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Email Verification",
  description:
    "Email verification required to access your programs, certificates, and dashboard.",
};

export default function EmailVerificationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
