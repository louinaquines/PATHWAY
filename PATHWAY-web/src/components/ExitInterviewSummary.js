// Company feedback from exit interviews. Averages appear only after 3+ interns answered.
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { adminRequest } from '../adminApi';
import './OjtWrapUp.css';

const COLS = [['fit', 'Course fit'], ['supervisor', 'Supervisor'], ['safety', 'Safe workplace'], ['workload', 'Workload']];

export default function ExitInterviewSummary({ refreshKey = 0, open = false, onClose }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let live = true;
    adminRequest('/coordinator/exit-interviews/summary')
      .then(d => { if (live) setData(d); }).catch(() => { if (live) setData({ failed: true }); });
    return () => { live = false; };
  }, [refreshKey, open]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = e => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  if (!open) return null;
  const rows = [...(data?.companies || [])].sort((a, b) => Number(a.hidden) - Number(b.hidden) || b.responses - a.responses);
  // Right drawer: one card per company.
  return createPortal(<div className="wu-drawer-wrap" role="presentation" onClick={e => { if (e.target === e.currentTarget) onClose?.(); }}>
    <aside className="wu-drawer" role="dialog" aria-modal="true" aria-label="Company feedback from exit interviews">
      <header className="wu-drawer-head">
        <div><h3>Company feedback</h3><p>From students’ exit interviews. Scores show once {data?.minResponses || 3} or more interns from a company answered.</p></div>
        <button type="button" className="plt-x wu-drawer-x" onClick={onClose} aria-label="Close"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg></button>
      </header>
      <div className="wu-drawer-body">
        {!data ? <p className="wu-empty">Loading…</p>
          : data.failed ? <p className="wu-empty">Couldn’t load company feedback. Try again later.</p>
          : !rows.length ? <p className="wu-empty">No exit interviews yet. They appear here after students finish their hours.</p>
          : rows.map(r => <article key={r.companyId || r.companyName} className="wu-co">
            <div className="wu-co-top"><strong>{r.companyName}</strong><span>{r.responses} answer{r.responses === 1 ? '' : 's'}</span></div>
            {r.hidden ? <p className="wu-co-hidden">Not enough answers yet. Scores show at {data.minResponses}.</p> : <>
              <ul className="wu-co-scores">{COLS.map(([k, l]) => <li key={k}><span>{l}</span><b data-tone={r.averages[k] >= 4 ? 'good' : r.averages[k] < 3 ? 'low' : undefined}>{r.averages[k].toFixed(1)}</b></li>)}</ul>
              <div className="wu-co-rec"><span>Would recommend</span><b>{r.recommendRate}%</b></div>
            </>}
          </article>)}
      </div>
    </aside>
  </div>, document.body);
}
