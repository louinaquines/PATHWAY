import { isManualReview, manualReviewNote, visibleReviewFindings, MANUAL_REVIEW_REASONS } from './requirementReview';

test('manual skip reasons are detected for every review status', () => {
  for (const reason of MANUAL_REVIEW_REASONS) {
    expect(isManualReview({ reason })).toBe(true);
    expect(visibleReviewFindings({ reason, findings: ['Permission to share this file with Anthropic was not provided.'] })).toEqual([]);
  }
  expect(isManualReview({ reason: 'incomplete' })).toBe(false);
  expect(isManualReview(null)).toBe(false);
});

test('manual review notes are neutral and never reuse old AI sentences', () => {
  expect(manualReviewNote('consent_required')).toMatch(/^Not auto-checked/);
  expect(manualReviewNote('consent_required')).not.toMatch(/Anthropic/);
  expect(manualReviewNote('ai_unavailable')).toMatch(/^Not auto-checked/);
  expect(manualReviewNote('policy_missing')).toMatch(/^Not auto-checked/);
  expect(manualReviewNote('unknown')).toBe('Not auto-checked — review manually.');
});

test('real AI findings remain visible', () => {
  const review = { status: 'needs_review', reason: 'incomplete', findings: ['The date is unreadable.'] };
  expect(isManualReview(review)).toBe(false);
  expect(visibleReviewFindings(review)).toEqual(['The date is unreadable.']);
  expect(visibleReviewFindings({ findings: ['No reason yet.'] })).toEqual(['No reason yet.']);
  expect(visibleReviewFindings({ findings: null })).toEqual([]);
});
