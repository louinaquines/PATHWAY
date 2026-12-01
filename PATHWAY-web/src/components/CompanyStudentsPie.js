// Placements, right side: a donut of this section's placed students by company.
// Pick a company (slice or legend row) to see the students placed there and its open slots.
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icons';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import './CompanyStudentsPie.css';

const PALETTE = ['#0B5FD3', '#F2B705', '#3E8EF7', '#0C8A5F', '#8FB8F5', '#E07B39', '#6D4AD1', '#2BB3A3', '#C2362B', '#5B6B82'];
const UNPLACED = '#E3E8F0';
const nameOf = s => [s.lastName, s.firstName].filter(Boolean).join(', ') || s.name || 'Student';
const initials = n => String(n || '?').split(/[\s,]+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();


export default function CompanyStudentsPie({ section, companies = [], refreshKey = 0, onOpenStudent }) {
  const [students, setStudents] = useState(null);
  const [active, setActive] = useState(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!expanded) return undefined;
    const onKey = e => { if (e.key === 'Escape') setExpanded(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);
  useEffect(() => {
    let live = true;
    setStudents(null);
    // Live: the chart updates by itself as students are placed or moved.
    const stop = onSnapshot(query(collection(db, 'users'), where('role', '==', 'student'), where('sectionId', '==', section.id)),
      snap => { if (live) setStudents(snap.docs.map(d => ({ id: d.id, ...d.data() }))); },
      () => { if (live) setStudents(current => current || []); });
    return () => { live = false; stop(); };
  }, [section.id, refreshKey]);

  const { slices, unplaced, total } = useMemo(() => {
    const list = students || [];
    const byCompany = new Map();
    const notPlaced = [];
    for (const s of list) {
      if (s.placementStatus !== 'approved') { notPlaced.push(s); continue; }
      const company = companies.find(c => c.id === s.companyId);
      const key = s.companyId || s.companyName || s.company || 'other';
      if (!byCompany.has(key)) byCompany.set(key, { key, name: company?.name || s.companyName || s.company || 'Other company', company, students: [] });
      byCompany.get(key).students.push(s);
    }
    const ordered = [...byCompany.values()].sort((a, b) => b.students.length - a.students.length || a.name.localeCompare(b.name))
      .map((row, i) => ({ ...row, color: PALETTE[i % PALETTE.length] }));
    return { slices: ordered, unplaced: notPlaced, total: list.length };
  }, [students, companies]);

  useEffect(() => { if (slices.length && !slices.some(s => s.key === active) && active !== 'unplaced') setActive(slices[0].key); }, [slices, active]);

  const head = <header className="csp-head"><h3>Students by company</h3>
    {students !== null && students.length > 0 && <button type="button" className="csp-expand" onClick={() => setExpanded(true)} aria-label="Expand students by company" title="Expand"><Icon name="expand" size={15} /></button>}</header>;
  if (students === null) return <div className="csp-card">{head}<p className="csp-empty">Loading placements…</p></div>;
  if (!total) return <div className="csp-card">{head}<p className="csp-empty">No students in this section yet.</p></div>;

  const placedCount = total - unplaced.length;
  const parts = [...slices.map(s => ({ key: s.key, value: s.students.length, color: s.color })), { key: 'unplaced', value: unplaced.length, color: UNPLACED }].filter(p => p.value > 0);
  const chosen = active === 'unplaced' ? { key: 'unplaced', name: 'Not placed yet', color: UNPLACED, students: unplaced } : slices.find(s => s.key === active);
  const openOf = c => (c?.availableSlots == null ? null : Number(c.availableSlots));

  const renderBody = big => <>
    <div className="csp-chart">
      {/* Same interactive pie as the admin dashboard (recharts): hover for details, click a slice to pick it. */}
      <div className="csp-pie" style={big ? { height: 360 } : undefined}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={parts.map(p => ({ ...p, name: p.key === 'unplaced' ? 'Not placed yet' : slices.find(x => x.key === p.key)?.name }))}
              dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={big ? 100 : 62} outerRadius={big ? 160 : 92} paddingAngle={parts.length > 1 ? 3 : 0}
              isAnimationActive animationDuration={700} onClick={entry => setActive(entry?.key || entry?.payload?.key)}>
              {parts.map(p => <Cell key={p.key} fill={p.color} stroke="#fff" strokeWidth={2} style={{ cursor: 'pointer', outline: 'none' }}
                opacity={active && active !== p.key ? 0.5 : 1} />)}
            </Pie>
            <Tooltip position={{ x: 0, y: 0 }} cursor={false} wrapperStyle={{ zIndex: 5, outline: 'none' }}
              contentStyle={{ borderRadius: 10, border: '1px solid #E8EEF6', boxShadow: '0 6px 18px rgba(15,23,42,.12)', padding: '6px 10px', fontSize: 12.5 }}
              itemStyle={{ color: '#15213a', padding: 0 }} formatter={(value, name) => [`${value} student${value === 1 ? '' : 's'}`, name]} />
          </PieChart>
        </ResponsiveContainer>
        <div className="csp-center" aria-hidden="true"><strong>{placedCount}<small> / {total}</small></strong><span>students placed</span></div>
      </div>
    </div>

    <ul className="csp-legend" role="radiogroup" aria-label="Companies">
      {slices.map(s => { const o = openOf(s.company); return <li key={s.key}>
        <button type="button" role="radio" aria-checked={active === s.key} onClick={() => setActive(s.key)}>
          <i className="csp-radio" style={{ '--c': s.color }} /><span className="csp-name" title={s.name}>{s.name}</span>
          <b>{s.students.length}</b>{o != null && <em data-full={o === 0 || undefined}>{o === 0 ? 'Full' : `${o} open`}</em>}
        </button></li>; })}
      {unplaced.length > 0 && <li><button type="button" role="radio" aria-checked={active === 'unplaced'} onClick={() => setActive('unplaced')}>
          <i className="csp-radio" style={{ '--c': UNPLACED }} /><span className="csp-name">Not placed yet</span><b>{unplaced.length}</b></button></li>}
    </ul>

    {chosen && <div className="csp-detail">
      <div className="csp-detail-head"><span><i style={{ background: chosen.color }} />{chosen.name}</span>
        <small>{chosen.students.length} student{chosen.students.length === 1 ? '' : 's'}{chosen.company && openOf(chosen.company) != null ? ` · ${Number(chosen.company.occupiedSlots || 0)} of ${chosen.company.capacity} slots used` : ''}</small></div>
      {chosen.company?.placementDefaults && (chosen.company.placementDefaults.supervisorName || chosen.company.placementDefaults.startDate) && <p className="csp-meta">
        {chosen.company.placementDefaults.supervisorName && <span>Supervisor · {chosen.company.placementDefaults.supervisorName}</span>}
        {chosen.company.placementDefaults.startDate && <span>{new Date(chosen.company.placementDefaults.startDate).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })} – {chosen.company.placementDefaults.endDate ? new Date(chosen.company.placementDefaults.endDate).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : '…'}</span>}
      </p>}
      <div className="csp-people">
        {chosen.students.map(s => <button key={s.id} type="button" className="csp-person" onClick={() => onOpenStudent?.(s.id)} title="Open placement">
          <i>{initials(nameOf(s))}</i><span>{nameOf(s)}</span></button>)}
      </div>
    </div>}
  </>;

  return <div className="csp-card">
    {head}
    {renderBody(false)}
    {expanded && createPortal(
      <div className="admin-chart-overlay" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setExpanded(false); }}>
        <div className="admin-chart-modal csp-modal" role="dialog" aria-modal="true" aria-labelledby="csp-expanded-title">
          <div className="csp-modal-head"><div><h2 id="csp-expanded-title">Students by company</h2><p>{section.name || 'This section'} · {slices.length} compan{slices.length === 1 ? 'y' : 'ies'} · {placedCount} of {total} placed</p></div>
            <button type="button" className="admin-chart-close" onClick={() => setExpanded(false)} aria-label="Close expanded chart"><Icon name="x" size={18} /></button></div>
          <div className="csp-modal-body">{renderBody(true)}</div>
        </div>
      </div>, document.body)}
  </div>;
}
