/** Error codes that staff and account forms can show; each has a text under ops.errors. */
export const ACTION_ERRORS = [
  "invalid_input", "not_found", "forbidden", "invalid_state", "duplicate", "refund_too_large", "second_person", "closed", "disabled", "not_connected", "placeholders",
  "not_verified", "not_allowed", "slot_taken", "gateway_failed", "rate_limited", "not_payable", "country_not_available",
] as const;
