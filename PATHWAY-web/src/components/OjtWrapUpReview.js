// End-of-OJT review for one student: exit interview answers (read-only) and the reflection
// (accept, or send back with a note). Opened from the Clearance page.
import { useState } from 'react';
import { adminRequest } from '../adminApi';
import { PortalFormDialog } from './PortalStates';
import './OjtWrapUp.css';

export const RATING_LABELS = [
  ['fit', 'The work matched my course'],
  ['supervisor', 'My supervisor guided me well'],
  ['safety', 'The workplace was safe and respectful'],
  ['workload', 'The workload was reasonable'],
];
export const REFLECTION_LABELS = [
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
  if (s.toReview) return 'View reflection';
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

// A 1–5 score as a short bar, coloured by how good it is.
const Score = ({ value }) => {
  const tone = value >= 4 ? 'good' : value === 3 ? 'mid' : 'low';
  return <span className="wu-score" data-tone={tone} aria-label={`${value} of 5`}>
    <span className="wu-score-track"><i style={{ width: `${(value / 5) * 100}%` }} /></span><b>{value}<small>/5</small></b>
  </span>;
};
const initials = name => String(name || '?').split(/[ ,]+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
const shortDate = v => (v ? new Date(v).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }) : '');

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
    <header className="ana-head wu-head">
      <div className="wu-who">
        <i className="wu-av">{initials(row.student)}</i>
        <div><h2>{row.student}</h2><p>{row.company || 'No company'} · OJT wrap-up</p></div>
      </div>
      <button type="button" className="plt-x" onClick={onClose} aria-label="Close"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg></button>
    </header>
    <div className="ana-body wu-body">
      <section className="wu-block">
        <div className="wu-block-head"><h3>Exit interview</h3><span className="wu-pill" data-tone={exit?.submittedAt ? 'done' : 'todo'}>{exit?.submittedAt ? `Submitted ${shortDate(exit.submittedAt)}` : 'Not submitted'}</span></div>
        {exit?.submittedAt ? <>
          <div className="wu-card">
            <ul className="wu-ratings">{RATING_LABELS.map(([k, label]) => <li key={k}><span>{label}</span><Score value={Number(exit.ratings?.[k] || 0)} /></li>)}</ul>
            <div className="wu-recommend"><span>Would recommend {exit.companyName || 'this company'}</span><b data-tone={exit.recommend}>{RECOMMEND[exit.recommend] || '—'}</b></div>
          </div>
          <div className="wu-answers">
            <div className="wu-answer"><span className="wu-q">Main tasks</span><p>{exit.tasks}</p></div>
            {exit.problems && <div className="wu-answer"><span className="wu-q">Problems at the company</span><p>{exit.problems}</p></div>}
            {exit.suggestions && <div className="wu-answer"><span className="wu-q">Suggestions for the program</span><p>{exit.suggestions}</p></div>}
          </div>
        </> : <p className="wu-empty">The student hasn’t answered yet.</p>}
      </section>

      <section className="wu-block">
        <div className="wu-block-head"><h3>Reflection{reflection?.wordCount ? <small> · {reflection.wordCount} words</small> : null}</h3>
          {(() => { const st = reflection?.status; const [tone, label] = st === 'accepted' ? ['done', 'Accepted'] : st === 'submitted' ? ['review', 'Waiting for your review'] : st === 'revision' ? ['fix', 'Sent back'] : st === 'draft' ? ['todo', 'Draft'] : ['todo', 'Not started']; return <span className="wu-pill" data-tone={tone}>{label}</span>; })()}</div>
        {reflection && reflection.status !== 'draft' ? <div className="wu-answers">
          {REFLECTION_LABELS.map(([k, label], i) => <div key={k} className="wu-answer"><span className="wu-q"><em>{i + 1}</em>{label}</span><p>{reflection.answers?.[k] || '—'}</p></div>)}
        </div> : <p className="wu-empty">Nothing to review yet.</p>}
        {reflection?.status === 'revision' && reflection.coordinatorComment && <p className="wu-note">Your note: {reflection.coordinatorComment}</p>}
        {canReview && sendBack && <label className="ana-field"><span>What should the student change?</span>
          <textarea rows={3} maxLength={1000} value={comment} onChange={e => { setComment(e.target.value); setError(''); }} placeholder="e.g. Add a concrete example of a task you handled on your own." /></label>}
      </section>
      {error && <p role="alert" className="ana-err">{error}</p>}
    </div>
    <footer className="ana-foot">
      <button type="button" className="rq-btn wu-ghost" onClick={onClose} disabled={busy}>Close</button>
      {canReview && (sendBack
        ? <button type="button" className="rq-btn wu-danger wu-danger-solid" disabled={busy} onClick={() => review('revise')}>{busy ? 'Sending…' : 'Send back'}</button>
        : <button type="button" className="rq-btn" disabled={busy} onClick={() => setSendBack(true)}>Send back…</button>)}
      {canReview && <button type="button" className="rq-btn rq-primary wu-accept" disabled={busy} onClick={() => review('accept')}>{busy && !sendBack ? 'Saving…' : 'Accept reflection'}</button>}
    </footer>
  </PortalFormDialog>;
}
