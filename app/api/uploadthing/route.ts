import { createRouteHandler } from "uploadthing/next"
import { ourFileRouter } from "@/lib/uploadthing"

// Documents and project files are malware-scanned before the upload
// completes (services/file-scan.service.ts); large files need the headroom.
export const maxDuration = 120

export const { GET, POST } = createRouteHandler({
  router: ourFileRouter,
})
