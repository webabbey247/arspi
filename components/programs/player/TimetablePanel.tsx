import StudyPlanner from "@/components/study/StudyPlanner"

/** The Timetable tab: the learner's own study planner. A staff preview has
 *  no learner, so it explains that instead. */
export default function TimetablePanel({ slug, isPreview }: { slug: string; isPreview: boolean }) {
  if (!isPreview) return <StudyPlanner slug={slug} />
  return (
    <div className="rounded-[16px] border border-dashed border-[#DFE2ED] bg-white px-4 py-12 text-center">
      <p className="text-[14px] font-bold text-[#171C35]">The timetable is personal to each learner.</p>
      <p className="text-[13px] text-[#69708A] mt-1">Learners plan their own study sessions here. There&apos;s nothing to show in a preview.</p>
    </div>
  )
}
