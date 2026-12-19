import Image from "next/image"
import type { PublicTeamCategory } from "@/services/team.service"
import { CARD_GRID } from "./layout"
import MemberBio from "./MemberBio"

function Initials({ name }: { name: string }) {
  const text = name.split(" ").map(p => p[0]).slice(0, 2).join("").toUpperCase() || "?"
  return (
    <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#0474C4]/20 to-[#0474C4]/5">
      <span className="font-heading text-[1.75rem] sm:text-[2rem] md:text-[2.5rem] font-semibold text-[#0474C4]/70 select-none">
        {text}
      </span>
    </div>
  )
}

export default function MemberGrid({ members, photoClass }: {
  members:    PublicTeamCategory["members"]
  /** Width of each photo within its card. */
  photoClass: string
}) {
  // Photos are optional. When nobody in the category has one, leave the
  // picture boxes out altogether.
  const showPhotos = members.some(m => m.coverImage)
  return (
    <div className={CARD_GRID}>
      {members.map(m => (
        <div key={m.id} className="min-w-0">
          {showPhotos && (
            <div className={`relative ${photoClass} aspect-square overflow-hidden bg-[#e8e8e8] mb-4`}>
              {m.coverImage ? (
                <Image
                  src={m.coverImage}
                  alt={m.name}
                  fill
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                  className="object-cover object-top"
                />
              ) : (
                <Initials name={m.name} />
              )}
            </div>
          )}
          <h3 className="font-heading text-[1.02rem] font-normal text-[#071639] leading-[1.35]">
            {m.name}
          </h3>
          <p className="text-[0.75rem] text-[#777] font-light mt-1 leading-relaxed">
            {m.position}
          </p>
          <MemberBio name={m.name} description={m.description} />
        </div>
      ))}
    </div>
  )
}
