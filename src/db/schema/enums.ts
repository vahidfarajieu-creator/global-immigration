import { pgEnum } from "drizzle-orm/pg-core";

export const roleKey = pgEnum("role_key", [
  "super_admin",
  "platform_admin",
  "compliance_admin",
  "content_editor",
  "immigration_professional",
  "caseworker",
  "finance_manager",
  "employer_admin",
  "client",
]);

export const userStatus = pgEnum("user_status", ["pending_verification", "active", "suspended", "deactivated"]);
export const orgType = pgEnum("org_type", ["employer", "law_firm", "platform"]);
export const orgStatus = pgEnum("org_status", ["pending_verification", "verified", "rejected", "suspended"]);
export const orgMemberRole = pgEnum("org_member_role", ["owner", "hr_admin", "hr_viewer", "employee"]);

export const region = pgEnum("region", ["north_america", "europe", "oceania", "middle_east", "asia"]);
/** Verification lifecycle for every piece of legal/immigration content. Only `verified` is shown as authoritative. */
export const verificationStatus = pgEnum("verification_status", [
  "unverified",
  "in_review",
  "verified",
  "outdated",
  "rejected",
]);
export const routeCategory = pgEnum("route_category", [
  "work",
  "study",
  "family",
  "business_investment",
  "visitor",
  "humanitarian",
  "permanent_residence",
  "citizenship",
  "other",
]);
export const routeVersionStatus = pgEnum("route_version_status", ["draft", "in_review", "published", "superseded", "withdrawn"]);
export const requirementType = pgEnum("requirement_type", [
  "eligibility",
  "document",
  "financial",
  "language",
  "health",
  "character",
  "other",
]);
export const ruleOperator = pgEnum("rule_operator", [
  "eq",
  "neq",
  "gt",
  "gte",
  "lt",
  "lte",
  "in",
  "not_in",
  "exists",
  "between",
]);
export const sourceType = pgEnum("source_type", ["legislation", "government_guidance", "government_fee_table", "official_form", "other_official"]);

export const assessmentStatus = pgEnum("assessment_status", ["in_progress", "completed", "abandoned"]);
export const assessmentOutcome = pgEnum("assessment_outcome", [
  "potentially_meets",
  "more_information_required",
  "does_not_appear_to_meet",
]);

export const caseStatus = pgEnum("case_status", [
  "enquiry",
  "onboarding",
  "document_collection",
  "in_preparation",
  "under_professional_review",
  "ready_for_submission",
  "submitted",
  "awaiting_decision",
  "decided",
  "closed",
  "on_hold",
]);
export const caseParticipantRole = pgEnum("case_participant_role", ["primary_applicant", "dependant", "sponsor", "employer_contact"]);
export const taskStatus = pgEnum("task_status", ["open", "in_progress", "blocked", "done", "cancelled"]);
export const priority = pgEnum("priority", ["low", "normal", "high", "urgent"]);

export const documentStatus = pgEnum("document_status", [
  "uploaded",
  "scanning",
  "quarantined",
  "available",
  "under_review",
  "accepted",
  "rejected",
  "expired",
]);
export const scanStatus = pgEnum("scan_status", ["pending", "clean", "infected", "error", "skipped"]);
export const documentRequestStatus = pgEnum("document_request_status", ["requested", "fulfilled", "cancelled", "overdue"]);

export const professionalStatus = pgEnum("professional_status", [
  "registered",
  "under_verification",
  "verified",
  "rejected",
  "suspended",
]);
export const verificationCheckType = pgEnum("verification_check_type", [
  "identity",
  "qualification",
  "regulatory_registration",
  "insurance",
  "background",
]);
export const verificationCheckResult = pgEnum("verification_check_result", ["pending", "passed", "failed", "expired"]);

export const notificationChannel = pgEnum("notification_channel", ["in_app", "email", "sms"]);
export const deliveryStatus = pgEnum("delivery_status", ["queued", "sent", "delivered", "failed", "bounced"]);

export const invoiceStatus = pgEnum("invoice_status", ["draft", "issued", "partially_paid", "paid", "void", "refunded"]);
export const paymentStatus = pgEnum("payment_status", ["initiated", "pending", "succeeded", "failed", "cancelled", "refunded", "partially_refunded"]);
export const refundStatus = pgEnum("refund_status", ["requested", "approved", "processing", "succeeded", "failed", "rejected"]);
export const subscriptionStatus = pgEnum("subscription_status", ["trialing", "active", "past_due", "cancelled", "expired"]);
export const billingInterval = pgEnum("billing_interval", ["one_time", "monthly", "quarterly", "yearly"]);

export const aiAssistant = pgEnum("ai_assistant", [
  "public_assistant",
  "route_research",
  "eligibility_explanation",
  "document_checklist",
  "document_completeness",
  "translation",
  "case_summary",
  "professional_drafting",
  "employer_assistant",
]);
export const aiMessageRole = pgEnum("ai_message_role", ["system", "user", "assistant", "tool"]);
export const aiReviewStatus = pgEnum("ai_review_status", ["pending", "approved", "corrected", "rejected", "escalated"]);

export const articleType = pgEnum("article_type", ["page", "knowledge", "news", "faq", "legal_policy", "service"]);
export const contentStatus = pgEnum("content_status", ["draft", "in_review", "published", "archived"]);

export const dataRequestType = pgEnum("data_request_type", ["access", "rectification", "erasure", "portability", "restriction", "objection"]);
export const dataRequestStatus = pgEnum("data_request_status", ["received", "identity_check", "in_progress", "completed", "rejected"]);
export const incidentSeverity = pgEnum("incident_severity", ["low", "medium", "high", "critical"]);
export const incidentStatus = pgEnum("incident_status", ["open", "contained", "resolved", "closed"]);
export const appointmentStatus = pgEnum("appointment_status", ["requested", "confirmed", "completed", "cancelled", "no_show"]);

export const authTokenPurpose = pgEnum("auth_token_purpose", ["email_verify", "password_reset"]);
