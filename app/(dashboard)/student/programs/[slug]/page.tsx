import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { requireRole } from "@/lib/session"
import { getCourseHome } from "@/services/course-home.service"
import CourseHome from "@/components/programs/CourseHome"
import Link from "next/link"

function AccessNotice({ title, message }: { title: string; message: string }) {
  return (
    <div className="max-w-xl mx-auto mt-16 rounded-[16px] border border-[#DFE2ED] bg-white p-8 text-center">
      <h1 className="text-[20px] font-extrabold text-[#171C35] mb-2">{title}</h1>
      <p className="text-[14px] text-[#69708A] mb-6">{message}</p>
      <Link href="/student/programs" className="inline-flex h-10 items-center px-5 rounded-[10px] bg-[#6655DF] text-white text-[14px] font-extrabold hover:bg-[#2C2368]">
        My programs
      </Link>
    </div>
  )
}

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
    if (result.reason === "no-access") return <AccessNotice title={result.title} message={result.message} />
    notFound()
  }
  return <CourseHome data={result.data} />
}
