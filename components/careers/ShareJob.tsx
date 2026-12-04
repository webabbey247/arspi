"use client"

import * as React from "react"
import { Popover } from "radix-ui"
import { Check, Ellipsis, Link as LinkIcon, Mail, Send, Share2 } from "lucide-react"
import { cn } from "@/lib/utils"

const brand = (d: string) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4" aria-hidden><path d={d} /></svg>
)

const ICONS = {
  linkedin: brand("M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.063 2.063 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"),
  facebook: brand("M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073"),
  x:        brand("M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"),
  whatsapp: brand("M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"),
  instagram: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="w-4 h-4" aria-hidden>
      <rect x="2" y="2" width="20" height="20" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" />
    </svg>
  ),
}

const itemCls = "flex items-center gap-2.5 h-11 px-3 rounded font-body text-[0.8125rem] font-medium text-slate-600 hover:bg-[#0474C4]/8 hover:text-[#0474C4] transition-colors cursor-pointer text-left"

/** "Share" button for one job posting. Always shares that posting's own page. */
export default function ShareJob({ slug, title, className, align = "end" }: {
  slug: string; title: string; className?: string; align?: "start" | "end"
}) {
  return (
    <Popover.Root>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`Share ${title}`}
          className={cn("inline-flex items-center justify-center gap-1.5 font-body text-[0.75rem] sm:text-[0.8125rem] tracking-[0.02em] font-medium px-4 py-2 rounded border transition-colors cursor-pointer", className)}
        >
          <Share2 className="h-3.5 w-3.5" /> Share
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align={align}
          sideOffset={6}
          collisionPadding={16}
          aria-label={`Share ${title}`}
          className="z-[60] w-72 max-w-[calc(100vw-2rem)] rounded border border-[#0474C4]/15 bg-white p-2 shadow-xl outline-none"
        >
          <ShareMenu slug={slug} title={title} />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}

/** Only mounted while the menu is open, so it can read `window` directly. */
function ShareMenu({ slug, title }: { slug: string; title: string }) {
  const [notice, setNotice] = React.useState<"copied" | "instagram" | "failed" | null>(null)

  const url  = `${window.location.origin}/careers/${slug}`
  const text = `${title} at ARPS Institute`
  const u = encodeURIComponent(url)
  const t = encodeURIComponent(text)

  const links = [
    { name: "LinkedIn", icon: ICONS.linkedin, href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}` },
    { name: "Facebook", icon: ICONS.facebook, href: `https://www.facebook.com/sharer/sharer.php?u=${u}` },
    { name: "X",        icon: ICONS.x,        href: `https://twitter.com/intent/tweet?text=${t}&url=${u}` },
    { name: "WhatsApp", icon: ICONS.whatsapp, href: `https://wa.me/?text=${t}%20${u}` },
    { name: "Telegram", icon: <Send className="w-4 h-4" />, href: `https://t.me/share/url?url=${u}&text=${t}` },
    { name: "Email",    icon: <Mail className="w-4 h-4" />, href: `mailto:?subject=${t}&body=${t}%0A%0A${u}` },
  ]

  async function copy(then: "copied" | "instagram") {
    try {
      await navigator.clipboard.writeText(url)
      setNotice(then)
    } catch {
      setNotice("failed")
    }
  }

  return (
    <>
      <div className="grid grid-cols-2 gap-0.5">
        {links.map(l => (
          <a
            key={l.name}
            href={l.href}
            // A mailto: in a new tab leaves a blank tab behind.
            {...(l.name !== "Email" && { target: "_blank", rel: "noopener noreferrer" })}
            className={itemCls}
          >
            {l.icon} {l.name}
          </a>
        ))}
        {/* Instagram has no web link for sharing a URL, so copy it to paste. */}
        <button type="button" onClick={() => copy("instagram")} className={itemCls}>
          {ICONS.instagram} Instagram
        </button>
        <button type="button" onClick={() => copy("copied")} className={itemCls}>
          {notice === "copied" ? <Check className="w-4 h-4" /> : <LinkIcon className="w-4 h-4" />}
          {notice === "copied" ? "Link copied" : "Copy link"}
        </button>
        {/* The device's own share sheet: every other installed app. */}
        {"share" in navigator && (
          <button
            type="button"
            onClick={() => { navigator.share({ title: text, url }).catch(() => { /* dismissed */ }) }}
            className={cn(itemCls, "col-span-2")}
          >
            <Ellipsis className="w-4 h-4" /> More apps
          </button>
        )}
      </div>
      <div role="status">
        {notice === "instagram" && (
          <p className="px-3 py-2 font-body text-[0.75rem] leading-normal text-slate-500">
            Link copied. Paste it into an Instagram message, story or bio.{" "}
            <a href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer" className="font-medium text-[#0474C4] underline underline-offset-2">Open Instagram</a>
          </p>
        )}
        {notice === "failed" && (
          <p className="px-3 py-2 font-body text-[0.75rem] leading-normal text-slate-500 break-all select-all">{url}</p>
        )}
      </div>
    </>
  )
}
