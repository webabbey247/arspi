-- ============================================================
-- Manual migration: add_course_home
--
-- Learner course home (Engineer Brief 06-12-2026, Q8):
--   courses.welcomeNote            rich-text welcome shown on the course home
--   lesson_progress.lastLessonId   the lesson last opened ("Continue where you left off")
--   lesson_progress.lastOpenedAt   when it was opened
--   lesson_progress.modulesDoneAt  { chapterId: ISO date } when each module's
--                                  lessons were finished, for assignment due dates
--
-- Purely additive: new nullable/defaulted columns, no data changed.
-- IF NOT EXISTS makes it safe to re-run.
-- Run with: npm run db:exec -- prisma/manual-migrations/add_course_home.sql
-- ============================================================

ALTER TABLE "courses"         ADD COLUMN IF NOT EXISTS "welcomeNote"   TEXT;
ALTER TABLE "lesson_progress" ADD COLUMN IF NOT EXISTS "lastLessonId"  TEXT;
ALTER TABLE "lesson_progress" ADD COLUMN IF NOT EXISTS "lastOpenedAt"  TIMESTAMP(3);
ALTER TABLE "lesson_progress" ADD COLUMN IF NOT EXISTS "modulesDoneAt" JSONB NOT NULL DEFAULT '{}';
