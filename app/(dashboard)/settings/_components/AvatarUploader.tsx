import { useState } from "react"
import Image from "next/image"
import { toast } from "sonner"
import { useImageUpload } from "@/hooks/useImageUpload"
import { patchProfile } from "./patchProfile"

/** The profile photo: current URL, upload (saved as soon as it lands) and
 *  removal. Render `input` once; any button may call `pick`. */
export function useAvatar(initial: string | null) {
  const [avatar, setAvatar] = useState<string | null>(initial)

  const { uploading, pick, input } = useImageUpload(async url => {
    setAvatar(url)
    if (await patchProfile({ avatar: url }, "Could not save avatar.")) {
      toast.success("Profile photo updated.")
    }
  })

  async function remove() {
    setAvatar(null)
    if (await patchProfile({ avatar: null }, "Could not remove avatar.")) {
      toast.success("Profile photo removed.")
    }
  }

  return { avatar, uploading, pick, input, remove }
}

export type AvatarApi = ReturnType<typeof useAvatar>

/** Round preview with upload / remove buttons, for the learner profile card. */
export function AvatarUploader({ avatar: { avatar, uploading, pick, remove }, initials }: {
  avatar:   AvatarApi
  initials: string | undefined
}) {
  return (
    <div className="flex items-center gap-4 flex-wrap pb-4 border-b border-[#F0EFFA]">
      <div className="relative w-20 h-20 rounded-full overflow-hidden border border-[#DFE2ED] bg-[#F5F6FB] shrink-0">
        {avatar ? (
          <Image src={avatar} alt="Avatar" fill className="object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center font-heading text-[1.25rem] font-semibold text-[#6655DF]">
            {initials}
          </div>
        )}
      </div>
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={pick}
            disabled={uploading}
            className="px-3 py-1.5 rounded-[10px] text-[12px] font-semibold bg-[#6655DF] text-white hover:bg-[#2C2368] disabled:opacity-50 cursor-pointer transition-colors"
          >
            {uploading ? "Uploading…" : avatar ? "Replace photo" : "Upload photo"}
          </button>
          {avatar && (
            <button
              type="button"
              onClick={remove}
              className="px-3 py-1.5 rounded-[10px] text-[12px] font-semibold border border-[#DFE2ED] text-[#69708A] hover:border-red-300 hover:text-red-600 cursor-pointer transition-colors"
            >
              Remove
            </button>
          )}
        </div>
        <p className="text-[11px] text-[#8A90A6]">JPG, PNG or WEBP. Max 4 MB.</p>
      </div>
    </div>
  )
}
