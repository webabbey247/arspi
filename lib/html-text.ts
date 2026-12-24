/** Rich text to plain words: line breaks for block ends, markup removed,
 *  common entities decoded. Client-safe. */
export function htmlToText(v: unknown): string {
  if (v === null || v === undefined) return ""
  if (typeof v !== "string") return typeof v === "object" ? JSON.stringify(v) : String(v)
  return v
    .replace(/<\/(p|div|h[1-6]|li|blockquote|tr)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim()
}
