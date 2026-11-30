// Shared success feedback for the coordinator portal (no characters).
let handler;
let quiet = 0;
export function registerSuccess(next) { handler = next; return () => { if (handler === next) handler = undefined; }; }
export function showSuccess(title, detail = '', kind = 'pop') { if (!quiet) handler?.({ title, detail, kind, id: Date.now() + Math.random() }); }
// Replaces browser alert() boxes with the portal's own dialog. Shown even during quiet bulk runs.
// The same message shown twice within 2 seconds (global failure pop + a screen's own notice) shows once.
let lastNotice = { text: '', at: 0 };
export function showNotice(message, title) {
  const text = String(message || '');
  if (text && text === lastNotice.text && Date.now() - lastNotice.at < 2000) return;
  lastNotice = { text, at: Date.now() };
  const t = title || (/^(enter|choose|pick|select|assign|allow|add)\b/i.test(text) ? 'One more thing' : 'Something went wrong');
  handler?.({ title: t, detail: text, kind: 'notice', id: Date.now() + Math.random() });
}
export function showToast(title, detail = '') { showSuccess(title, detail, 'toast'); }
// Run many requests without a popup per request, e.g. bulk approvals.
export async function quietly(fn) { quiet += 1; try { return await fn(); } finally { quiet -= 1; } }

const parse = body => { try { return typeof body === 'string' ? JSON.parse(body) : body || {}; } catch { return {}; } };
const DECISION = { approved: 'Approved', approve: 'Approved', rejected: 'Sent back', reject: 'Sent back', needs_revision: 'Sent back', returned: 'Returned' };
const RULES = [
  [/\/coordinator\/students\/[^/]+\/requirements\/[^/]+\/decision$/, 'POST', b => [DECISION[b.status] || 'Saved', b.status === 'approved' ? 'Requirement approved.' : 'The student was asked to fix it.']],
  [/\/undo-auto-approval$/, 'POST', () => ['Approval undone', 'Moved back to To check.']],
  [/\/coordinator\/company-placements\/[^/]+\/decision$/, 'POST', b => [DECISION[b.status || b.decision] || 'Decision saved', 'Placement updated.']],
  [/\/coordinator\/final-reviews\/[^/]+\/decision$/, 'POST', b => [DECISION[b.status || b.decision] || 'Decision saved', 'Final review updated.']],
  [/\/logbook\/[^/]+\/decision$/, 'POST', b => [DECISION[b.status || b.decision] || 'Entry reviewed', 'Logbook entry updated.']],
  [/\/students\/[^/]+\/clearance$/, null, () => ['Clearance saved', 'The student was updated.']],
  [/\/endorsements\/[^/]+\/send$/, 'POST', () => ['Endorsement sent', '']],
  [/\/reset-password$/, 'POST', () => ['Password reset', 'Share the new password with the student.']],
  [/\/coordinator\/sections$/, 'POST', () => ['Section created', '']],
  [/\/coordinator\/sections\/[^/]+$/, 'PATCH', () => ['Section saved', '']],
  [/\/requirements\/[^/]+\/link$/, 'PATCH', b => [b.submissionLink ? 'Link saved' : 'Link removed', '']],
  [/\/sections\/[^/]+\/requirements\/defaults$/, 'POST', () => ['Requirements added', 'Default documents were added.']],
  [/\/sections\/[^/]+\/requirements$/, 'POST', () => ['Requirement added', '']],
  [/\/sections\/[^/]+\/requirements\/[^/]+$/, 'DELETE', () => ['Requirement deleted', '']],
  [/\/sections\/[^/]+\/requirements\/[^/]+$/, 'PATCH', () => ['Requirement saved', '']],
  [/\/sections\/[^/]+\/term$/, 'PATCH', () => ['Term assigned', '']],
  [/\/coordinator\/terms$/, 'POST', () => ['Term created', '']],
  [/\/coordinator\/terms\/[^/]+$/, 'PATCH', () => ['Term saved', '']],
  [/\/coordinator\/terms\/[^/]+$/, 'DELETE', () => ['Term deleted', '']],
  [/\/coordinator\/provision-students$/, 'POST', () => ['Students added', '']],
  [/\/coordinator\/assign-student$/, 'POST', () => ['Student assigned', '']],
  [/\/coordinator\/student-roster\/[^/]+$/, 'DELETE', () => ['Student ID removed', '']],
  [/\/journal-(keywords|settings)$/, 'PUT', () => ['Settings saved', '']],
  [/\/analytics\/schedule$/, 'PUT', () => ['Schedule saved', '']],
  [/\/sections\/[^/]+\/announcements$/, 'POST', () => ['Announcement posted', 'Students were notified.']],
  [/\/announcements\/[^/]+\/remind$/, 'POST', () => ['Reminder sent', ''], 'toast'],
  [/\/coordinator\/evaluations\//, 'POST', () => ['Invitation sent', 'The evaluation email was sent.']],
  [/\/create-evaluation-token$/, 'POST', () => ['Evaluation link ready', ''], 'toast'],
  [/\/reviews$/, 'POST', () => ['Review saved', '']],
  [/\/admin\/settings$/, null, () => ['Settings saved', '']],
  [/\/attendance-excused-dates$/, 'PUT', () => ['Excused dates saved', 'Those days no longer count as absences.']],
  [/\/requirements\/[^/]+\/auto-check$/, 'PUT', () => ['Check settings saved', '']],
  [/\/document-checks\/[^/]+$/, 'PUT', () => ['Required words saved', '']],
  [/\/coordinator\/journal-settings$/, 'POST', () => ['Journal schedule saved', '']],
  [/^\/coordinator\/announcements$/, 'POST', b => ['Announcement posted', b.sectionId === 'all' ? 'Every section was notified.' : 'Students were notified.']],
  [/^\/coordinator\/announcements\/[^/]+$/, 'DELETE', () => ['Announcement deleted', 'Students no longer see it.'], 'toast'],
  [/\/endorsements\/[^/]+\/draft$/, 'POST', () => ['Draft ready', ''], 'toast'],
  [/\/company-conversations\/[^/]+\/replies$/, 'POST', () => ['Reply sent', ''], 'toast'],
  [/\/admin\/academic-terms(\/[^/]+)?$/, null, () => ['Term saved', '']],
];

// Background writes that should never pop a failure (reads, marks, AI helpers that show their own state).
const QUIET_FAILURES = [/\/read$/, /\/seen$/, /\/check$/, /\/discover$/, /password-changed$/, /\/ai-analysis$/, /\/ai-assistance$/,
  /\/attendance-ai$/, /\/compare$/, /\/journal-settings\/read$/, /\/link-test-reply$/];
export function autoFailure(path, options = {}, error) {
  const method = String(options.method || 'GET').toUpperCase();
  if (method === 'GET' || options.silent || options.quietError) return;
  const clean = String(path).split('?')[0];
  if (QUIET_FAILURES.some(re => re.test(clean))) return;
  showNotice(error?.message || 'Please check your connection and try again.', method === 'DELETE' ? 'Could not delete' : 'Could not save');
}
export function autoSuccess(path, options = {}) {
  const method = String(options.method || 'GET').toUpperCase();
  if (method === 'GET') return;
  const clean = String(path).split('?')[0];
  for (const [re, m, make, kind] of RULES) {
    if ((m === null || m === method) && re.test(clean)) { const [t, d] = make(parse(options.body)); showSuccess(t, d, kind || 'pop'); return; }
  }
}
