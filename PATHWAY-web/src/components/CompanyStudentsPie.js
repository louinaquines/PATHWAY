// Placements, right side: a donut of this section's placed students by company.
// Each company row has a slot ring (students placed out of total slots). The expand button opens a full view.
import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../firebase';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import Icon from './Icons';
import './CompanyStudentsPie.css';

const PALETTE = ['#0B5FD3', '#F2B705', '#3E8EF7', '#0C8A5F', '#8FB8F5', '#E07B39', '#6D4AD1', '#2BB3A3', '#C2362B', '#5B6B82'];
const UNPLACED = '#CBD5E1';
const CARD_LIMIT = 6;
const nameOf = s => [s.lastName, s.firstName].filter(Boolean).join(', ') || s.name || 'Student';
const initials = n => String(n || '?').split(/[\s,]+/).filter(Boolean).slice(0, 2).map(x => x[0]).join('').toUpperCase();
const fmtDate = (d, year) => new Date(d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', ...(year ? { year: 'numeric' } : {}) });

// Small donut used as the row's radio: fills by used / capacity.
function SlotRing({ color, used, cap, checked, size = 22 }) {
  const r = (size - 4) / 2, c = 2 * Math.PI * r;
  const ratio = cap > 0 ? Math.min(1, used / cap) : 0;
  return <svg className="csp-ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
    <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#E7ECF3" strokeWidth={checked ? 4 : 3}
      strokeDasharray={cap > 0 ? undefined : '2 2.5'} />
    {cap > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={checked ? 4 : 3} strokeLinecap="round"
      strokeDasharray={`${ratio * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} className="csp-ring-fill" />}
    {checked && <circle cx={size / 2} cy={size / 2} r={size / 2 - 8} fill={color} />}
  </svg>;
}

export default function CompanyStudentsPie({ section, companies = [], refreshKey = 0, onOpenStudent }) {
  const [students, setStudents] = useState(null);
  const [active, setActive] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('students');

  useEffect(() => {
    let live = true;
    setStudents(null);
    const stop = onSnapshot(query(collection(db, 'users'), where('role', '==', 'student'), where('sectionId', '==', section.id)),
      snap => { if (live) setStudents(snap.docs.map(d => ({ id: d.id, ...d.data() }))); },
      () => { if (live) setStudents(current => current || []); });
    return () => { live = false; stop(); };
  }, [section.id, refreshKey]);

  useEffect(() => {
    if (!expanded) return undefined;
    const onKey = e => { if (e.key === 'Escape') setExpanded(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);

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
      .map((row, i) => {
        const cap = Number(row.company?.capacity || 0);
        const used = cap > 0 ? Number(row.company?.occupiedSlots ?? row.students.length) : row.students.length;
        const open = row.company?.availableSlots != null ? Number(row.company.availableSlots) : (cap > 0 ? Math.max(0, cap - used) : null);
        return { ...row, color: PALETTE[i % PALETTE.length], cap, used, open };
      });
    return { slices: ordered, unplaced: notPlaced, total: list.length };
  }, [students, companies]);

  useEffect(() => { if (slices.length && !slices.some(s => s.key === active) && active !== 'unplaced') setActive(slices[0].key); }, [slices, active]);

  const hasData = students !== null && total > 0;
  const head = <header className="csp-head"><h3>Students by company</h3>
    {hasData && <button type="button" className="csp-expand" onClick={() => setExpanded(true)} aria-label="Expand students by company" title="Expand"><Icon name="expand" size={15} /></button>}</header>;
  if (students === null) return <div className="csp-card">{head}<p className="csp-empty">Loading placements…</p></div>;
  if (!total) return <div className="csp-card">{head}<p className="csp-empty">No students in this section yet.</p></div>;

  const placedCount = total - unplaced.length;
  const openTotal = slices.reduce((n, s) => n + (s.open || 0), 0);
  const fullCount = slices.filter(s => s.open === 0).length;
  const parts = [...slices.map(s => ({ key: s.key, name: s.name, value: s.students.length, color: s.color })),
    { key: 'unplaced', name: 'Not placed yet', value: unplaced.length, color: '#EEF1F5' }].filter(p => p.value > 0);
  const chosen = active === 'unplaced' ? { key: 'unplaced', name: 'Not placed yet', color: UNPLACED, students: unplaced } : slices.find(s => s.key === active);

  const donut = (big) => <div className={`csp-pie${big ? ' csp-pie-big' : ''}`}>
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie data={parts} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={big ? 82 : 62} outerRadius={big ? 124 : 92}
          paddingAngle={parts.length > 1 ? 3 : 0} isAnimationActive animationDuration={700} onClick={entry => setActive(entry?.key || entry?.payload?.key)}>
          {parts.map(p => <Cell key={p.key} fill={p.color} stroke="#fff" strokeWidth={2} style={{ cursor: 'pointer', outline: 'none' }}
            opacity={active && active !== p.key ? 0.45 : 1} />)}
        </Pie>
        <Tooltip position={{ x: 0, y: 0 }} cursor={false} wrapperStyle={{ zIndex: 5, outline: 'none' }}
          contentStyle={{ borderRadius: 10, border: '1px solid #E8EEF6', boxShadow: '0 6px 18px rgba(15,23,42,.12)', padding: '6px 10px', fontSize: 12.5 }}
          itemStyle={{ color: '#15213a', padding: 0 }} formatter={(value, name) => [`${value} student${value === 1 ? '' : 's'}`, name]} />
      </PieChart>
    </ResponsiveContainer>
    <div className="csp-center" aria-hidden="true"><strong>{placedCount}<small> / {total}</small></strong><span>students placed</span></div>
  </div>;

  const status = s => s.open == null ? null : <em data-full={s.open === 0 || undefined}>{s.open === 0 ? 'Full' : `${s.open} open`}</em>;
  const row = (s, big) => <li key={s.key}>
    <button type="button" role="radio" aria-checked={active === s.key} onClick={() => setActive(s.key)} title={s.name}>
      <SlotRing color={s.color} used={s.used} cap={s.cap} checked={active === s.key} />
      <span className="csp-name">{s.name}</span>
      <span className="csp-slots">{s.cap > 0 ? <><b>{s.students.length}</b> / {s.cap}{big ? ' slots' : ''}</> : <b>{s.students.length}</b>}</span>
      {big && <span className="csp-bar" aria-hidden="true">{s.cap > 0 && <u style={{ width: `${Math.min(100, (s.used / s.cap) * 100)}%`, background: s.color }} />}</span>}
      {status(s) || <span />}
    </button></li>;
  const unplacedRow = unplaced.length > 0 && <li className="csp-unplaced">
    <button type="button" role="radio" aria-checked={active === 'unplaced'} onClick={() => setActive('unplaced')}>
      <SlotRing color={UNPLACED} used={0} cap={0} checked={active === 'unplaced'} />
      <span className="csp-name">Not placed yet</span><span className="csp-slots"><b>{unplaced.length}</b></span><span /></button></li>;

  const detail = chosen && <div className="csp-detail">
    <div className="csp-detail-head"><span><i style={{ background: chosen.color }} />{chosen.name}</span>
      <small>{chosen.students.length} student{chosen.students.length === 1 ? '' : 's'}{chosen.cap > 0 ? ` · ${chosen.used} of ${chosen.cap} slots used` : ''}</small></div>
    {chosen.company?.placementDefaults && (chosen.company.placementDefaults.supervisorName || chosen.company.placementDefaults.startDate) && <p className="csp-meta">
      {chosen.company.placementDefaults.supervisorName && <span>Supervisor · {chosen.company.placementDefaults.supervisorName}</span>}
      {chosen.company.placementDefaults.startDate && <span>{fmtDate(chosen.company.placementDefaults.startDate)} – {chosen.company.placementDefaults.endDate ? fmtDate(chosen.company.placementDefaults.endDate, true) : '…'}</span>}
    </p>}
    <div className="csp-people">
      {chosen.students.map(s => <button key={s.id} type="button" className="csp-person" onClick={() => { setExpanded(false); onOpenStudent?.(s.id); }} title="Open placement">
        <i>{initials(nameOf(s))}</i><span>{nameOf(s)}</span></button>)}
    </div>
    {chosen.key === 'unplaced' && expanded && <button type="button" className="csp-link" onClick={() => { setExpanded(false); document.querySelector('.plo')?.scrollIntoView({ behavior: 'smooth' }); }}>Go to To do</button>}
  </div>;

  const cardList = slices.slice(0, CARD_LIMIT);
  const more = slices.length - cardList.length;
  const q = search.trim().toLowerCase();
  const modalList = slices.filter(s => !q || s.name.toLowerCase().includes(q)).sort((a, b) =>
    sort === 'open' ? (b.open ?? -1) - (a.open ?? -1) || a.name.localeCompare(b.name)
      : sort === 'az' ? a.name.localeCompare(b.name)
        : b.students.length - a.students.length || a.name.localeCompare(b.name));

  return <div className="csp-card">
    {head}
    <div className="csp-chart">{donut(false)}</div>
    <ul className="csp-legend" role="radiogroup" aria-label="Companies">
      {cardList.map(s => row(s, false))}
      {more > 0 && <li><button type="button" className="csp-more" onClick={() => setExpanded(true)}>+{more} more compan{more === 1 ? 'y' : 'ies'}</button></li>}
      {unplacedRow}
    </ul>
    {detail}

    {expanded && createPortal(
      <div className="admin-chart-overlay" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget) setExpanded(false); }}>
        <div className="admin-chart-modal csp-modal" role="dialog" aria-modal="true" aria-labelledby="csp-expanded-title">
          <div className="csp-modal-head">
            <div><h2 id="csp-expanded-title">Students by company</h2><p>{section.name || 'This section'} · {slices.length} compan{slices.length === 1 ? 'y' : 'ies'}</p></div>
            <button type="button" className="admin-chart-close" onClick={() => setExpanded(false)} aria-label="Close expanded chart"><Icon name="x" size={18} /></button>
          </div>
          <div className="csp-stats">
            <div><span>Placed</span><strong>{placedCount}<small> / {total}</small></strong></div>
            <div><span>Open slots</span><strong>{openTotal}</strong></div>
            <div><span>Full companies</span><strong>{fullCount}</strong></div>
          </div>
          <div className="csp-modal-body">
            <aside className="csp-modal-chart">{donut(true)}</aside>
            <section className="csp-modal-main">
              <div className="csp-tools">
                <label className="csp-search"><Icon name="search" size={15} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search company" aria-label="Search company" /></label>
                <div className="csp-sort" role="group" aria-label="Sort companies">
                  {[['students', 'Most students'], ['open', 'Most open'], ['az', 'A–Z']].map(([k, label]) =>
                    <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)}>{label}</button>)}
                </div>
              </div>
              <ul className="csp-legend csp-legend-big" role="radiogroup" aria-label="Companies">
                {modalList.map(s => row(s, true))}
                {!modalList.length && <li className="csp-none">No company matches “{search}”.</li>}
                {unplacedRow}
              </ul>
              {detail}
            </section>
          </div>
        </div>
      </div>, document.body)}
  </div>;
}
