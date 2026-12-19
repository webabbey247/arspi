import { db } from "@/lib/db"
import { bumpTeamPublicCache } from "@/lib/public-cache"
import { sanitizeRich } from "@/lib/sanitize"
import { slugify } from "@/lib/slug"

export type TeamMemberInput = {
  name:          string
  position:      string
  categoryId:    string
  coverImage?:   string | null
  description?:  string | null
  displayOrder?: number
}

export type TeamCategoryInput = { name: string; displayOrder: number }

export type TeamServiceResult<T> =
  | { success: true; data: T }
  | { success: false; error: string }

export const TEAM_MEMBER_NOT_FOUND   = "Team member not found."
export const TEAM_CATEGORY_NOT_FOUND = "Category not found."

/** The order categories appear in everywhere; ties go to the older one. */
const CATEGORY_ORDER = [{ displayOrder: "asc" }, { createdAt: "asc" }] as const
const MEMBER_ORDER   = [{ displayOrder: "asc" }, { createdAt: "asc" }] as const

const memberInclude = { category: { select: { id: true, name: true } } } as const

// ── Categories ───────────────────────────────────────────────────────────────

const categoryInclude = { _count: { select: { members: true } } } as const

export async function getTeamCategories() {
  return db.teamCategory.findMany({ orderBy: [...CATEGORY_ORDER], include: categoryInclude })
}

async function categoryNameTaken(name: string, slug: string, exceptId?: string) {
  return !!(await db.teamCategory.findFirst({
    where:  { OR: [{ name }, { slug }], ...(exceptId && { NOT: { id: exceptId } }) },
    select: { id: true },
  }))
}

const NAME_TAKEN = { success: false, error: "A category with this name already exists." } as const

export async function createTeamCategory({ name, displayOrder }: TeamCategoryInput) {
  const slug = slugify(name)
  if (await categoryNameTaken(name, slug)) return NAME_TAKEN
  const data = await db.teamCategory.create({ data: { name, slug, displayOrder }, include: categoryInclude })
  bumpTeamPublicCache()
  return { success: true, data } as const
}

export async function updateTeamCategory(id: string, { name, displayOrder }: TeamCategoryInput) {
  const existing = await db.teamCategory.findUnique({ where: { id }, select: { id: true } })
  if (!existing) return { success: false, error: TEAM_CATEGORY_NOT_FOUND } as const

  const slug = slugify(name)
  if (await categoryNameTaken(name, slug, id)) return NAME_TAKEN
  const data = await db.teamCategory.update({ where: { id }, data: { name, slug, displayOrder }, include: categoryInclude })
  bumpTeamPublicCache()
  return { success: true, data } as const
}

/** Refused while members are assigned; move them to another category first. */
export async function deleteTeamCategory(id: string): Promise<TeamServiceResult<null>> {
  const existing = await db.teamCategory.findUnique({ where: { id }, include: categoryInclude })
  if (!existing) return { success: false, error: TEAM_CATEGORY_NOT_FOUND }

  const count = existing._count.members
  if (count > 0) {
    return { success: false, error: `Cannot delete — ${count} team member(s) are assigned to this category.` }
  }
  await db.teamCategory.delete({ where: { id } })
  bumpTeamPublicCache()
  return { success: true, data: null }
}

// ── Members ──────────────────────────────────────────────────────────────────

export async function getTeamMembers({ skip, take, categoryId }: { skip: number; take: number; categoryId?: string }) {
  const where = categoryId ? { categoryId } : {}
  const [items, total] = await Promise.all([
    db.teamMember.findMany({
      where,
      include: memberInclude,
      orderBy: [...CATEGORY_ORDER.map(category => ({ category })), ...MEMBER_ORDER],
      skip,
      take,
    }),
    db.teamMember.count({ where }),
  ])
  return { items, total }
}

export async function getTeamMemberById(id: string) {
  return db.teamMember.findUnique({ where: { id }, include: memberInclude })
}

/** Every category with its members, in page order — the public team page.
 *  Empty categories are included: which one comes first decides the layout. */
export async function getPublicTeamData() {
  const categories = await db.teamCategory.findMany({
    orderBy: [...CATEGORY_ORDER],
    select: {
      id: true, name: true,
      members: {
        orderBy: [...MEMBER_ORDER],
        select:  { id: true, name: true, position: true, coverImage: true, description: true },
      },
    },
  })
  return categories.map(c => ({
    ...c,
    members: c.members.map(m => ({ ...m, description: sanitizeRich(m.description) })),
  }))
}

export type PublicTeamCategory = Awaited<ReturnType<typeof getPublicTeamData>>[number]

async function categoryExists(id: string) {
  return !!(await db.teamCategory.findUnique({ where: { id }, select: { id: true } }))
}

export async function createTeamMember(input: TeamMemberInput) {
  if (!(await categoryExists(input.categoryId))) return { success: false, error: TEAM_CATEGORY_NOT_FOUND } as const
  const data = await db.teamMember.create({ data: input, include: memberInclude })
  bumpTeamPublicCache()
  return { success: true, data } as const
}

/** Only the fields present in `input` change. */
export async function updateTeamMember(id: string, input: Partial<TeamMemberInput>) {
  const existing = await db.teamMember.findUnique({ where: { id }, select: { id: true } })
  if (!existing) return { success: false, error: TEAM_MEMBER_NOT_FOUND } as const
  if (input.categoryId && !(await categoryExists(input.categoryId))) {
    return { success: false, error: TEAM_CATEGORY_NOT_FOUND } as const
  }
  const data = await db.teamMember.update({ where: { id }, data: input, include: memberInclude })
  bumpTeamPublicCache()
  return { success: true, data } as const
}

export async function deleteTeamMember(id: string): Promise<TeamServiceResult<null>> {
  const existing = await db.teamMember.findUnique({ where: { id }, select: { id: true } })
  if (!existing) return { success: false, error: TEAM_MEMBER_NOT_FOUND }
  await db.teamMember.delete({ where: { id } })
  bumpTeamPublicCache()
  return { success: true, data: null }
}
