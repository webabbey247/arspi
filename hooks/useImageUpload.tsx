"use client"

import { useRef, useState } from "react"
import { toast } from "sonner"
import { useUploadThing } from "@/lib/uploadthing-client"

/** Pick an image and upload it to UploadThing. Render `input` anywhere in the
 *  component and call `pick()` from a button; `onUploaded` gets the URL.
 *  A failed upload shows a toast rather than failing silently. */
export function useImageUpload(onUploaded: (url: string) => void) {
  const [uploading, setUploading] = useState(false)
  const { startUpload } = useUploadThing("imageUploader")
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setUploading(true)
    try {
      const res = await startUpload([file])
      const url = res?.[0]?.url
      if (url) onUploaded(url)
      else toast.error("The image didn't upload. Please try again.")
    } catch {
      toast.error("The image didn't upload. Please try again.")
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  const input = <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
  return { uploading, pick: () => inputRef.current?.click(), input }
}
