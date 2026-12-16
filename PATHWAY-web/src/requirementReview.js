// Coordinator-facing review helpers. Manual skips are status codes, not AI findings.
export const MANUAL_REVIEW_REASONS = ['consent_required', 'ai_unavailable', 'policy_missing', 'unsupported_file', 'assignment_changed'];

export function isManualReview(review) {
  return Boolean(review) && MANUAL_REVIEW_REASONS.includes(review.reason);
}

const MANUAL_NOTES = {
  consent_required: 'Not auto-checked — the student did not allow AI checks. Review manually.',
  ai_unavailable: 'Not auto-checked — AI checking is unavailable. Review manually.',
  policy_missing: 'Not auto-checked — this requirement has no automatic checklist. Review manually.',
  unsupported_file: 'Not auto-checked — this file type is not supported by AI checks. Review manually.',
  assignment_changed: 'Not auto-checked — the student, section or requirement details changed. Review manually.',
};

export function manualReviewNote(reason) {
  return MANUAL_NOTES[reason] || 'Not auto-checked — review manually.';
}

export function visibleReviewFindings(review) {
  if (!review || isManualReview(review)) return [];
  return Array.isArray(review.findings) ? review.findings : [];
}
