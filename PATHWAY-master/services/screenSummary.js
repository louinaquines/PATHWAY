// services/screenSummary.js
// Rule-based one-line summaries for the guide bubble. No AI calls, no extra reads.
const hrs = n => `${Number(n || 0).toFixed(1).replace(/\.0$/, '')} hrs`;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function logsTone(parts) { return parts[0] === 'Nice work! ' ? 'happy' : 'normal'; }
export function logsSummary({ todayLog, attLogs = [], metrics = {}, today = new Date() }) {
  if (todayLog?.timeIn && !todayLog?.timeOut) return ["You're on shift. ", { bold: "Don't forget to time out." }];
  const weekday = today.getDay() >= 1 && today.getDay() <= 5;
  if (weekday && !todayLog) return ["You haven't ", { bold: 'timed in' }, ' today yet.'];
  if (metrics.pendingLogs > 0) return [{ bold: plural(metrics.pendingLogs, 'journal') }, ` ${metrics.pendingLogs === 1 ? 'is' : 'are'} waiting for your coordinator's review.`];
  const start = new Date(today); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const key = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const week = attLogs.filter(l => l.date >= key(start)).length;
  return ['Nice work! ', { bold: plural(week, 'shift') }, ' logged this week, ', { bold: hrs(metrics.rendered) }, ' so far.'];
}

const workdaysUntil = (deadline, from = new Date()) => {
  if (!deadline) return null;
  const end = new Date(`${deadline}T00:00:00`); let n = 0;
  for (const d = new Date(from); d <= end && n < 400; d.setDate(d.getDate() + 1)) if (d.getDay() >= 1 && d.getDay() <= 5) n++;
  return n;
};

// risk comes from /student/attendance-risk (same rules the coordinator sees).
export function progressSummary({ metrics = {}, risk }) {
  const remaining = Number(metrics.remaining) || 0;
  const percent = Math.round((Number(metrics.progress) || 0) * 100);
  if (remaining <= 0) return { tone: 'happy', parts: ["You've completed your ", { bold: 'required hours' }, '. Great job!'] };
  if (!risk) return { tone: 'normal', parts: ['Checking your progress…'] };
  const days = workdaysUntil(risk.deadline);
  const codes = risk.reasonCodes || [];
  if (risk.riskTier === 'High') {
    if (codes.includes('OVERDUE')) return { tone: 'danger', parts: ["You're past your end date with ", { bold: hrs(remaining) }, ' still to go.'] };
    if (codes.includes('CONSECUTIVE_ABSENCES') || codes.includes('ATTENDANCE_BELOW_80')) return { tone: 'danger', parts: ["You're at risk of not finishing on time. You've missed ", { bold: plural(risk.missedShifts || 0, 'shift') }, ' recently.'] };
    return { tone: 'danger', parts: ["You're at risk of not finishing on time: ", { bold: hrs(remaining) }, ' left', ...(days != null ? [' with ', { bold: plural(days, 'working day') }] : []), '.'] };
  }
  if (risk.riskTier === 'Medium') {
    const perDay = days ? Math.ceil(remaining / days * 2) / 2 : null;
    return { tone: 'normal', parts: ["You're a bit behind.", ...(perDay ? [' Aim for about ', { bold: hrs(perDay) }, ' a day to catch up.'] : [' Try not to miss your next shifts.'])] };
  }
  if (risk.riskTier !== 'Low') return { tone: 'normal', parts: [{ bold: `${percent}%` }, ' done, ', { bold: hrs(remaining) }, ' to go.'] };
  return { tone: 'happy', parts: ["You're on track: ", { bold: `${percent}%` }, ' done', ...(days != null ? [', about ', { bold: plural(days, 'working day') }, ' to go'] : []), '.'] };
}
