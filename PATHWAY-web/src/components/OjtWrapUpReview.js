// End-of-OJT review for one student: exit interview answers (read-only) and the reflection
// (accept, or send back with a note). Opened from the Clearance page.
import { useState } from 'react';
import { adminRequest } from '../adminApi';
import { PortalFormDialog } from './PortalStates';
import './OjtWrapUp.css';

const RATING_LABELS = [
  ['fit', 'The work matched my course'],
  ['supervisor', 'My supervisor guided me well'],
  ['safety', 'The workplace was safe and respectful'],
  ['workload', 'The workload was reasonable'],
];
const REFLECTION_LABELS = [
  ['learned', 'What I learned (technical skills)'],
  ['people', 'Working with people (soft skills)'],
  ['challenge', 'My biggest challenge and how I handled it'],
  ['career', 'How OJT connects to my course and career'],
];
const RECOMMEND = { yes: 'Yes', maybe: 'Maybe', no: 'No' };

export function wrapUpState(exit, reflection) {
  const exitDone = !!exit?.submittedAt;
  const status = reflection?.status || 'none';
  return { exitDone, reflectionStatus: status, done: exitDone && status === 'accepted', toReview: status === 'submitted' };
}

export function wrapUpLabel(exit, reflection) {
  const s = wrapUpState(exit, reflection);
  if (s.done) return 'Done';
  if (s.toReview) return 'Reflection to review';
  if (s.reflectionStatus === 'revision') return 'Reflection sent back';
  return `${(s.exitDone ? 1 : 0) + (s.reflectionStatus === 'accepted' ? 1 : 0)} of 2`;
}

export function wrapUpMissing(exit, reflection) {
  const s = wrapUpState(exit, reflection);
  return [
    !s.exitDone && 'Exit interview not submitted yet',
    s.reflectionStatus === 'none' || s.reflectionStatus === 'draft' ? 'Reflection not submitted yet'
      : s.reflectionStatus === 'submitted' ? 'Reflection waiting for your review'
      : s.reflectionStatus === 'revision' ? 'Reflection sent back to the student' : null,
  ].filter(Boolean);
}

const Stars = ({ value }) => <span className="wu-stars" aria-label={`${value} of 5`}>
  {[1, 2, 3, 4, 5].map(n => <i key={n} data-on={n <= value || undefined} />)}<b>{value}/5</b>
</span>;

export default function OjtWrapUpReview({ row, onClose, onReviewed }) {
  const [comment, setComment] = useState('');
  const [sendBack, setSendBack] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const exit = row.exit;
  const reflection = row.reflection;
  const canReview = reflection?.status === 'submitted';

  const review = async decision => {
    if (busy) return;
    if (decision === 'revise' && !comment.trim()) { setError('Tell the student what to change.'); return; }
    setBusy(true); setError('');
    try {
      await adminRequest(`/coordinator/reflections/${encodeURIComponent(row.id)}/review`, {
        method: 'POST', body: JSON.stringify({ decision, comment: comment.trim() }),
      });
      onReviewed?.();
      onClose();
    } catch (e) { setError(e.message || 'Could not save your review.'); }
    finally { setBusy(false); }
  };

  return <PortalFormDialog label={`OJT wrap-up for ${row.student}`} className="inbox-drawer ana-dialog wu-dialog" closeOnBackdrop onCancel={onClose}>
    <header className="ana-head">
      <div><h2>{row.student}</h2><p>Exit interview and reflection</p></div>
      <button type="button" className="plt-x" onClick={onClose} aria-label="Close"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg></button>
    </header>
    <div className="ana-body wu-body">
      <section className="wu-block">
        <h3>Exit interview <small>{exit?.submittedAt ? `Submitted ${new Date(exit.submittedAt).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}` : 'Not submitted yet'}</small></h3>
        {exit?.submittedAt ? <>
          <ul className="wu-ratings">{RATING_LABELS.map(([k, label]) => <li key={k}><span>{label}</span><Stars value={Number(exit.ratings?.[k] || 0)} /></li>)}</ul>
          <p className="wu-line"><span>Would recommend {exit.companyName || 'this company'}</span><b data-tone={exit.recommend}>{RECOMMEND[exit.recommend] || '—'}</b></p>
          <dl className="wu-answers">
            <dt>Main tasks</dt><dd>{exit.tasks}</dd>
            {exit.problems && <><dt>Problems at the company</dt><dd>{exit.problems}</dd></>}
            {exit.suggestions && <><dt>Suggestions for the program</dt><dd>{exit.suggestions}</dd></>}
          </dl>
        </> : <p className="wu-empty">The student hasn’t answered yet.</p>}
      </section>

      <section className="wu-block">
        <h3>Reflection <small>{reflection?.status === 'accepted' ? 'Accepted' : reflection?.status === 'submitted' ? `Submitted · ${reflection.wordCount} words` : reflection?.status === 'revision' ? 'Sent back for revision' : reflection?.status === 'draft' ? 'Draft in progress' : 'Not started'}</small></h3>
        {reflection && reflection.status !== 'draft' ? <dl className="wu-answers">
          {REFLECTION_LABELS.map(([k, label]) => <div key={k}><dt>{label}</dt><dd>{reflection.answers?.[k] || '—'}</dd></div>)}
        </dl> : <p className="wu-empty">Nothing to review yet.</p>}
        {reflection?.status === 'revision' && reflection.coordinatorComment && <p className="wu-note">Your note: {reflection.coordinatorComment}</p>}
        {canReview && sendBack && <label className="ana-field"><span>What should the student change?</span>
          <textarea rows={3} maxLength={1000} value={comment} onChange={e => { setComment(e.target.value); setError(''); }} placeholder="e.g. Add a concrete example of a task you handled on your own." /></label>}
      </section>
      {error && <p role="alert" className="ana-err">{error}</p>}
    </div>
    <footer className="ana-foot">
      <button type="button" className="rq-btn" onClick={onClose} disabled={busy}>Close</button>
      {canReview && (sendBack
        ? <button type="button" className="rq-btn wu-danger" disabled={busy} onClick={() => review('revise')}>{busy ? 'Sending…' : 'Send back'}</button>
        : <button type="button" className="rq-btn" disabled={busy} onClick={() => setSendBack(true)}>Send back…</button>)}
      {canReview && <button type="button" className="rq-btn rq-primary" disabled={busy} onClick={() => review('accept')}>{busy && !sendBack ? 'Saving…' : 'Accept reflection'}</button>}
    </footer>
  </PortalFormDialog>;
}
