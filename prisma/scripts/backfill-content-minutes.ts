// Works out Course.contentMinutes from each programme's curriculum. The app
// keeps it current on every save; run this after adding the column, after
// seeding, or if the estimates in lib/lesson-duration change. Safe to re-run.
//
// Run with: npx tsx --env-file=.env.local prisma/scripts/backfill-content-minutes.ts

import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"
import { curriculumMinutes } from "../../lib/lesson-duration"

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) })

async function main() {
  const courses = await db.course.findMany({ select: { id: true, title: true, contentMinutes: true } })

  let updated = 0
  for (const { id, title, contentMinutes } of courses) {
    // One at a time: together the curricula run to tens of megabytes.
    const course  = await db.course.findUnique({ where: { id }, select: { curriculum: true } })
    const minutes = curriculumMinutes(course?.curriculum)
    if (minutes === contentMinutes) continue

    // Raw, so updatedAt (and the sitemap's "last modified") stays as it was.
    await db.$executeRaw`UPDATE courses SET "contentMinutes" = ${minutes} WHERE id = ${id}`
    updated++
    console.log(`${title}: ${minutes} min`)
  }

  console.log(`Done. ${updated}/${courses.length} programmes updated.`)
}

main()
  .catch(err => { console.error(err); process.exitCode = 1 })
  .finally(() => db.$disconnect())
