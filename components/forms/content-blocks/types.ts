// ── Types ─────────────────────────────────────────────────────────────────────

export type TextBlock         = { id: string; type: "text";          content: string }
export type VideoBlock        = { id: string; type: "video";         url: string; caption: string }
export type ImageBlock        = { id: string; type: "image";         url: string; caption: string }
/** One alternative phrasing of the same check, served when a learner gets the
 *  quiz wrong. Pre-authored rather than generated on demand: a retake has to
 *  be instant, and every question a student sees should have been reviewed. */
export type QuizVariant       = { question: string; options: string[]; correctIndex: number }
/** `explanation` is shown to a learner after a wrong answer. It is withheld
 *  from the curriculum sent to students and returned only by the answer check. */
export type QuizBlock         = { id: string; type: "quiz";          question: string; options: string[]; correctIndex: number; explanation?: string; variants?: QuizVariant[] }
export type QuestionnaireBlock= { id: string; type: "questionnaire"; title: string; questions: string[] }
/** `rubricId` points at a library rubric; when set, `points` mirrors the
 *  rubric's total and the submission is marked level by level against it. */
export type AssignmentBlock   = { id: string; type: "assignment";    title: string; instructions: string; submissionType: "text" | "file" | "link" | "none"; dueInDays: string; points: string; rubricId?: string; isFinalProject?: boolean }
export type DocumentBlock     = { id: string; type: "document";      url: string; title: string }
export type PdfBlock          = { id: string; type: "pdf";           url: string; title: string; fileName: string; fileSize: string }
export type SurveyBlock       = { id: string; type: "survey";        url: string; title: string }
/** Mermaid source rather than a rendered image — diagrams stay accurate,
 *  editable and themeable, which raster image models can't manage for
 *  labelled process flows. */
export type DiagramBlock      = { id: string; type: "diagram";       code: string; caption: string }

export type ContentBlock =
  | TextBlock
  | VideoBlock
  | ImageBlock
  | QuizBlock
  | QuestionnaireBlock
  | AssignmentBlock
  | DocumentBlock
  | PdfBlock
  | SurveyBlock
  | DiagramBlock

/** Surrounding course context threaded down from the program form so the
 *  "Expand with AI" action (on text/assignment blocks) can prompt with
 *  something more specific than the block's own content. Optional — when
 *  omitted, the AI action is simply not shown. */
export type AiExpandContext = {
  courseTitle:   string
  chapterTitle?: string
  lessonTitle?:  string
  lessonSummary?: string
}

export function uid() {
  return Math.random().toString(36).slice(2, 10)
}

// ── Shared styles ─────────────────────────────────────────────────────────────

export const inputCls = "w-full px-3 py-2 text-[13px] bg-white border border-[#DFE2ED] rounded-[10px] text-[#171C35] outline-none placeholder:text-[#8A90A6] focus:border-[#6655DF] transition-colors"

export const TYPE_LABELS: Record<ContentBlock["type"], string> = {
  text:          "Text",
  video:         "Video",
  image:         "Image",
  diagram:       "Diagram",
  document:      "Document",
  pdf:           "PDF",
  quiz:          "Quiz",
  questionnaire: "Questionnaire",
  survey:        "Survey / Form",
  assignment:    "Assignment",
}

export const TYPE_COLORS: Record<ContentBlock["type"], string> = {
  text:          "bg-blue-50 text-blue-600 border-blue-200",
  video:         "bg-purple-50 text-purple-600 border-purple-200",
  image:         "bg-green-50 text-green-600 border-green-200",
  diagram:       "bg-cyan-50 text-cyan-600 border-cyan-200",
  document:      "bg-sky-50 text-sky-600 border-sky-200",
  pdf:           "bg-red-50 text-red-500 border-red-200",
  quiz:          "bg-amber-50 text-amber-600 border-amber-200",
  questionnaire: "bg-pink-50 text-pink-600 border-pink-200",
  survey:        "bg-teal-50 text-teal-600 border-teal-200",
  assignment:    "bg-indigo-50 text-indigo-600 border-indigo-200",
}
