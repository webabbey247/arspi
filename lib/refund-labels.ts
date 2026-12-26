/** How refunds are labelled on screen. Client-safe. */
export const REFUND_REASON_LABEL: Record<string, string> = {
  declined:        "Enrollment declined",
  cancelled:       "Cancelled",
  withdrawal:      "14-day withdrawal",
  blocked_country: "EU or UK billing address",
}

export const REFUND_RULE_LABEL: Record<string, string> = {
  free:          "Free program",
  withdrawal:    "Withdrawal right: full refund",
  business_days: "Within the first business days: full refund",
  low_progress:  "Within the low-progress window: full refund",
  pro_rata:      "Unfinished share",
}
