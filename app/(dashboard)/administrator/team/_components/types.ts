/** A category as the admin team API returns it. */
export type TeamCategory = {
  id:           string
  name:         string
  slug:         string
  displayOrder: number
  createdAt:    string
  _count:       { members: number }
}

/** A member as the admin team API returns it. */
export type TeamMember = {
  id:           string
  name:         string
  position:     string
  categoryId:   string
  category:     { id: string; name: string }
  coverImage:   string | null
  description:  string | null
  displayOrder: number
  createdAt:    string
  updatedAt:    string
}
