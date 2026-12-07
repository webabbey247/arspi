"use client"

import { useParams } from "next/navigation"
import StudentProgramPlayer from "@/components/programs/StudentProgramPlayer"

/** The lesson player. The course home (one level up) links here; a lesson or
 *  tab can be requested with ?lesson=<id> or ?tab=assessments. */
const StudentCoursePlayerPage = () => {
  const { slug } = useParams<{ slug: string }>()
  return <StudentProgramPlayer slug={slug} />
}

export default StudentCoursePlayerPage
