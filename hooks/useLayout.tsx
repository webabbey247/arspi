import { Footer } from "@/components/layout/Footer";
import { Navbar } from "@/components/layout/Navbar";
import React, { ComponentType } from "react";

/** Public site chrome: navbar, page, footer. Use directly in layout files. */
export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-col items-start justify-start min-h-screen w-full relative">
      <Navbar />
      {children}
      <Footer />
    </main>
  );
}

const withLayout = <P extends object>(WrappedComponent: ComponentType<P>) => {
  const LayoutComponent = (props: P) => (
    <SiteShell>
      <WrappedComponent {...props} />
    </SiteShell>
  );

  return LayoutComponent;
};

export default withLayout;
