/** Plain English for the codes in the database; used in the admin panel and in reports. Safe on server and browser. */
export const STATUS_WORDS: Record<string, string> = {
  PENDING: "Pending", SUCCESSFUL: "Successful", REVERSED: "Taken back", BLOCKED: "Blocked", APPROVED: "Approved", PAID: "Paid", REJECTED: "Rejected", SUSPENDED: "Paused", UNDER_REVIEW: "Under review", ACTIVE: "Active",
  SALE: "Sale", LEVEL: "Level bonus", INCENTIVE: "Target reached", ADJUSTMENT: "Correction", CLAWBACK: "Taken back after payout",
  REFUND: "Refund", PARTIAL_REFUND: "Part refund", CHARGEBACK: "Bank dispute lost", CANCELLED: "Plan cancelled", FRAUD: "Fraud check", TARGET_NOT_REACHED: "Target not reached any more", ADMIN: "Changed by an admin",
  NONE: "OK", FLAGGED: "Waiting for a check", CLEARED: "Checked, OK", REFER: "Refer & Earn", AFFILIATE: "Affiliate", AMBASSADOR: "Ambassador",
};
