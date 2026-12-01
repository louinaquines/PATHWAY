// Turns a comprehensive OJT report into a downloadable PDF (pdfkit) or Word file (.doc HTML).
// Same sections and order as the coordinator portal's report.
const PDFDocument = require('pdfkit');

const RATING_LABELS = [['fit', 'The work matched my course'], ['supervisor', 'My supervisor guided me well'],
  ['safety', 'The workplace was safe and respectful'], ['workload', 'The workload was reasonable']];
const REFLECTION_LABELS = [['learned', 'What I learned (technical skills)'], ['people', 'Working with people (soft skills)'],
  ['challenge', 'My biggest challenge and how I handled it'], ['career', 'How OJT connects to my course and career']];
const REQ_STATUS = { approved: 'Approved', submitted: 'Submitted', pending: 'Submitted', needs_revision: 'Needs revision', rejected: 'Returned', not_submitted: 'Not submitted' };
const RECOMMEND = { yes: 'Yes', maybe: 'Maybe', no: 'No' };
const date = v => (v ? new Date(v).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' }) : '—');
const val = v => (v === null || v === undefined || v === '' ? '—' : String(v));
const label = k => k.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());

// One plain description of the report, used by both formats.
function sectionsOf(r) {
  const approved = r.requirements.filter(x => x.status === 'approved').length;
  const ev = r.evaluations?.[0];
  const s = [];
  s.push({ title: 'Summary', fields: [['Hours rendered', `${Math.round(r.hours.rendered)} of ${r.hours.required}`],
    ['Requirements approved', `${approved} of ${r.requirements.length}`], ['Journals approved', `${r.journals.approved} of ${r.journals.total}`],
    ['Supervisor rating', ev?.average != null ? `${ev.average.toFixed(2)} of 5` : '—']] });
  s.push({ title: '1. Student and placement', fields: [['Student', r.student.name], ['Student number', val(r.student.studentNumber)],
    ['Company', val(r.placement.company)], ['Company address', val(r.placement.address)], ['Supervisor', val(r.placement.supervisor)],
    ['Department or unit', val(r.placement.department)], ['Work setup', val(r.placement.workSetup)],
    ['Training period', `${date(r.placement.startDate)} – ${date(r.placement.endDate)}`]] });
  s.push({ title: '2. Hours and attendance', fields: [['Required hours', val(r.hours.required)], ['Rendered hours', `${Math.round(r.hours.rendered * 10) / 10} (${r.hours.percent}%)`],
    ['Days recorded', val(r.attendance.daysRecorded)], ['Days approved', val(r.attendance.daysApproved)], ['Late arrivals', val(r.attendance.late)],
    ['Excused days', val(r.attendance.excused)], ['First day', date(r.attendance.firstDay)], ['Last day', date(r.attendance.lastDay)]] });
  s.push({ title: '3. Requirements', table: { head: ['Requirement', 'Status', 'Submitted'],
    rows: r.requirements.map(x => [x.title, REQ_STATUS[x.status] || x.status, date(x.submittedAt)]) }, empty: 'No requirements were set for this section.' });
  s.push({ title: '4. Journals and logbook', fields: [['Entries submitted', val(r.journals.total)], ['Approved', val(r.journals.approved)],
    ['Waiting for review', val(r.journals.pending)], ['Returned', val(r.journals.returned)]],
    paras: r.journals.recent.map(j => [j.range, j.text]) });
  const evParas = []; let evTable = null; let lead = null;
  if (ev) {
    lead = (`${val(ev.supervisorName)}${ev.companyName ? ` · ${ev.companyName}` : ''} · submitted ${date(ev.submittedAt)}`);
    if (ev.ratings) evTable = { head: ['Criterion', 'Rating'], rows: [...Object.entries(ev.ratings).map(([k, v]) => [label(k), `${v} / 5`]),
      ...(ev.average != null ? [['Average', `${ev.average.toFixed(2)} / 5`]] : [])] };
    if (ev.comments) evParas.push(['Comments', ev.comments]);
  }
  s.push({ title: '5. Supervisor evaluation', lead, table: evTable, paras: evParas, empty: ev ? null : 'No supervisor evaluation has been submitted.' });
  const ex = r.exitInterview;
  s.push({ title: '6. Exit interview', table: ex ? { head: ['Question', 'Answer'], rows: [...RATING_LABELS.map(([k, l]) => [l, `${val(ex.ratings[k])} / 5`]),
    ['Would recommend this company', RECOMMEND[ex.recommend] || '—']] } : null,
    paras: ex ? [['Main tasks', ex.tasks], ...(ex.problems ? [['Problems met', ex.problems]] : []), ...(ex.suggestions ? [['Suggestions', ex.suggestions]] : [])] : [],
    empty: ex ? null : 'The exit interview has not been submitted.' });
  const rf = r.reflection && r.reflection.status !== 'draft' ? r.reflection : null;
  s.push({ title: '7. Reflection', paras: rf ? [...REFLECTION_LABELS.filter(([k]) => rf.answers[k]).map(([k, l]) => [l, rf.answers[k]]),
    ...(rf.coordinatorComment ? [['Coordinator comment', rf.coordinatorComment]] : [])] : [], empty: rf ? null : 'The reflection has not been submitted.' });
  s.push({ title: '8. Clearance', fields: [['Status', r.clearance.status === 'cleared' ? 'Cleared' : 'Not yet cleared'], ['Date cleared', date(r.clearance.clearedAt)],
    ['Cleared by', val(r.clearance.clearedBy)], ['Report generated', date(r.generatedAt)]] });
  return s;
}
const signers = r => [['Student', r.student.name], ['Company supervisor', r.placement.supervisor], ['OJT coordinator', r.clearance.clearedBy], ['Dean', '']];
const subtitle = r => [r.student.program, r.student.section, r.student.term].filter(Boolean).join(' · ');

function writePdf(r, out) {
  const doc = new PDFDocument({ size: 'LETTER', margins: { top: 54, bottom: 60, left: 54, right: 54 }, bufferPages: true,
    info: { Title: `OJT Report - ${r.student.name}`, Author: 'PATHWAY' } });
  doc.pipe(out);
  const W = doc.page.width - 108, L = 54;
  const ink = '#111827', mute = '#6B7280', line = '#D1D5DB';
  const ensure = h => { if (doc.y + h > doc.page.height - 70) doc.addPage(); };
  doc.fillColor('#0B5FD3').font('Helvetica-Bold').fontSize(8.5).text(`${val(r.student.department).toUpperCase()} · ON-THE-JOB TRAINING`, L, 54);
  doc.fillColor(ink).fontSize(18).text('Comprehensive OJT Report');
  doc.fillColor(mute).font('Helvetica').fontSize(9.5).text(subtitle(r) || '—');
  doc.fillColor(r.clearance.status === 'cleared' ? '#0B6B47' : mute).font('Helvetica-Bold').fontSize(9.5)
    .text(r.clearance.status === 'cleared' ? `Cleared ${date(r.clearance.clearedAt)}` : 'Not yet cleared', L, 58, { width: W, align: 'right' });
  doc.y = Math.max(doc.y, 110);
  doc.moveTo(L, doc.y + 4).lineTo(L + W, doc.y + 4).lineWidth(1.2).strokeColor(ink).stroke();
  doc.y += 12;
  const table = (head, rows) => {
    const cols = head.length === 3 ? [0.55, 0.22, 0.23] : [0.72, 0.28];
    const drawRow = (cells, bold) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(9);
      const hs = cells.map((c, i) => doc.heightOfString(String(c), { width: cols[i] * W - 10 }));
      const h = Math.max(...hs) + 8;
      if (!bold && doc.y + h > doc.page.height - 70) { doc.addPage(); drawRow(head, true); }
      else ensure(h);
      const y = doc.y; let x = L;
      if (bold) doc.rect(L, y, W, h).fill('#F3F4F6');
      cells.forEach((c, i) => { doc.fillColor(bold ? mute : ink).text(String(c), x + 5, y + 4, { width: cols[i] * W - 10 }); x += cols[i] * W; });
      doc.moveTo(L, y + h).lineTo(L + W, y + h).lineWidth(0.5).strokeColor(line).stroke();
      doc.y = y + h;
    };
    drawRow(head, true); rows.forEach(rw => drawRow(rw, false)); doc.y += 6;
  };
  for (const sec of sectionsOf(r)) {
    ensure(50);
    doc.x = L; doc.y += 8;
    doc.fillColor(ink).font('Helvetica-Bold').fontSize(12).text(sec.title, L, doc.y, { width: W });
    doc.moveTo(L, doc.y + 2).lineTo(L + W, doc.y + 2).lineWidth(0.5).strokeColor(line).stroke();
    doc.y += 8;
    if (sec.lead) { doc.fillColor(mute).font('Helvetica').fontSize(9).text(sec.lead, L, doc.y, { width: W }); doc.y += 4; }
    if (sec.fields) {
      for (let i = 0; i < sec.fields.length; i += 2) {
        ensure(30);
        const y = doc.y; let h = 0;
        sec.fields.slice(i, i + 2).forEach(([k, v], j) => {
          const x = L + j * (W / 2);
          doc.fillColor(mute).font('Helvetica').fontSize(8).text(k, x, y, { width: W / 2 - 10 });
          doc.fillColor(ink).font('Helvetica-Bold').fontSize(10).text(String(v), x, doc.y, { width: W / 2 - 10 });
          h = Math.max(h, doc.y - y);
        });
        doc.y = y + h + 6;
      }
    }
    if (sec.table && sec.table.rows.length) table(sec.table.head, sec.table.rows);
    for (const [k, v] of sec.paras || []) {
      ensure(30);
      if (k) doc.fillColor(ink).font('Helvetica-Bold').fontSize(9.5).text(k, L, doc.y, { width: W });
      doc.fillColor(ink).font('Helvetica').fontSize(9.5).text(String(v || ''), L, doc.y, { width: W });
      doc.y += 4;
    }
    if (sec.empty && !(sec.table && sec.table.rows.length) && !(sec.paras || []).length && !sec.fields) doc.fillColor(mute).font('Helvetica-Oblique').fontSize(9.5).text(sec.empty, L);
  }
  ensure(90); doc.y += 40;
  const sw = (W - 36) / 4, sy = doc.y;
  signers(r).forEach(([role, name], i) => {
    const x = L + i * (sw + 12);
    doc.fillColor(ink).font('Helvetica-Bold').fontSize(9).text(name || ' ', x, sy, { width: sw, align: 'center' });
    doc.moveTo(x, sy + 14).lineTo(x + sw, sy + 14).lineWidth(0.8).strokeColor(ink).stroke();
    doc.fillColor(mute).font('Helvetica').fontSize(8).text(role, x, sy + 18, { width: sw, align: 'center' });
  });
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i += 1) {
    doc.switchToPage(i);
    const bottom = doc.page.margins.bottom; doc.page.margins.bottom = 0;
    doc.fillColor('#9CA3AF').font('Helvetica').fontSize(7.5)
      .text(`PATHWAY OJT Management System · ${r.student.name} · Page ${i + 1} of ${range.count}`, L, doc.page.height - 40, { width: W, align: 'center', lineBreak: false });
    doc.page.margins.bottom = bottom;
  }
  doc.end();
}

const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function wordHtml(r) {
  const body = sectionsOf(r).map(sec => {
    let h = `<h2>${esc(sec.title)}</h2>`;
    if (sec.lead) h += `<p class="m">${esc(sec.lead)}</p>`;
    if (sec.fields) h += `<table class="f">${sec.fields.reduce((rows, f, i) => (i % 2 ? rows : [...rows, sec.fields.slice(i, i + 2)]), [])
      .map(pair => `<tr>${pair.map(([k, v]) => `<td><span>${esc(k)}</span><br><b>${esc(v)}</b></td>`).join('')}</tr>`).join('')}</table>`;
    if (sec.table && sec.table.rows.length) h += `<table class="t"><tr>${sec.table.head.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${sec.table.rows.map(rw => `<tr>${rw.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;
    for (const [k, v] of sec.paras || []) h += `<p>${k ? `<b>${esc(k)}.</b> ` : ''}${esc(v).replace(/\n/g, '<br>')}</p>`;
    if (sec.empty && !(sec.table && sec.table.rows.length) && !(sec.paras || []).length && !sec.fields) h += `<p class="m"><i>${esc(sec.empty)}</i></p>`;
    return h;
  }).join('');
  const signs = `<table class="s"><tr>${signers(r).map(([role, name]) => `<td><div class="l">${esc(name) || '&nbsp;'}</div><span>${esc(role)}</span></td>`).join('')}</tr></table>`;
  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head><meta charset="utf-8"><title>OJT Report - ${esc(r.student.name)}</title><style>
@page WordSection1 { size: 8.5in 11.0in; margin: 1in; } div.WordSection1 { page: WordSection1; }
body { font-family: Calibri, Arial, sans-serif; font-size: 11pt; color: #111; }
.k { font-size: 9pt; font-weight: bold; color: #0B5FD3; text-transform: uppercase; } h1 { font-size: 18pt; margin: 2pt 0; }
h2 { font-size: 12.5pt; margin: 14pt 0 4pt; border-bottom: 1px solid #999; } p { margin: 4pt 0; } .m, span { color: #555; font-size: 9.5pt; }
table { border-collapse: collapse; width: 100%; } .t th, .t td { border: 1px solid #bbb; padding: 3pt 6pt; text-align: left; vertical-align: top; font-size: 10pt; }
.t th { background: #eee; } .f td { width: 50%; padding: 3pt 0; vertical-align: top; } .s td { text-align: center; padding: 36pt 8pt 0; width: 25%; }
.l { border-bottom: 1px solid #000; font-weight: bold; }
</style></head><body><div class="WordSection1">
<p class="k">${esc(val(r.student.department))} · On-the-Job Training</p><h1>Comprehensive OJT Report</h1>
<p class="m">${esc(subtitle(r) || '—')}</p><p><b>${r.clearance.status === 'cleared' ? `Cleared ${esc(date(r.clearance.clearedAt))}` : 'Not yet cleared'}</b></p>
${body}${signs}<p class="m">PATHWAY OJT Management System · ${esc(r.student.name)} · generated ${esc(date(r.generatedAt))}</p></div></body></html>`;
}

module.exports = { writePdf, wordHtml };
