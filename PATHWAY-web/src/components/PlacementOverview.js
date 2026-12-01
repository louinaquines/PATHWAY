import { useCallback, useEffect, useState } from 'react';
import { adminRequest } from '../adminApi';
import { showNotice, showSuccess } from '../successFx';
import Icon from './Icons';
import Pager from './Pager';
import CompanyStudentsPie from './CompanyStudentsPie';
import AlertDialog from './AlertDialog';

const nameOf = s => [s.lastName, s.firstName].filter(Boolean).join(', ') || s.queue?.name || 'Student';
const initials = n => String(n || '?').split(/[\s,]+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
const ago = value => { const t = Date.parse(value); if (!t) return ''; const d = Math.floor((Date.now() - t) / 86400000); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };

/* Top of the Placements screen: requests, unplaced students (bulk place) and company slots. */
export default function PlacementOverview({ section, summary, refreshKey, onApprove, onDecline, onOpenStudent, onAssigned, onOpenAssign }) {
  const [requests, setRequests] = useState([]);
  const [waiting, setWaiting] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [picked, setPicked] = useState([]);
  const [companyId, setCompanyId] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [wPage, setWPage] = useState(1);
  const [cPage, setCPage] = useState(1);
  const [hideFull, setHideFull] = useState(null);
  const [fullAsk, setFullAsk] = useState(null);   // { rec, studentId, company } when approving into a full company
  const base = '/coordinator/placement-workspace?sectionId=' + encodeURIComponent(section.id);
  const read = useCallback(async () => {
    const [r, w, c] = await Promise.all([
      adminRequest(base + '&view=students&queue=action&stage=placement').catch(() => ({ students: [] })),
      adminRequest(base + '&view=students&queue=waiting').catch(() => ({ students: [] })),
      adminRequest(base + '&view=companies&availability=active').catch(() => ({ companies: [] })),
    ]);
    setRequests((r.students || []).map(s => ({ student: s, task: (s.queue?.tasks || []).find(t => t.stage === 'placement' && t.record?.status === 'pending_review') })).filter(x => x.task));
    setWaiting(w.students || []);
    setCompanies(c.companies || []);
  }, [base]);
  useEffect(() => { read(); }, [read, refreshKey]);
  useEffect(() => { setPicked([]); setNote(''); }, [section.id]);

  const company = companies.find(c => c.id === companyId);
  const open = c => c.availableSlots == null ? null : c.availableSlots;
  const placeable = companies.filter(c => open(c) !== 0);
  const place = async () => {
    if (!company || !picked.length) return;
    const d = company.placementDefaults || {};
    if (!d.supervisorName || !d.supervisorEmail || !d.internshipRole || !d.workArrangement || !d.startDate || !d.endDate) {
      setNote(`${company.name} is missing its supervisor, role or dates. Add them in Companies, or use Assign placement.`); return;
    }
    if (open(company) != null && picked.length > open(company)) { setNote(`${company.name} only has ${open(company)} open slot${open(company) === 1 ? '' : 's'}.`); return; }
    setBusy(true); setNote('');
    const fields = { companyId: company.id, supervisorName: d.supervisorName, supervisorEmail: d.supervisorEmail, internshipRole: d.internshipRole, workArrangement: d.workArrangement, startDate: d.startDate, endDate: d.endDate };
    const failed = [];
    for (const id of picked) {
      try { await adminRequest('/coordinator/sections/' + encodeURIComponent(section.id) + '/placements/' + encodeURIComponent(id) + '/assign', { method: 'POST', body: JSON.stringify(fields), quietError: true }); }
      catch (e) { failed.push(e.message || 'Could not place'); }
    }
    setBusy(false);
    setNote(failed.length ? `${picked.length - failed.length} placed, ${failed.length} failed: ${failed[0]}` : `${picked.length} student${picked.length === 1 ? '' : 's'} placed at ${company.name}.`);
    if (failed.length) showNotice(`${picked.length - failed.length} placed, ${failed.length} failed: ${failed[0]}`, 'Some students were not placed');
    else showSuccess(`${picked.length} student${picked.length === 1 ? '' : 's'} placed`, `At ${company.name}.`);
    setPicked([]); await read(); onAssigned?.();
  };
  const toggle = id => setPicked(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const wPages = Math.max(1, Math.ceil(waiting.length / 5)); const wCur = Math.min(wPage, wPages);
  const shownWaiting = waiting.slice((wCur - 1) * 5, wCur * 5);
  const placed = Number(summary?.assigned || 0); const total = placed + Number(summary?.waiting || 0) + Number(summary?.needsReview || 0);

  const totalOpenSlots = companies.reduce((a, c) => a + (open(c) || 0), 0);
  const jump = id => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const tiles = [
    // Same total as the chart: placed + waiting + requests (the summary can count a requester twice).
    ['Placed', <>{placed}<small> / {placed + waiting.length + requests.length}</small></>, (placed + waiting.length + requests.length) ? Math.round((placed / (placed + waiting.length + requests.length)) * 100) : 0, 'plo-pie'],
    ['No company yet', waiting.length, null, 'plo-waiting', waiting.length > 0],
    ['Requests', requests.length, null, 'plo-requests', requests.length > 0],
    ['Open slots', totalOpenSlots, null, 'plo-pie', false, `across ${companies.length} compan${companies.length === 1 ? 'y' : 'ies'}`],
  ];
  return <div className="plo2">
    <div className="plo-tiles">
      {tiles.map(([label, value, pct, target, alert, sub]) => <button key={label} type="button" className="plo-tile" onClick={() => jump(target)}>
        <span className="plo-tile-label">{alert && <i className="plo-dot" aria-hidden="true" />}{label}</span>
        <strong>{value}</strong>
        {pct != null ? <span className="plo-tile-bar" aria-hidden="true"><b style={{ width: `${pct}%` }} /></span> : <small>{sub || (alert ? 'Needs your action' : 'All clear')}</small>}
      </button>)}
    </div>
  <div className="plo">
    <div className="plo-main">
      <div className="plo-todo">
      <header className="plo-todo-head"><h3>To do</h3><span>{requests.length + waiting.length ? `${requests.length + waiting.length} student${requests.length + waiting.length === 1 ? '' : 's'} need a company` : 'Nothing waiting'}</span></header>
      {!requests.length && !waiting.length && <p className="plo-allgood">Every student has a company. Nice work.</p>}
      {requests.length > 0 && <section id="plo-requests" className="plo-block">
        <h4>Requests <em>{requests.length}</em></h4>
        <div className="plo-card">
          {requests.map(({ student, task }) => { const n = nameOf(student); const rec = task.record;
            return <div key={student.id} className="plo-req">
              <i className="plo-av">{initials(n)}</i>
              <span className="plo-body"><strong>{n} <span className="plo-wants">wants {rec.companyName || 'a company'}</span></strong>
                <small>{(() => { const c = rec.companyId && companies.find(x => x.id === rec.companyId); const o = c ? open(c) : null;
                  return <>{!rec.companyId ? <b className="plo-pill" data-tone="mute">Not in your list</b> : o === 0 ? <b className="plo-pill" data-tone="warn">Full</b> : o != null ? <b className="plo-pill" data-tone="ok">{o} open</b> : null} asked {ago(rec.submittedAt || rec.createdAt) || 'recently'}</>; })()}</small></span>
              <button type="button" className="rq-btn" aria-label={'Details for ' + n} onClick={() => onOpenStudent(student.id)}>Details</button>
              <button type="button" className="rq-btn" onClick={() => onDecline ? onDecline(rec, student.id, n) : onOpenStudent(student.id)}>Say no</button>
              <button type="button" className="rq-btn rq-primary" onClick={() => { const c = rec.companyId && companies.find(x => x.id === rec.companyId); if (c && open(c) === 0) { setFullAsk({ rec, studentId: student.id, company: c.name }); return; } onApprove(rec, student.id); }}><Icon name="check" size={14} /> Approve</button>
            </div>; })}
        </div>
      </section>}
      {waiting.length > 0 && <section id="plo-waiting" className="plo-block">
        <h4>No company yet <em>{waiting.length}{waiting.length >= 25 ? '+' : ''}</em></h4>
        {waiting.length > 0 && <div className="plo-card">
          <div className="plo-bulk" data-on={picked.length > 0 || undefined}>
            {(() => { const all = waiting.length > 0 && waiting.every(s => picked.includes(s.id)); const some = !all && picked.length > 0;
              return <label className="plo-selectall"><input type="checkbox" checked={all} ref={el => { if (el) el.indeterminate = some; }}
                aria-label={all ? 'Clear selection' : `Select all ${waiting.length} students`} onChange={() => setPicked(all ? [] : waiting.map(s => s.id))} />Select all</label>; })()}
            <span className="plo-bulk-hint">{picked.length ? `${picked.length} picked` : 'Pick students'}</span>
            <span className="plo-grow" />
            <label className="plo-place">Place them at
              <select value={companyId} onChange={e => { setCompanyId(e.target.value); setNote(''); }} aria-label="Company to place students at">
                <option value="">Choose a company</option>
                {placeable.map(c => <option key={c.id} value={c.id}>{c.name}{open(c) != null ? ` · ${open(c)} open` : ''}</option>)}
              </select></label>
            <button type="button" className="rq-btn rq-primary" disabled={busy || !picked.length || !company} onClick={place}>{busy ? 'Placing…' : `Place ${picked.length || ''} student${picked.length === 1 ? '' : 's'}`.replace('  ', ' ')}</button>
          </div>
          {note && <p className="plo-note" role="status">{note} {/missing/.test(note) && <button type="button" className="rq-link" onClick={() => onOpenAssign(picked)}>Assign placement</button>}</p>}
          {shownWaiting.map(s => { const n = nameOf(s); const on = picked.includes(s.id);
            return <div key={s.id} className="plo-stu" data-on={on || undefined} onClick={() => toggle(s.id)}>
              <input type="checkbox" checked={on} aria-label={`Pick ${n}`} onClick={e => e.stopPropagation()} onChange={() => toggle(s.id)} />
              <i className="plo-av">{initials(n)}</i>
              <span className="plo-body"><strong>{n}</strong><small>{s.idNumber || 'No ID'}{s.status ? ` · ${s.status.replace(/_/g, ' ')}` : ''}</small></span>
              <button type="button" className="rq-link" onClick={e => { e.stopPropagation(); setPicked([s.id]); document.querySelector('.plo-place select')?.focus(); }}>Choose company</button>
            </div>; })}
          {waiting.length > 5 && <div className="plo-pager"><span>{(wCur - 1) * 5 + 1}–{Math.min(wCur * 5, waiting.length)} of {waiting.length}</span><Pager page={wCur} pages={wPages} onGo={setWPage} label="Students without a company" /></div>}
        </div>}
      </section>}
      </div>
    </div>
    <aside className="plo-side" id="plo-pie">
      {(() => {
        const hf = hideFull ?? companies.length > 5;
        const sorted = [...companies].sort((x, y) => { const ox = open(x) == null ? 1e6 : open(x); const oy = open(y) == null ? 1e6 : open(y); return oy - ox || String(x.name).localeCompare(String(y.name)); });
        const list = hf ? sorted.filter(c => open(c) !== 0) : sorted;
        const pages = Math.max(1, Math.ceil(list.length / 5)); const cur = Math.min(cPage, pages);
        const rows = list.slice((cur - 1) * 5, cur * 5);
        const totalOpen = companies.reduce((a, c) => a + (open(c) || 0), 0);
        const fullCount = companies.filter(c => open(c) === 0).length;
        return <>
          <div className="plo-side-head"><h3>Students by company</h3></div>
          <CompanyStudentsPie section={section} companies={companies} refreshKey={refreshKey} onOpenStudent={onOpenStudent} />
          <p className="plo-foot">{companies.length} compan{companies.length === 1 ? 'y' : 'ies'} · {totalOpen} open slot{totalOpen === 1 ? '' : 's'}{total > 0 ? ` · ${placed} of ${total} students placed` : ''}</p>
        </>;
      })()}
    </aside>
  </div>
    <AlertDialog open={Boolean(fullAsk)} tone="warning" title="Company is full"
      description={fullAsk ? `${fullAsk.company} has no open slots. Approve this request anyway?` : ''}
      confirmLabel="Approve anyway" onCancel={() => setFullAsk(null)}
      onConfirm={() => { const a = fullAsk; setFullAsk(null); onApprove(a.rec, a.studentId); }} />
  </div>;
}
