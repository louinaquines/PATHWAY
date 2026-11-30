// services/requirementPhase.js
// Sort a requirement into an OJT phase: coordinator category first, then the document name.
export function phaseOf(item) {
  const c = String(item?.category || '').toLowerCase();
  if (/post|after|completion|final|exit/.test(c)) return 'after';
  if (/during|ongoing|on-going|weekly|monthly|daily/.test(c)) return 'ongoing';
  if (/pre|deploy/.test(c)) return 'pre';
  const n = String(item?.label || '').toLowerCase();
  if (/completion|evaluation|narrative|final report|terminal|exit/.test(n)) return 'after';
  if (/\bdtr\b|daily time|weekly|monthly|journal|accomplishment/.test(n)) return 'ongoing';
  return 'pre';
}
