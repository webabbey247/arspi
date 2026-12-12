/** A final grade is quizWeight% of coursework plus projectWeight% of the
 *  final project, so the two only make sense as a pair that adds up to 100.
 *  Returns the problem to show, or null when the input is fine (including
 *  when neither weight is being changed). */
export function gradingWeightsError(d: { quizWeight?: number; projectWeight?: number }): string | null {
  if (d.quizWeight === undefined && d.projectWeight === undefined) return null
  if (d.quizWeight === undefined || d.projectWeight === undefined) {
    return "Send the coursework and final project weights together."
  }
  return d.quizWeight + d.projectWeight === 100
    ? null
    : "Coursework and final project weights must add up to 100."
}
