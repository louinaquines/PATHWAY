// Placements, right side: a donut of this section's placed students by company.
// Pick a company (slice or legend row) to see the students placed there and its open slots.
import { useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import './CompanyStudentsPie.css';

const PALETTE = ['#0B5FD3', '#F2B705', '#3E8EF7', '#0C8A5F', '#8FB8F5', '#E07B39', '#6D4AD1', '#2BB3A3', '#C2362B', '#5B6B82'];
const UNPLACED = '#E3E8F0';
const nameOf = s => [s.lastName, s.firstName].filter(Boolean).join(', ') || s.name || 'Student';
const initials = n => String(n || '?').split(/[\s,]+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();

function arc(cx, cy, r, start, end) {
  const large = end - start > Math.PI ? 1 : 0;
  const x1 = cx + r * Math.cos(start), y1 = cy + r * Math.sin(start);
  const x2 = cx + r * Math.cos(end), y2 = cy + r * Math.sin(end);
  return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
}

export default function CompanyStudentsPie({ section, companies = [], refreshKey = 0, onOpenStudent }) {
  const [students, setStudents] = useState(null);
  const [active, setActive] = useState(null);
  const [drawn, setDrawn] = useState(false);
  useEffect(() => { const t = setTimeout(() => setDrawn(true), 60); return () => clearTimeout(t); }, []);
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

  const head = <header className="csp-head"><h3>Students by company</h3><span className="csp-live"><i aria-hidden="true" />Live</span></header>;
  if (students === null) return <div className="csp-card">{head}<p className="csp-empty">Loading placements…</p></div>;
  if (!total) return <div className="csp-card">{head}<p className="csp-empty">No students in this section yet.</p></div>;

  const placedCount = total - unplaced.length;
  const parts = [...slices.map(s => ({ key: s.key, value: s.students.length, color: s.color })), { key: 'unplaced', value: unplaced.length, color: UNPLACED }].filter(p => p.value > 0);
  const size = 200, cx = size / 2, cy = size / 2, r = 74, stroke = 24;
  let angle = -Math.PI / 2;
  const segs = parts.map(p => {
    const sweep = (p.value / total) * Math.PI * 2;
    const seg = { ...p, start: angle, end: angle + sweep };
    angle += sweep;
    return seg;
  });
  const chosen = active === 'unplaced' ? { key: 'unplaced', name: 'Not placed yet', color: UNPLACED, students: unplaced } : slices.find(s => s.key === active);
  const openOf = c => (c?.availableSlots == null ? null : Number(c.availableSlots));

  return <div className="csp-card">
    {head}
    <div className="csp-chart">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${placedCount} of ${total} students placed, across ${slices.length} companies`}>
        <g transform={`rotate(-90 ${cx} ${cy})`}>
          <circle cx={cx} cy={cy} r={r} fill="none" stroke="#F1F4F9" strokeWidth={stroke} />
          {segs.map(seg => {
            const circ = 2 * Math.PI * r;
            const gap = segs.length > 1 ? 2 : 0;
            const len = Math.max(0, ((seg.end - seg.start) / (Math.PI * 2)) * circ - gap);
            const offset = -((seg.start + Math.PI / 2) / (Math.PI * 2)) * circ;
            const on = active === seg.key;
            return <circle key={seg.key} cx={cx} cy={cy} r={r} fill="none" stroke={seg.color}
              strokeWidth={on ? stroke + 8 : stroke} strokeDasharray={`${drawn ? len : 0} ${circ}`} strokeDashoffset={offset}
              opacity={active && !on ? 0.5 : 1} onClick={() => setActive(seg.key)} className="csp-seg">
              <title>{seg.key === 'unplaced' ? 'Not placed yet' : slices.find(x => x.key === seg.key)?.name}: {seg.value}</title></circle>;
          })}
        </g>
        <text x={cx} y={cy - 2} textAnchor="middle" className="csp-big">{placedCount}<tspan className="csp-of"> / {total}</tspan></text>
        <text x={cx} y={cy + 20} textAnchor="middle" className="csp-small">students placed</text>
      </svg>
    </div>

    <ul className="csp-legend">
      {slices.map(s => { const o = openOf(s.company); return <li key={s.key}>
        <button type="button" aria-pressed={active === s.key} onClick={() => setActive(s.key)}>
          <i style={{ background: s.color }} /><span className="csp-name" title={s.name}>{s.name}</span>
          <b>{s.students.length}</b>{o != null && <em data-full={o === 0 || undefined}>{o === 0 ? 'Full' : `${o} open`}</em>}
          {s.company?.capacity > 0 && <span className="csp-slotbar" aria-label={`${Number(s.company.occupiedSlots || 0)} of ${s.company.capacity} slots used`}><u style={{ width: `${Math.min(100, (Number(s.company.occupiedSlots || 0) / s.company.capacity) * 100)}%`, background: s.color }} /></span>}
        </button></li>; })}
      {unplaced.length > 0 && <li><button type="button" aria-pressed={active === 'unplaced'} onClick={() => setActive('unplaced')}>
        <i style={{ background: UNPLACED }} /><span className="csp-name">Not placed yet</span><b>{unplaced.length}</b><span /></button></li>}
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
  </div>;
}
