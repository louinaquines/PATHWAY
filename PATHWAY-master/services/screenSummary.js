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
// The Progress surfaces only talk about hours, pace and the deadline. Attendance
// reasons (absences, attendance rate) belong to the Logs tab, so they never turn
// this bubble red or change the guide's face here. A missing value (null) is never
// rendered as 0.
const reasonCodes = risk => (Array.isArray(risk?.reasonCodes) ? risk.reasonCodes : [])
  .map(code => (typeof code === 'string' ? code : code?.code))
  .filter(Boolean);
const isoDate = value => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null);
const shortDate = value => {
  const iso = isoDate(value);
  return iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }) : null;
};

export function progressSummary({ metrics = {}, risk, today = new Date() } = {}) {
  const remaining = Number(metrics.remaining) || 0;
  const percent = Math.round((Number(metrics.progress) || 0) * 100);
  if (remaining <= 0) return { tone: 'happy', mood: 'graduate', parts: ["You've completed your ", { bold: 'required hours' }, '. Great job!'] };
  if (!risk) return { tone: 'normal', mood: 'happy', parts: ['Checking your progress…'] };
  const codes = reasonCodes(risk);
  const projectedIso = isoDate(risk.projectedCompletion);
  const deadlineIso = isoDate(risk.deadline);
  const days = workdaysUntil(deadlineIso);
  const projected = shortDate(projectedIso);
  const deadline = shortDate(deadlineIso);
  const todayIso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const overdue = codes.includes('OVERDUE') || (deadlineIso && deadlineIso <= todayIso);
  const shortfall = codes.includes('PROJECTED_SHORTFALL') || (projectedIso && deadlineIso && projectedIso > deadlineIso);
  if (overdue) {
    return { tone: 'danger', mood: 'worried', parts: ["You're past your end date with ", { bold: hrs(remaining) }, ' still to go.'] };
  }
  if (shortfall) {
    return projected && deadline
      ? { tone: 'normal', mood: 'focused', parts: ["At this pace you'd finish around ", { bold: projected }, ', after your ', { bold: deadline }, ' deadline.'] }
      : { tone: 'normal', mood: 'focused', parts: ["You're behind the pace needed to finish on time."] };
  }
  if (codes.includes('ZERO_VELOCITY')) {
    return { tone: 'normal', mood: 'focused', parts: ['No credited hours recently. ', { bold: 'Log your time' }, ' to keep your hours moving.'] };
  }
  if (risk.riskTier === 'Low') {
    return { tone: 'happy', mood: 'happy', parts: ["You're on track: ", { bold: `${percent}%` }, ' done', ...(days > 0 ? [', about ', { bold: plural(days, 'working day') }, ' to go'] : []), '.'] };
  }
  return { tone: 'normal', mood: 'happy', parts: [{ bold: `${percent}%` }, ' done, ', { bold: hrs(remaining) }, ' to go.'] };
}
