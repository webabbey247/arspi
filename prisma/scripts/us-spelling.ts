/**
 * One-off: move stored content to US spelling (program, enrollment,
 * organization, visualization, ...), as the client asked.
 *
 *   npx tsx --env-file=.env.local prisma/scripts/us-spelling.ts <report.txt>          # dry run
 *   npx tsx --env-file=.env.local prisma/scripts/us-spelling.ts <report.txt> --apply  # write
 *
 * The dry run changes nothing: it writes every change it would make to the
 * report. --apply writes the changes in one transaction and saves the old
 * values next to the report (<report>.backup.json) first.
 *
 * Only words in text are changed: never JSON keys, anything inside an HTML
 * tag (href, src, ...), URLs, email addresses, slugs or type codes, and
 * never the official names in PROTECTED.
 */
import fs from "fs"
import { db } from "@/lib/db"

// Columns holding readable content (slug and type columns are left out on purpose).
const COLUMNS: Record<string, string[]> = {
  career_departments: ["name"],
  careers:            ["title", "department", "description", "benefits", "requirements", "responsibilities"],
  courses:            ["title", "tagline", "excerpt", "overview", "outlineIntro", "welcomeNote", "curriculum", "faqs",
                       "learningObjectives", "targetAudience", "whatIsIncluded", "facilitators"],
  facilitators:       ["title", "credentials", "bio"],
  insights:           ["title", "excerpt", "body"],
  notifications:      ["title", "body"],
  program_revisions:  ["content", "baseContent"],
  projects:           ["excerpt", "challenge", "approach", "outcome", "challengeExcerpt", "approachExcerpt", "outcomeExcerpt"],
  rubrics:            ["title"],
  rubric_versions:    ["title", "description", "criteria"],
  workshops:          ["title", "description"],
}

/** Official names keep their own spelling. */
const PROTECTED = [
  "United Nations Development Programme", "UN Development Programme", "World Food Programme",
  "United Nations Environment Programme", "UN Environment Programme", "Joint United Nations Programme",
  "Expanded Programme on Immunization", "Expanded Programme on Immunisation",
  "Organisation for Economic Co-operation and Development", "Organisation for Economic Cooperation and Development",
  "International Labour Organization", "International Labour Office", "Labour Party",
  "Productive Safety Net Programme", "Hunger Safety Net Programme", "Pacific Regional Environment Programme",
  "Special Programme for Research", "Programme for International Student Assessment", "Delta Programme",
  "Lima Work Programme", "Erasmus Programme", "Endangered Archives Programme", "Critical Appraisal Skills Programme",
  "Behavioural Insights Team",
]

/** Name patterns, matched with their capitals: a capitalised "Centre" is an
 *  institution's name ("Stockholm Resilience Centre"), as is "Organisation
 *  for/of ..." and "Labour" before a capitalised word ("Labour Party"). */
const NAME_PATTERNS = ["\\bCentres?\\b", "\\bOrganisations? (?:for|of) [A-Z][\\w-]*", "\\bLabour(?= [A-Z])"]

// UK → US. Stems take the usual -ise/-isation endings.
const ISE_STEMS = [
  "organ", "visual", "recogn", "priorit", "optim", "custom", "summar", "categor", "personal", "special",
  "minim", "maxim", "util", "emphas", "real", "final", "author", "standard", "mobil", "apolog", "critic",
  "familiar", "contextual", "conceptual", "operational", "harmon", "institutional", "democrat", "decolon",
  "marginal", "synthes", "theor", "global", "central", "decentral", "monet", "digit", "incentiv", "stabil",
  "legitim", "sensit", "normal", "internal", "character", "general", "hypothes", "memor", "capital",
  "modern", "industrial", "commercial", "jeopard", "polar", "revolution", "symbol", "util", "vandal",
]
const ISE = new RegExp(`\\b(${ISE_STEMS.join("|")})is(e|es|ed|ing|er|ers|able|ation|ations|ational)\\b`, "gi")
const WORDS: [RegExp, string][] = [
  [/\bprogramme(s?)\b/gi, "program$1"],
  [/\benrolment(s?)\b/gi, "enrollment$1"],
  [/\benrol(s?)\b/gi, "enroll$1"],
  // Not "analyses": it is also the plural of "analysis", the same in US English.
  [/\banalys(e|ed|ing)\b/gi, "analyz$1"],
  [/\bcolour(s|ed|ful|ing)?\b/gi, "color$1"],
  [/\bbehaviour(s|al|ally)?\b/gi, "behavior$1"],
  [/\bcentre(s?)\b/gi, "center$1"],
  [/\bcentred\b/gi, "centered"],
  [/\bcatalogue(s?)\b/gi, "catalog$1"],
  [/\blicence(s?)\b/gi, "license$1"],
  [/\bfavourite(s?)\b/gi, "favorite$1"],
  [/\bhonour(s|ed|ing)?\b/gi, "honor$1"],
  [/\blabour\b/gi, "labor"],
  [/\bmodelling\b/gi, "modeling"],
  [/\bmodelled\b/gi, "modeled"],
  [/\bcancelled\b/gi, "canceled"],
  [/\btravelled\b/gi, "traveled"],
  [/\bdefence\b/gi, "defense"],
  [/\bjudgement(s?)\b/gi, "judgment$1"],
  [/\bageing\b/gi, "aging"],
  [/\bfulfil(s?)\b/gi, "fulfill$1"],
  [/\bfulfilment\b/gi, "fulfillment"],
]

/** Keep the case of the original: "Programme" → "Program", "PROGRAMME" → "PROGRAM". */
function matchCase(from: string, to: string): string {
  if (from === from.toUpperCase()) return to.toUpperCase()
  if (from[0] === from[0].toUpperCase()) return to[0].toUpperCase() + to.slice(1)
  return to
}

function usWords(text: string): string {
  let out = text.replace(ISE, (m, stem: string, end: string) =>
    matchCase(m, `${stem}iz${end}`.toLowerCase()))
  for (const [rx, rep] of WORDS) out = out.replace(rx, m => matchCase(m, m.toLowerCase().replace(new RegExp(rx.source, "i"), rep)))
  return out
}

/** Splits off what must never change (tags, URLs, emails, official names) and
 *  converts only the rest. */
const SKIP = new RegExp(
  [ "<[^>]*>", "[Hh][Tt][Tt][Pp][Ss]?://\\S+", "[Ww][Ww][Ww]\\.\\S+", "[\\w.+-]+@[\\w-]+\\.[\\w.]+",
    ...PROTECTED.map(p => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")), ...NAME_PATTERNS ].join("|"),
  "g", // case-sensitive: the name patterns rely on capitals
)
/** A link's text that reads as the title of a published work: Title Case with
 *  four or more words, or a colon ("Utilising E-Portfolios and Videos to ...").
 *  Short topic links ("stakeholder analysis") are ordinary words. */
function isWorkTitle(text: string): boolean {
  const words = text.trim().split(/\s+/).filter(w => /^[A-Za-z]/.test(w) && w.length > 3)
  const capitalised = words.filter(w => /^[A-Z]/.test(w)).length
  return /:\s/.test(text) || (words.length >= 4 && capitalised / words.length >= 0.6)
}

/** External links whose text is a work's title stay exactly as written. */
const TITLED_LINK = /<a\s[^>]*href=\\?"https?:[^>]*>([^<]*)<\/a>/g
function convertSegment(text: string): string {
  let out = "", last = 0
  for (const m of text.matchAll(TITLED_LINK)) {
    if (!isWorkTitle(m[1])) continue
    out += convertPlain(text.slice(last, m.index)) + m[0]
    last = m.index! + m[0].length
  }
  return out + convertPlain(text.slice(last))
}

function convertPlain(text: string): string {
  let out = "", last = 0
  for (const m of text.matchAll(SKIP)) {
    out += usWords(text.slice(last, m.index)) + m[0]
    last = m.index! + m[0].length
  }
  return out + usWords(text.slice(last))
}

/** A reference-list entry ("Author, A. (2020). Title ...", or one with a DOI):
 *  the cited work's title is the author's own spelling, so it stays. */
const CITATION = /\(\d{4}[a-z]?(,[^)]{0,30})?\)\.|\bdoi\b|doi\.org|\bRetrieved from\b/i

/** Converts paragraph by paragraph, leaving citation paragraphs alone. */
export function convert(text: string): string {
  return text
    .split(/(<\/?(?:p|li|div|h[1-6]|blockquote|br)\b[^>]*>|\n)/i)
    .map(part => (CITATION.test(part) ? part : convertSegment(part)))
    .join("")
}

/** Every string value in a JSON value; keys stay as they are. A linked
 *  resource ({ url, title, ... }) keeps its title: it names someone else's work. */
function convertJson(v: unknown): unknown {
  if (typeof v === "string") return convert(v)
  if (Array.isArray(v)) return v.map(convertJson)
  if (v && typeof v === "object") {
    const linked = typeof (v as { url?: unknown }).url === "string"
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, linked && k === "title" ? x : convertJson(x)]))
  }
  return v
}

/** The words that changed, with a little context, for the report. */
function diffWords(before: string, after: string): string[] {
  const a = before.split(/(\s+)/), b = after.split(/(\s+)/)
  if (a.length !== b.length) return [`(whole value) ${before.slice(0, 120)} → ${after.slice(0, 120)}`]
  const out: string[] = []
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) {
    const ctx = (arr: string[]) => arr.slice(Math.max(0, i - 6), i + 7).join("").replace(/\s+/g, " ").trim()
    out.push(`${a[i]} → ${b[i]}   «${ctx(a)}»`)
  }
  return out
}

async function main() {
  const [reportPath, flag, backupPath] = process.argv.slice(2)
  if (!reportPath) throw new Error("Give a report file path.")
  if (flag === "--recompute") return recompute(reportPath, backupPath, process.argv.includes("--apply"))
  const apply = flag === "--apply"
  const report: string[] = [], tally = new Map<string, number>(), capitalised = new Map<string, number>()
  const updates: { table: string; id: string; col: string; json: boolean; before: unknown; after: unknown }[] = []

  for (const [table, cols] of Object.entries(COLUMNS)) {
    const types = await db.$queryRawUnsafe<{ column_name: string; data_type: string }[]>(
      `SELECT column_name, data_type FROM information_schema.columns WHERE table_schema='public' AND table_name=$1`, table)
    const typeOf = new Map(types.map(t => [t.column_name, t.data_type]))
    const present = cols.filter(c => typeOf.has(c))
    const rows = await db.$queryRawUnsafe<Record<string, unknown>[]>(
      `SELECT id, ${present.map(c => `"${c}"`).join(", ")} FROM "${table}"`)
    for (const row of rows) for (const col of present) {
      const v = row[col]
      if (v === null || v === undefined) continue
      const json = typeOf.get(col) === "jsonb" || typeOf.get(col) === "json"
      const after = json ? convertJson(v) : convert(String(v))
      const b = json ? JSON.stringify(v) : String(v), a = json ? JSON.stringify(after) : String(after)
      if (a === b) continue
      updates.push({ table, id: String(row.id), col, json, before: v, after })
      const words = diffWords(b, a)
      report.push(`${table}.${col} [${row.id}]`, ...words.map(w => `    ${w}`))
      for (const w of words) {
        const key = w.split("   «")[0]
        tally.set(key.toLowerCase(), (tally.get(key.toLowerCase()) ?? 0) + 1)
        if (/^[A-Z]/.test(key)) capitalised.set(w, (capitalised.get(w) ?? 0) + 1)
      }
    }
  }

  const head = [
    `${apply ? "APPLY" : "DRY RUN"}: ${updates.length} values in ${new Set(updates.map(u => `${u.table}:${u.id}`)).size} rows`,
    "", "Changes by word:", ...[...tally].sort((x, y) => y[1] - x[1]).map(([w, n]) => `  ${n}  ${w}`),
    "", "Capitalised changes (check for official names):",
    ...[...capitalised].sort((x, y) => y[1] - x[1]).slice(0, 300).map(([w, n]) => `  ${n}×  ${w}`),
    "", "All changes:",
  ]
  fs.writeFileSync(reportPath, [...head, ...report].join("\n"))
  console.log(head.slice(0, 3).join("\n"), `\nReport: ${reportPath}`)

  if (!apply) return
  fs.writeFileSync(`${reportPath}.backup.json`, JSON.stringify(updates.map(u => ({ table: u.table, id: u.id, col: u.col, json: u.json, before: u.before }))))
  // Small batches: one transaction for everything outlasts the transaction
  // timeout on a remote database. Re-running only picks up what is left.
  const BATCH = 20
  for (let i = 0; i < updates.length; i += BATCH) {
    await db.$transaction(updates.slice(i, i + BATCH).map(u => db.$executeRawUnsafe(
      `UPDATE "${u.table}" SET "${u.col}" = $1${u.json ? "::jsonb" : ""} WHERE id = $2`,
      u.json ? JSON.stringify(u.after) : u.after, u.id,
    )), { timeout: 60_000 })
    console.log(`  ${Math.min(i + BATCH, updates.length)}/${updates.length}`)
  }
  console.log(`Applied ${updates.length} updates. Old values: ${reportPath}.backup.json`)
}

/** After the rules change: recompute each converted value from its original
 *  (in a backup this script wrote) and fix the ones that now differ. */
async function recompute(reportPath: string, backupPath: string | undefined, apply: boolean) {
  if (!backupPath) throw new Error("Give the backup file: --recompute <backup.json> [--apply]")
  const backup = JSON.parse(fs.readFileSync(backupPath, "utf8")) as { table: string; id: string; col: string; json: boolean; before: unknown }[]
  const fixes: { table: string; id: string; col: string; json: boolean; after: unknown }[] = []
  const report: string[] = []
  for (const u of backup) {
    const [row] = await db.$queryRawUnsafe<{ v: unknown }[]>(`SELECT "${u.col}" v FROM "${u.table}" WHERE id = $1`, u.id)
    if (!row) continue
    const target = u.json ? convertJson(u.before) : convert(String(u.before))
    const now = u.json ? JSON.stringify(row.v) : String(row.v), want = u.json ? JSON.stringify(target) : String(target)
    if (now === want) continue
    // A spelling fix never changes the word count. If it differs, something
    // else has edited the value since (an admin, or the em-dash cleanup), so
    // leave it alone rather than overwrite that.
    if (now.split(/\s+/).length !== want.split(/\s+/).length) {
      report.push(`SKIPPED (edited since) ${u.table}.${u.col} [${u.id}]`)
      continue
    }
    fixes.push({ ...u, after: target })
    report.push(`${u.table}.${u.col} [${u.id}]`, ...diffWords(now, want).map(w => `    ${w}`))
  }
  fs.writeFileSync(reportPath, [`${apply ? "APPLY" : "DRY RUN"} recompute: ${fixes.length} values`, "", ...report].join("\n"))
  console.log(`${apply ? "APPLY" : "DRY RUN"} recompute: ${fixes.length} values. Report: ${reportPath}`)
  if (!apply) return
  for (const f of fixes) await db.$executeRawUnsafe(
    `UPDATE "${f.table}" SET "${f.col}" = $1${f.json ? "::jsonb" : ""} WHERE id = $2`, f.json ? JSON.stringify(f.after) : f.after, f.id)
  console.log(`Fixed ${fixes.length} values.`)
}

// Run as a script; importing it (the one-off code pass reuses `convert`) does nothing.
if (process.argv[1]?.endsWith("us-spelling.ts")) {
  main().then(() => process.exit(0), e => { console.error(e); process.exit(1) })
}
