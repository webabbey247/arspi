import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { requireRole } from "@/lib/session"
import { getCourseHome } from "@/services/course-home.service"
import CourseHome from "@/components/programs/CourseHome"

type Props = { params: Promise<{ slug: string }> }

export const metadata: Metadata = { title: "Course home" }

/** The learner's course home. Enrolling, the dashboard and My Learning all
 *  land here; the lessons themselves are at ./learn. */
export default async function StudentCourseHomePage({ params }: Props) {
  const { slug } = await params
  const session = await requireRole("USER")
  const result = await getCourseHome(session.sub, slug)
  if (!result.ok) {
    if (result.reason === "not-enrolled") redirect(`/programs/${slug}`)
    notFound()
  }
  return <CourseHome data={result.data} />
}
