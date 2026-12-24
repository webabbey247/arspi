/** Choices on the Consulting page's "Request a proposal" form. The form, the
 *  validator and the admin filters all read these, so they stay in step. */

export const SERVICE_AREAS = [
  "Research and evidence",
  "Monitoring, evaluation and impact",
  "Data, business analytics and insight",
  "Strategy, policy and digital transformation",
  "Capacity building and advisory",
  "Not sure yet",
] as const

export const TIMELINES = ["Within 1 month", "1 to 3 months", "3 to 6 months", "Flexible"] as const

export const BUDGETS = ["Under $10,000", "$10,000 to $25,000", "$25,000 to $50,000", "Over $50,000", "Not decided"] as const

/** What the form starts on. */
export const CONSULTATION_DEFAULTS = {
  serviceArea: "Not sure yet",
  timeline:    "Flexible",
  budget:      "Not decided",
} as const
