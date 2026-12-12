import { SiteShell } from "@/hooks/useLayout"

export default function VerifyLayout({ children }: { children: React.ReactNode }) {
  return (
    <SiteShell>
      <section className="w-full bg-[#F5F8FC] px-4 md:px-16 py-14 md:py-20 border-t border-[#e8e8e8]">
        <div className="max-w-2xl mx-auto flex flex-col gap-8">{children}</div>
      </section>
    </SiteShell>
  )
}
