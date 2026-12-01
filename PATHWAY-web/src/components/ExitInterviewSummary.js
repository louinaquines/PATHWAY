// Company feedback from exit interviews. Averages appear only after 3+ interns answered.
import { useEffect, useState } from 'react';
import { adminRequest } from '../adminApi';
import './OjtWrapUp.css';

const COLS = [['fit', 'Course fit'], ['supervisor', 'Supervisor'], ['safety', 'Safe workplace'], ['workload', 'Workload']];

export default function ExitInterviewSummary({ refreshKey = 0 }) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let live = true;
    adminRequest('/coordinator/exit-interviews/summary')
      .then(d => { if (live) setData(d); }).catch(() => { if (live) setData({ failed: true }); });
    return () => { live = false; };
  }, [refreshKey]);
  if (!data || data.failed || !data.companies?.length) return null;
  const rows = [...data.companies].sort((a, b) => Number(a.hidden) - Number(b.hidden) || b.responses - a.responses);
  return <section className="wu-summary" aria-label="Company feedback from exit interviews">
    <header><h3>Company feedback</h3><p>From students’ exit interviews. Averages show once {data.minResponses} or more interns answered.</p></header>
    <div className="wu-sum-table" role="table">
      <div className="wu-sum-row wu-sum-head" role="row"><span role="columnheader">Company</span>{COLS.map(([, l]) => <span key={l} role="columnheader">{l}</span>)}<span role="columnheader">Would recommend</span><span role="columnheader">Answers</span></div>
      {rows.map(r => <div key={r.companyId || r.companyName} className="wu-sum-row" role="row">
        <span role="cell"><strong>{r.companyName}</strong></span>
        {r.hidden ? <span role="cell" className="wu-sum-hidden">Not enough answers yet</span>
          : <>{COLS.map(([k]) => <span key={k} role="cell" data-tone={r.averages[k] >= 4 ? 'good' : r.averages[k] < 3 ? 'low' : undefined}>{r.averages[k].toFixed(1)}</span>)}
            <span role="cell">{r.recommendRate}%</span></>}
        <span role="cell">{r.responses}</span>
      </div>)}
    </div>
  </section>;
}
