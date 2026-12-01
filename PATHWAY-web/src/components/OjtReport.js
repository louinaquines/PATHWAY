// Comprehensive OJT report for one student: a print-ready A4 page with everything from placement to clearance.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { adminRequest } from '../adminApi';
import Icon from './Icons';
import { RATING_LABELS, REFLECTION_LABELS } from './OjtWrapUpReview';
import './OjtReport.css';

const REQ_STATUS = { approved: 'Approved', submitted: 'Submitted', pending: 'Submitted', needs_revision: 'Needs revision', rejected: 'Returned', not_submitted: 'Not submitted' };
const RECOMMEND = { yes: 'Yes', maybe: 'Maybe', no: 'No' };
const PAPER = {
  letter: { label: 'Letter', css: '8.5in 11in', word: '8.5in 11.0in', height: 11 },
  legal: { label: 'Legal', css: '8.5in 14in', word: '8.5in 14.0in', height: 14 },
};
const DPI = 96, MARGIN = 0.75, FOOTER = 28;

// Splits the report into paper-sized sheets: blocks flow onto the next sheet when they do not fit,
// section titles stay with what follows, and long tables continue on the next sheet with their header.
function paginate(source, target, paper, studentName) {
  target.innerHTML = '';
  const limit = (PAPER[paper].height - MARGIN * 2) * DPI - FOOTER;
  const sheets = [];
  let body;
  const newSheet = () => {
    const sheet = document.createElement('div');
    sheet.className = 'ojr-sheet'; sheet.dataset.paper = paper;
    body = document.createElement('div'); body.className = 'ojr-sheet-body';
    sheet.appendChild(body); target.appendChild(sheet); sheets.push(sheet);
  };
  const fits = () => body.scrollHeight <= limit;
  const blocks = [];
  for (const child of source.children) {
    if (child.tagName === 'SECTION' && child.classList.contains('ojr-sec')) [...child.children].forEach((n, i) => blocks.push({ node: n, keep: i === 0 }));
    else if (!child.classList.contains('ojr-foot')) blocks.push({ node: child });
  }
  newSheet();
  const placeTable = table => {
    const head = table.querySelector('thead');
    const rows = [...table.querySelectorAll('tbody > tr')];
    const shell = () => { const t = table.cloneNode(false); if (head) t.appendChild(head.cloneNode(true)); const tb = document.createElement('tbody'); t.appendChild(tb); body.appendChild(t); return tb; };
    let tb = shell();
    for (const row of rows) {
      const clone = row.cloneNode(true);
      tb.appendChild(clone);
      if (!fits() && tb.children.length > 1) { tb.removeChild(clone); newSheet(); tb = shell(); tb.appendChild(clone); }
      else if (!fits() && tb.children.length === 1 && body.children.length > 1) { tb.parentNode.remove(); newSheet(); tb = shell(); tb.appendChild(clone); }
    }
  };
  for (let i = 0; i < blocks.length; i += 1) {
    const { node, keep } = blocks[i];
    if (node.tagName === 'TABLE' && node.querySelector('tbody > tr + tr') && !node.classList.contains('ojr-summary') && !node.classList.contains('ojr-sign')) {
      const probe = node.cloneNode(true); body.appendChild(probe);
      if (fits()) continue;
      probe.remove();
      placeTable(node); continue;
    }
    const clone = node.cloneNode(true);
    if (keep) clone.dataset.keep = '1';
    body.appendChild(clone);
    if (!fits() && body.children.length > 1) {
      clone.remove();
      const carry = body.lastElementChild?.dataset.keep && body.children.length > 1 ? body.lastElementChild : null;
      if (carry) carry.remove();
      newSheet();
      if (carry) body.appendChild(carry);
      body.appendChild(clone);
    }
  }
  sheets.forEach((sheet, i) => {
    const foot = document.createElement('div');
    foot.className = 'ojr-sheet-foot';
    foot.textContent = `PATHWAY OJT Management System · ${studentName} · Page ${i + 1} of ${sheets.length}`;
    sheet.appendChild(foot);
  });
}

// Plain styles so the Word copy keeps the same layout (Word ignores most modern CSS).
const WORD_CSS = `body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; color: #111; }
h1 { font-size: 18pt; margin: 2pt 0; } h2 { font-size: 12.5pt; margin: 14pt 0 4pt; border-bottom: 1px solid #999; }
h3 { font-size: 11pt; margin: 8pt 0 2pt; } p { margin: 3pt 0; } .ojr-kicker { font-size: 9pt; font-weight: bold; text-transform: uppercase; }
.ojr-sub, .ojr-meta, .ojr-foot, dt, small, cite { color: #555; font-size: 9.5pt; }
table { border-collapse: collapse; width: 100%; } th, td { border: 1px solid #bbb; padding: 3pt 6pt; text-align: left; vertical-align: top; font-size: 10pt; }
th { background: #eee; } .ojr-num { text-align: right; } dl { margin: 0; } dt { margin-top: 4pt; } dd { margin: 0 0 2pt; font-weight: bold; }
.ojr-summary td span { display: block; font-size: 9pt; color: #555; } .ojr-summary td strong { font-size: 13pt; }
.ojr-stamp { border: 1px solid #333; padding: 4pt 8pt; } .ojr-sign td { border: none; text-align: center; padding-top: 30pt; }
.ojr-line { border-bottom: 1px solid #000; display: block; } blockquote { margin: 4pt 0; }`;
const date = (v, opts = { month: 'short', day: 'numeric', year: 'numeric' }) => (v ? new Date(v).toLocaleDateString('en-PH', opts) : '—');
const val = v => (v === null || v === undefined || v === '' ? '—' : v);

function Field({ label, children }) {
  return <div className="ojr-field"><dt>{label}</dt><dd>{children}</dd></div>;
}

function StudentBody({ r }) {
  const reqApproved = r.requirements.filter(x => x.status === 'approved').length;
  const evalMain = r.evaluations?.[0] || null;
  return <>
        <header className="ojr-head">
          <div>
            <p className="ojr-kicker">{val(r.student.department)} · On-the-Job Training</p>
            <h1>Comprehensive OJT Report</h1>
            <p className="ojr-sub">{[r.student.program, r.student.section, r.student.term].filter(Boolean).join(' · ') || '—'}</p>
          </div>
          <div className="ojr-stamp" data-cleared={r.clearance.status === 'cleared' || undefined}>
            <span>{r.clearance.status === 'cleared' ? 'Cleared' : 'Not yet cleared'}</span>
            <small>{r.clearance.status === 'cleared' ? date(r.clearance.clearedAt) : `Generated ${date(r.generatedAt)}`}</small>
          </div>
        </header>

        <table className="ojr-table ojr-summary"><tbody><tr>
          <td><span>Hours rendered</span><strong>{Math.round(r.hours.rendered)} of {r.hours.required}</strong></td>
          <td><span>Requirements approved</span><strong>{reqApproved} of {r.requirements.length}</strong></td>
          <td><span>Journals approved</span><strong>{r.journals.approved} of {r.journals.total}</strong></td>
          <td><span>Supervisor rating</span><strong>{evalMain?.average != null ? `${evalMain.average.toFixed(2)} of 5` : '—'}</strong></td>
        </tr></tbody></table>

        <section className="ojr-sec">
          <h2>1. Student and placement</h2>
          <dl className="ojr-grid">
            <Field label="Student">{r.student.name}</Field>
            <Field label="Student number">{val(r.student.studentNumber)}</Field>
            <Field label="Company">{val(r.placement.company)}</Field>
            <Field label="Company address">{val(r.placement.address)}</Field>
            <Field label="Supervisor">{val(r.placement.supervisor)}</Field>
            <Field label="Department or unit">{val(r.placement.department)}</Field>
            <Field label="Work setup">{val(r.placement.workSetup)}</Field>
            <Field label="Training period">{date(r.placement.startDate)} – {date(r.placement.endDate)}</Field>
          </dl>
        </section>

        <section className="ojr-sec">
          <h2>2. Hours and attendance</h2>
          <dl className="ojr-grid ojr-grid-4">
            <Field label="Required hours">{r.hours.required}</Field>
            <Field label="Rendered hours">{Math.round(r.hours.rendered * 10) / 10} ({r.hours.percent}%)</Field>
            <Field label="Days recorded">{r.attendance.daysRecorded}</Field>
            <Field label="Days approved">{r.attendance.daysApproved}</Field>
            <Field label="Late arrivals">{r.attendance.late}</Field>
            <Field label="Excused days">{r.attendance.excused}</Field>
            <Field label="First day">{date(r.attendance.firstDay)}</Field>
            <Field label="Last day">{date(r.attendance.lastDay)}</Field>
          </dl>
        </section>

        <section className="ojr-sec">
          <h2>3. Requirements</h2>
          {r.requirements.length ? <table className="ojr-table">
            <thead><tr><th>Requirement</th><th>Status</th><th>Submitted</th></tr></thead>
            <tbody>{r.requirements.map(x => <tr key={x.id}><td>{x.title}</td>
              <td><span className="ojr-chip" data-tone={x.status === 'approved' ? 'green' : x.status === 'not_submitted' ? 'mute' : 'amber'}>{REQ_STATUS[x.status] || x.status}</span></td>
              <td>{date(x.submittedAt)}</td></tr>)}</tbody>
          </table> : <p className="ojr-none">No requirements were set for this section.</p>}
        </section>

        <section className="ojr-sec">
          <h2>4. Journals and logbook</h2>
          <dl className="ojr-grid ojr-grid-4">
            <Field label="Entries submitted">{r.journals.total}</Field>
            <Field label="Approved">{r.journals.approved}</Field>
            <Field label="Waiting for review">{r.journals.pending}</Field>
            <Field label="Returned">{r.journals.returned}</Field>
          </dl>
          {r.journals.recent.length > 0 && <div className="ojr-quotes">
            <h3>Recent approved entries</h3>
            {r.journals.recent.map((j, i) => <blockquote key={i}><cite>{j.range}</cite><p>{j.text}</p></blockquote>)}
          </div>}
        </section>

        <section className="ojr-sec">
          <h2>5. Supervisor evaluation</h2>
          {r.evaluations.length ? r.evaluations.map((e, i) => <div key={i} className="ojr-eval">
            <p className="ojr-meta">{val(e.supervisorName)}{e.companyName ? ` · ${e.companyName}` : ''} · submitted {date(e.submittedAt)}</p>
            {e.ratings && <table className="ojr-table ojr-table-tight"><tbody>
              {Object.entries(e.ratings).map(([k, v]) => <tr key={k}><td>{k.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase())}</td><td className="ojr-num">{v} / 5</td></tr>)}
              {e.average != null && <tr className="ojr-total"><td>Average</td><td className="ojr-num">{e.average.toFixed(2)} / 5</td></tr>}
            </tbody></table>}
            {e.answers && !e.ratings && <p className="ojr-text">Submitted using the section's evaluation form.</p>}
            {e.comments && <p className="ojr-text"><b>Comments.</b> {e.comments}</p>}
          </div>) : <p className="ojr-none">No supervisor evaluation has been submitted.</p>}
        </section>

        <section className="ojr-sec">
          <h2>6. Exit interview</h2>
          {r.exitInterview ? <>
            <table className="ojr-table ojr-table-tight"><tbody>
              {RATING_LABELS.map(([k, label]) => <tr key={k}><td>{label}</td><td className="ojr-num">{val(r.exitInterview.ratings[k])} / 5</td></tr>)}
              <tr><td>Would recommend this company</td><td className="ojr-num">{RECOMMEND[r.exitInterview.recommend] || '—'}</td></tr>
            </tbody></table>
            <p className="ojr-text"><b>Main tasks.</b> {r.exitInterview.tasks}</p>
            {r.exitInterview.problems && <p className="ojr-text"><b>Problems met.</b> {r.exitInterview.problems}</p>}
            {r.exitInterview.suggestions && <p className="ojr-text"><b>Suggestions.</b> {r.exitInterview.suggestions}</p>}
          </> : <p className="ojr-none">The exit interview has not been submitted.</p>}
        </section>

        <section className="ojr-sec">
          <h2>7. Reflection</h2>
          {r.reflection && r.reflection.status !== 'draft' ? <>
            <p className="ojr-meta">{r.reflection.wordCount} words · {r.reflection.status === 'accepted' ? 'Accepted' : r.reflection.status === 'revision' ? 'Returned for revision' : 'Waiting for review'}</p>
            {REFLECTION_LABELS.map(([k, label]) => r.reflection.answers[k] && <div key={k} className="ojr-refl"><h3>{label}</h3><p>{r.reflection.answers[k]}</p></div>)}
            {r.reflection.coordinatorComment && <p className="ojr-text"><b>Coordinator comment.</b> {r.reflection.coordinatorComment}</p>}
          </> : <p className="ojr-none">The reflection has not been submitted.</p>}
        </section>

        <section className="ojr-sec">
          <h2>8. Clearance</h2>
          <dl className="ojr-grid">
            <Field label="Status">{r.clearance.status === 'cleared' ? 'Cleared' : 'Not yet cleared'}</Field>
            <Field label="Date cleared">{date(r.clearance.clearedAt)}</Field>
            <Field label="Cleared by">{val(r.clearance.clearedBy)}</Field>
            <Field label="Report generated">{date(r.generatedAt)}</Field>
          </dl>
        </section>

        <table className="ojr-sign"><tbody><tr>
          {[['Student', r.student.name], ['Company supervisor', r.placement.supervisor], ['OJT coordinator', r.clearance.clearedBy], ['Dean', '']].map(([role, name]) =>
            <td key={role}><span className="ojr-line">{name || '\u00a0'}</span><small>{role}</small></td>)}
        </tr></tbody></table>
        <footer className="ojr-foot">PATHWAY OJT Management System · {r.student.name} · generated {date(r.generatedAt)}</footer>
  </>;
}

function SectionBody({ r }) {
  const t = r.totals;
  return <>
    <header className="ojr-head">
      <div>
        <p className="ojr-kicker">{val(r.section.department)} · On-the-Job Training</p>
        <h1>Section OJT Summary</h1>
        <p className="ojr-sub">{[r.section.program, r.section.name, r.section.term].filter(Boolean).join(' · ') || '—'}</p>
      </div>
      <div className="ojr-stamp"><span>{t.cleared} of {t.students} cleared</span><small>Generated {date(r.generatedAt)}</small></div>
    </header>
    <table className="ojr-table ojr-summary"><tbody><tr>
      <td><span>Students</span><strong>{t.students}</strong></td>
      <td><span>Placed</span><strong>{t.placed} of {t.students}</strong></td>
      <td><span>Hours completed</span><strong>{t.hoursDone} of {t.students}</strong></td>
      <td><span>Average supervisor rating</span><strong>{t.averageRating != null ? `${t.averageRating.toFixed(2)} of 5` : '—'}</strong></td>
    </tr></tbody></table>
    <section className="ojr-sec">
      <h2>1. Overview</h2>
      <dl className="ojr-grid ojr-grid-4">
        <Field label="Required hours">{r.section.requiredHours}</Field>
        <Field label="Average hours rendered">{t.averageHours ?? '—'}</Field>
        <Field label="Cleared">{t.cleared}</Field>
        <Field label="Companies used">{r.companies.length}</Field>
      </dl>
    </section>
    <section className="ojr-sec">
      <h2>2. Companies</h2>
      {r.companies.length ? <table className="ojr-table">
        <thead><tr><th>Company</th><th className="ojr-num">Students</th><th className="ojr-num">Avg. rating</th><th className="ojr-num">Would recommend</th></tr></thead>
        <tbody>{r.companies.map(c => <tr key={c.name}><td>{c.name}</td><td className="ojr-num">{c.students}</td>
          <td className="ojr-num">{c.averageRating != null ? c.averageRating.toFixed(2) : '—'}</td>
          <td className="ojr-num">{c.exits ? `${c.recommendYes} of ${c.exits}` : '—'}</td></tr>)}</tbody>
      </table> : <p className="ojr-none">No students have been placed yet.</p>}
    </section>
    <section className="ojr-sec">
      <h2>3. Students</h2>
      <table className="ojr-table">
        <thead><tr><th>Student</th><th>Company</th><th className="ojr-num">Hours</th><th className="ojr-num">Rating</th><th>Clearance</th></tr></thead>
        <tbody>{r.students.map(x => <tr key={x.id}><td>{x.name}<br /><small>{x.studentNumber}</small></td><td>{x.company || '—'}</td>
          <td className="ojr-num">{Math.round(x.hoursRendered)} / {x.hoursRequired}</td>
          <td className="ojr-num">{x.rating != null ? x.rating.toFixed(2) : '—'}</td>
          <td>{x.cleared ? 'Cleared' : x.hoursDone ? 'Hours complete' : 'In progress'}</td></tr>)}</tbody>
      </table>
    </section>
    <table className="ojr-sign"><tbody><tr>
      {['Prepared by (OJT coordinator)', 'Noted by (Program head)', 'Approved by (Dean)'].map(role =>
        <td key={role}><span className="ojr-line">{'\u00a0'}</span><small>{role}</small></td>)}
    </tr></tbody></table>
  </>;
}

export default function OjtReport({ studentId, sectionId, onClose }) {
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');
  const [paper, setPaper] = useState('letter');
  const pageRef = useRef(null);
  const sheetsRef = useRef(null);

  useEffect(() => {
    let live = true;
    adminRequest(sectionId ? `/coordinator/sections/${encodeURIComponent(sectionId)}/ojt-summary` : `/coordinator/students/${encodeURIComponent(studentId)}/ojt-report`)
      .then(data => { if (live) setReport(data); })
      .catch(e => { if (live) setError(e?.message || 'Could not load the report.'); });
    return () => { live = false; };
  }, [studentId, sectionId]);

  useEffect(() => {
    const onKey = e => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    document.body.classList.add('ojr-open');
    return () => { window.removeEventListener('keydown', onKey); document.body.classList.remove('ojr-open'); };
  }, [onClose]);

  const print = () => {
    const old = document.title;
    if (report) document.title = fileName();
    window.print();
    document.title = old;
  };

  const fileName = () => (sectionId ? `OJT Section Summary - ${report?.section?.name || 'Section'}` : `OJT Report - ${report?.student?.name || 'Student'}`).replace(/[\\/:*?"<>|]+/g, '');
  const downloadWord = () => {
    if (!pageRef.current) return;
    const size = PAPER[paper].word;
    const html = `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>${fileName()}</title><style>@page WordSection1 { size: ${size}; margin: 1in; } div.WordSection1 { page: WordSection1; } ${WORD_CSS}</style></head>
<body><div class="WordSection1">${pageRef.current.innerHTML}</div></body></html>`;
    const url = URL.createObjectURL(new Blob(['\ufeff', html], { type: 'application/msword' }));
    const a = document.createElement('a');
    a.href = url; a.download = `${fileName()}.doc`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  useLayoutEffect(() => {
    if (!report || !pageRef.current || !sheetsRef.current) return undefined;
    const run = () => paginate(pageRef.current, sheetsRef.current, paper, sectionId ? report.section.name : report.student.name);
    run();
    const fonts = document.fonts?.ready;
    if (fonts) fonts.then(run);
    return undefined;
  }, [report, paper]);

  const r = report;

  return createPortal(<div className="ojr-overlay" role="dialog" aria-modal="true" aria-label="OJT report">
    <div className="ojr-toolbar">
      <strong>{sectionId ? 'Section OJT summary' : 'Comprehensive OJT report'}</strong>
      <span className="ojr-tools">
        <span className="ojr-paper" role="group" aria-label="Paper size">
          {Object.entries(PAPER).map(([k, p]) => <button key={k} type="button" aria-pressed={paper === k} onClick={() => setPaper(k)}>{p.label}</button>)}
        </span>
        <button type="button" className="ojr-btn" onClick={downloadWord} disabled={!r}><Icon name="download" size={15} /> Word</button>
        <button type="button" className="ojr-btn ojr-primary" onClick={print} disabled={!r}><Icon name="download" size={15} /> Print or save as PDF</button>
        <button type="button" className="ojr-btn" onClick={onClose} aria-label="Close report"><Icon name="x" size={16} /></button>
      </span>
    </div>
    <div className="ojr-scroll" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      {error && <div className="ojr-page ojr-msg">{error}</div>}
      {!error && !r && <div className="ojr-page ojr-msg">Building the report…</div>}
      {r && <style>{`@page { size: ${PAPER[paper].css}; margin: 0; }`}</style>}
      {r && <div className="ojr-sheets" ref={sheetsRef} />}
      {r && <article className="ojr-page ojr-source" data-paper={paper} ref={pageRef} aria-hidden="true">
        {sectionId ? <SectionBody r={r} /> : <StudentBody r={r} />}
      </article>}
    </div>
  </div>, document.body);
}
