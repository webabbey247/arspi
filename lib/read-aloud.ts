/** Turns a rendered lesson into the passages the Listen player speaks.
 *  Client-only (reads the DOM). */

/** One passage per block of prose; lists and tables are read item by item. */
const PASSAGE = "h1, h2, h3, h4, h5, h6, p, li, blockquote, td, th, figcaption"

/** Controls, forms and media are not read; nor is anything marked
 *  data-no-listen (e.g. the player itself). */
const SKIP = "button, input, select, textarea, form, video, audio, iframe, svg, [data-no-listen], [aria-hidden=true]"

/** The longest piece handed to the voice at once: some browsers stop a
 *  long utterance partway through. */
const MAX_CHARS = 220

export type Passage = { el: HTMLElement; text: string }

export function lessonPassages(root: HTMLElement): Passage[] {
  return [...root.querySelectorAll<HTMLElement>(PASSAGE)]
    // A <p> inside an <li> would otherwise be read twice.
    .filter(el => !el.closest(SKIP) && !el.parentElement?.closest(PASSAGE))
    .map(el => ({ el, text: el.innerText.replace(/\s+/g, " ").trim() }))
    .filter(p => p.text.length > 0)
}

/** A passage split at sentence ends (then at spaces) into speakable pieces. */
export function speakableChunks(text: string): string[] {
  const sentences = text.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) ?? [text]
  const out: string[] = []
  let cur = ""
  for (const s of sentences) {
    if ((cur + s).length <= MAX_CHARS) { cur += s; continue }
    if (cur) out.push(cur.trim())
    cur = ""
    let rest = s
    while (rest.length > MAX_CHARS) {
      const cut = rest.lastIndexOf(" ", MAX_CHARS)
      const at = cut > 0 ? cut : MAX_CHARS
      out.push(rest.slice(0, at).trim())
      rest = rest.slice(at)
    }
    cur = rest
  }
  if (cur.trim()) out.push(cur.trim())
  return out
}

/** The best English voice on this device: a local en-US one if there is one. */
export function pickVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const en = voices.filter(v => v.lang.toLowerCase().startsWith("en"))
  return en.find(v => v.lang === "en-US" && v.localService)
    ?? en.find(v => v.lang === "en-US")
    ?? en[0] ?? null
}
