// src/workplaceReports.js
import { adminRequest } from './adminApi';
// Latest unresolved workplace report per student (coordinator scope is enforced by the backend).
// A report still needs the coordinator until it has been replied to.
export const isUnanswered = report => !!report && (report.status === 'Submitted' || report.status === 'Under review');
export async function fetchOpenWorkplaceReports({ unansweredOnly = false } = {}) {
  const data = await adminRequest('/coordinator/workplace-support?limit=50');
  const open = new Map();
  for (const item of data?.records || []) {
    if (item.status === 'Resolved' || !item.studentId || (unansweredOnly && !isUnanswered(item))) continue;
    const current = open.get(item.studentId);
    if (!current || String(item.createdAt) > String(current.createdAt)) open.set(item.studentId, item);
  }
  return open;
}

// Drop workplace-report notifications once the coordinator has replied.
export async function hideAnsweredReportNotices(records) {
  if (!records?.some(r => r.type === 'workplace_support')) return records || [];
  const open = await fetchOpenWorkplaceReports({ unansweredOnly: true }).catch(() => null);
  if (!open) return records;
  return records.filter(r => r.type !== 'workplace_support' || open.has(r.studentId));
}
// Mark a student's workplace-report notifications as read after a reply.
export async function markReportNoticesRead(sectionId, studentId) {
  if (!sectionId || !studentId) return;
  const params = new URLSearchParams({ sectionId, search: '', unread: '1' });
  const data = await adminRequest(`/coordinator/inbox/activity?${params}`, { quietError: true }).catch(() => null);
  await Promise.all((data?.records || []).filter(r => r.type === 'workplace_support' && r.studentId === studentId).map(r =>
    adminRequest(`/coordinator/inbox/activity/${encodeURIComponent(r.id)}/read?sectionId=${encodeURIComponent(sectionId)}`, { method: 'POST', quietError: true, body: '{}' }).catch(() => {})));
}
