import type { Metadata } from "next"
import { notFound } from "next/navigation"
import withLayout from "@/hooks/useLayout"
import RichTextView from "@/components/ui/RichTextView"
import { isPolicySlug, POLICY_PAGES } from "@/lib/policies"
import { getPolicy } from "@/services/policy.service"
import { getPublicContactDetails } from "@/lib/public-data"

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const page = POLICY_PAGES.find(p => p.slug === slug)
  return page ? { title: page.title } : {}
}

/** A site policy, as an administrator last saved it (Settings → Policies). */
async function PolicyPage({ params }: Props) {
  const { slug } = await params
  if (!isPolicySlug(slug)) notFound()
  const [policy, contact] = await Promise.all([getPolicy(slug), getPublicContactDetails().catch(() => null)])

  return (
    <article className="w-full bg-white px-4 sm:px-6 md:px-10 lg:px-16 xl:px-20 pt-32 sm:pt-36 pb-16 sm:pb-20">
      <div className="max-w-3xl">
        <p className="font-body text-[0.75rem] tracking-[0.07em] uppercase font-medium text-[#0474C4] mb-3">Policies</p>
        <h1 className="font-heading text-[clamp(1.875rem,4vw,2.75rem)] leading-[1.15] text-[#071639] mb-3">{policy.title}</h1>
        {policy.updatedAt && policy.body && (
          <p className="font-body text-[0.875rem] text-slate-500 mb-8">
            Version {policy.version}, last updated {policy.updatedAt.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric" })}
          </p>
        )}
        {policy.body ? (
          <RichTextView value={policy.body} className="font-body text-[1rem] leading-[1.75] text-slate-700" />
        ) : (
          <p className="font-body text-[1rem] leading-[1.75] text-slate-600 mt-6">
            This policy is being finalized.{" "}
            {contact?.contactEmail
              ? <>For any question in the meantime, email <a href={`mailto:${contact.contactEmail}`} className="text-[#0474C4] underline">{contact.contactEmail}</a>.</>
              : "For any question in the meantime, please contact us."}
          </p>
        )}
      </div>
    </article>
  )
}

export default withLayout(PolicyPage)
