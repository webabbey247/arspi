import "server-only"

/** Cloudmersive's advanced virus scan: signature scanning plus content checks
 *  (macros, executables, scripts, password protection, files that aren't
 *  what their extension claims). https://api.cloudmersive.com/docs/virus.asp */

const ENDPOINT = "https://api.cloudmersive.com/virus/scan/file/advanced"

/** What a given kind of upload may contain. Everything else is blocked. */
export type ScanPolicy = {
  /** Source files (.py, .js…). Off except where code is legitimate work. */
  allowScripts?: boolean
  /** Office files with embedded objects (e.g. a chart in a slide deck). */
  allowEmbeddedObjects?: boolean
  /** Comma-separated extensions the file must verifiably be, e.g. ".pdf,.docx". */
  restrictFileTypes?: string
}

export type ScanVerdict = { clean: boolean; threats: string[] }

type AdvancedResult = {
  CleanResult: boolean
  FoundViruses?: { FileName?: string; VirusName?: string }[] | null
} & Partial<Record<FlagField, boolean>>

/** Response flags worth recording, with a readable reason for each. */
const FLAGS = {
  ContainsExecutable:              "executable code",
  ContainsInvalidFile:             "not a valid file of its type",
  ContainsScript:                  "script",
  ContainsPasswordProtectedFile:   "password protected",
  ContainsRestrictedFileFormat:    "file type not allowed",
  ContainsMacros:                  "macros",
  ContainsXmlExternalEntities:     "XML external entities",
  ContainsInsecureDeserialization: "insecure deserialization",
  ContainsHtml:                    "HTML",
  ContainsUnsafeArchive:           "unsafe archive",
  ContainsOleEmbeddedObject:       "embedded object",
  ContainsUnwantedAction:          "runs actions when opened",
} as const
type FlagField = keyof typeof FLAGS

export function scannerConfigured(): boolean {
  return !!process.env.CLOUDMERSIVE_API_KEY
}

/** Scans one file. Throws if the scanner can't be reached or answers with an
 *  error — the caller decides what an unscanned file means. */
export async function scanFile(bytes: Blob, fileName: string, policy: ScanPolicy): Promise<ScanVerdict> {
  const apiKey = process.env.CLOUDMERSIVE_API_KEY
  if (!apiKey) throw new Error("CLOUDMERSIVE_API_KEY is not set")

  const body = new FormData()
  body.append("inputFile", bytes, fileName)

  const no = "false"
  const headers: Record<string, string> = {
    Apikey:                       apiKey,
    fileName,
    allowExecutables:             no,
    allowInvalidFiles:            no,
    allowScripts:                 String(!!policy.allowScripts),
    allowPasswordProtectedFiles:  no,
    allowMacros:                  no,
    allowXmlExternalEntities:     no,
    allowInsecureDeserialization: no,
    allowHtml:                    no,
    allowUnsafeArchives:          no,
    allowOleEmbeddedObject:       String(!!policy.allowEmbeddedObjects),
    allowUnwantedAction:          no,
    ...(policy.restrictFileTypes && { restrictFileTypes: policy.restrictFileTypes }),
  }

  const res = await fetch(ENDPOINT, { method: "POST", headers, body, signal: AbortSignal.timeout(90_000) })
  if (!res.ok) throw new Error(`Cloudmersive responded ${res.status}: ${(await res.text()).slice(0, 200)}`)
  const result = (await res.json()) as AdvancedResult

  const threats = [
    ...(result.FoundViruses ?? []).map(v => v.VirusName || "virus"),
    ...(Object.keys(FLAGS) as FlagField[]).filter(f => result[f]).map(f => FLAGS[f]),
  ]
  return { clean: result.CleanResult === true, threats }
}
