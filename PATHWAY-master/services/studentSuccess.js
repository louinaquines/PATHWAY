let handler;

export function registerStudentSuccess(next) {
  handler = next;
  return () => { if (handler === next) handler = undefined; };
}

// Feedback never changes the saved result or delays the caller's state update.
// Pass { celebrate: true } for milestones (time in/out, logbook and requirement
// submissions) to add a short confetti burst.
export function showStudentSuccess(title, message, options = {}) {
  handler?.({ title, message, celebrate: !!options.celebrate });
}

// Failures that need attention: same card, error character, stays until dismissed.
export function showStudentError(title, message) {
  handler?.({ title, message, tone: 'error' });
}
