// Comprehensive OJT report: one read-only summary of a student's whole OJT for the coordinator
// (or an admin in the same department). Assembled on request from existing records.
const crypto = require('crypto');
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const fail = (status, message) => Object.assign(new Error(message), { status });
const nameOf = (s = {}) => [s.firstName, s.lastName].filter(Boolean).join(' ').trim() || String(s.fullName || s.name || '').trim() || 'Student';
const iso = v => (v && typeof v.toDate === 'function' ? v.toDate().toISOString() : (typeof v === 'string' ? v : null));
const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);

async function buildReport(db, studentId, s, section = {}) {
  const userRef = db.collection('users').doc(studentId);
  const companyId = s.companyId || s.assignedCompanyId || null;

  const [companySnap, reqSnap, attSnap, logSnap, evalSnap, exitSnap, reflSnap, termSnap] = await Promise.all([
    companyId && ID.test(companyId) ? db.collection('companies').doc(companyId).get() : null,
    s.sectionId ? db.collection('sections').doc(s.sectionId).collection('requirements').get() : null,
    userRef.collection('attendance').limit(500).get(),
    userRef.collection('logbook').limit(300).get(),
    db.collection('evaluations').where('studentId', '==', studentId).limit(20).get(),
    db.collection('exitInterviews').doc(studentId).get(),
    db.collection('reflections').doc(studentId).get(),
    section.termId && ID.test(section.termId) ? db.collection('academicTerms').doc(section.termId).get() : null,
  ]);
  const company = companySnap?.exists ? companySnap.data() : {};
  const defaults = company.placementDefaults || {};

  const submitted = s.requirements || {};
  const requirements = (reqSnap?.docs || []).map(d => {
    const r = d.data(); const mine = submitted[d.id] || {};
    return { id: d.id, title: r.label || r.title || r.name || 'Requirement', status: mine.status || 'not_submitted',
      submittedAt: iso(mine.submittedAt), reviewedAt: iso(mine.reviewedAt || mine.approvedAt), order: num(r.order) };
  }).sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

  const days = attSnap.docs.map(d => d.data()).filter(a => a.date);
  const hoursLogged = days.reduce((n, a) => n + num(a.hoursToday), 0);
  const attendance = {
    daysRecorded: days.length,
    daysApproved: days.filter(a => a.status === 'approved').length,
    late: days.filter(a => a.late === true || a.isLate === true).length,
    excused: days.filter(a => a.excused === true || a.status === 'excused').length,
    hoursLogged: Math.round(hoursLogged * 10) / 10,
    firstDay: days.map(a => a.date).sort()[0] || null,
    lastDay: days.map(a => a.date).sort().slice(-1)[0] || null,
  };

  const entries = logSnap.docs.map(d => d.data());
  const journals = {
    total: entries.length,
    approved: entries.filter(e => e.status === 'approved').length,
    pending: entries.filter(e => e.status === 'pending' || e.status === 'submitted').length,
    returned: entries.filter(e => e.status === 'rejected' || e.status === 'needs_revision').length,
    frequency: entries[0]?.frequency || null,
    recent: entries.filter(e => e.status === 'approved').sort((a, b) => String(b.periodEnd || '').localeCompare(String(a.periodEnd || '')))
      .slice(0, 3).map(e => ({ range: e.weekRange || e.periodEnd || '', text: String(e.refined || e.rawNotes || '').slice(0, 400) })),
  };

  const evaluations = evalSnap.docs.map(d => d.data()).filter(e => e.submittedAt).map(e => {
    const ratings = e.ratings || null;
    const vals = ratings ? Object.values(ratings).map(Number).filter(Number.isFinite) : [];
    return { supervisorName: e.supervisorName || null, companyName: e.companyName || null, submittedAt: iso(e.submittedAt),
      ratings, average: vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 100) / 100 : null,
      comments: e.comments || null, answers: e.answers || null, formDefinition: e.formDefinition || null };
  });

  const exit = exitSnap.exists ? exitSnap.data() : null;
  const refl = reflSnap.exists ? reflSnap.data() : null;
  const requiredHours = num(s.hoursRequired || section.hoursRequired || 486);

  const report = {
    generatedAt: new Date().toISOString(),
    student: { id: studentId, name: nameOf(s), studentNumber: s.studentId || s.username || '', email: s.email || '',
      program: section.program || s.program || '', department: s.department || '', section: section.name || '',
      term: termSnap?.exists ? (termSnap.data().name || termSnap.data().label || '') : '' },
    placement: { company: company.name || s.companyName || s.company || '', address: company.address || '',
      supervisor: defaults.supervisorName || s.supervisorName || '', supervisorEmail: defaults.supervisorEmail || '',
      department: defaults.department || s.placementDepartment || '', workSetup: defaults.workSetup || s.workSetup || '',
      startDate: defaults.startDate || s.startDate || null, endDate: defaults.endDate || s.endDate || null },
    hours: { required: requiredHours, rendered: num(s.hoursRendered), percent: requiredHours ? Math.min(100, Math.round((num(s.hoursRendered) / requiredHours) * 100)) : 0 },
    attendance, requirements, journals, evaluations,
    exitInterview: exit?.submittedAt ? { ratings: exit.ratings || {}, recommend: exit.recommend || null, tasks: exit.tasks || '',
      problems: exit.problems || '', suggestions: exit.suggestions || '', submittedAt: exit.submittedAt } : null,
    reflection: refl ? { status: refl.status || 'draft', answers: refl.answers || {}, wordCount: num(refl.wordCount),
      submittedAt: refl.submittedAt || null, coordinatorComment: refl.coordinatorComment || '' } : null,
    clearance: { status: s.clearanceStatus || 'not_cleared', clearedAt: iso(s.clearedAt), clearedBy: null },
  };
  if (s.clearedBy && ID.test(s.clearedBy)) {
    const by = await db.collection('users').doc(s.clearedBy).get();
    if (by.exists) report.clearance.clearedBy = nameOf(by.data());
  }  return report;
}

// Saves the report as it stood at clearance, so later edits do not change the final record.
async function saveSnapshot(db, studentId) {
  const snap = await db.collection('users').doc(studentId).get();
  if (!snap.exists) return;
  const s = snap.data();
  const section = s.sectionId && ID.test(s.sectionId) ? ((await db.collection('sections').doc(s.sectionId).get()).data() || {}) : {};
  const report = await buildReport(db, studentId, s, section);
  await db.collection('ojtReports').doc(studentId).set({ ...report, snapshotAt: new Date().toISOString(), studentId, sectionId: s.sectionId || null, department: s.department || null });
}

async function reportFor(db, studentId, s, section) {
  if (s.clearanceStatus === 'cleared') {
    const saved = await db.collection('ojtReports').doc(studentId).get();
    if (saved.exists) { const { studentId: _a, sectionId: _b, department: _c, ...rest } = saved.data(); return { ...rest, snapshot: true }; }
  }
  return buildReport(db, studentId, s, section);
}

function installOjtReport({ app, db, requireUser, requireStaff, coordinatorSection, audit }) {
  app.get('/coordinator/students/:studentId/ojt-report', requireStaff, async (req, res) => {
    try {
      const { studentId } = req.params;
      if (!ID.test(studentId || '')) throw fail(400, 'Invalid student.');
      const userRef = db.collection('users').doc(studentId);
      const userSnap = await userRef.get();
      if (!userSnap.exists || userSnap.data().role !== 'student') throw fail(404, 'Student not found.');
      const s = userSnap.data();
      if (s.department !== req.staff.data.department) throw fail(403, 'This student is not in your department.');
      let sectionSnap;
      if (req.staff.role === 'coordinator') {
        if (!s.sectionId || !ID.test(s.sectionId)) throw fail(403, 'This student is not in your sections.');
        sectionSnap = await coordinatorSection(req, s.sectionId);
      } else if (req.staff.role === 'admin') {
        sectionSnap = s.sectionId && ID.test(s.sectionId) ? await db.collection('sections').doc(s.sectionId).get() : null;
      } else throw fail(403, 'Staff access required.');
      const section = sectionSnap?.exists ? sectionSnap.data() : {};
      const report = await reportFor(db, studentId, s, section);
      await db.runTransaction(async tx => audit(tx, { actorId: req.staff.uid, actorRole: req.staff.role, action: 'ojt_report.viewed',
        targetType: 'users', targetId: studentId, details: { sectionId: s.sectionId || null } }));
      res.set('Cache-Control', 'private, no-store').json(report);
    } catch (error) {
      if (!error.status) console.error('OJT report failed:', error);
      res.status(error.status || 500).json({ error: error.status ? error.message : 'Could not build the OJT report.' });
    }
  });
  // The student's own report, available once they are cleared.
  app.get('/student/ojt-report', requireUser, async (req, res) => {
    try {
      if (req.user.role !== 'student') throw fail(403, 'Student access required.');
      const s = req.user.data;
      if (s.clearanceStatus !== 'cleared') throw fail(409, 'Your OJT report opens once your coordinator clears you.');
      const section = s.sectionId && ID.test(s.sectionId) ? ((await db.collection('sections').doc(s.sectionId).get()).data() || {}) : {};
      const report = await reportFor(db, req.user.uid, s, section);
      res.set('Cache-Control', 'private, no-store').json(report);
    } catch (error) {
      if (!error.status) console.error('Student OJT report failed:', error);
      res.status(error.status || 500).json({ error: error.status ? error.message : 'Could not load your OJT report.' });
    }
  });

  // Downloads of the student's own report.
  async function sendFile(res, uid, s, kind, actorRole = 'student') {
    if (s.clearanceStatus !== 'cleared') throw fail(409, 'Your OJT report opens once your coordinator clears you.');
    const section = s.sectionId && ID.test(s.sectionId) ? ((await db.collection('sections').doc(s.sectionId).get()).data() || {}) : {};
    const report = await reportFor(db, uid, s, section);
    await db.runTransaction(async tx => audit(tx, { actorId: uid, actorRole, action: 'ojt_report.viewed',
      targetType: 'users', targetId: uid, details: { kind } }));
    const base = `OJT Report - ${report.student.name}`.replace(/[^A-Za-z0-9 ._-]+/g, '').trim() || 'OJT Report';
    res.set('Cache-Control', 'private, no-store');
    const { writePdf, wordHtml } = require('./ojtReportDocs');
    if (kind === 'pdf') {
      res.set('Content-Type', 'application/pdf').set('Content-Disposition', `attachment; filename="${base}.pdf"`);
      writePdf(report, res);
    } else {
      res.set('Content-Type', 'application/msword').set('Content-Disposition', `attachment; filename="${base}.doc"`);
      res.send('\ufeff' + wordHtml(report));
    }
  }
  const failed = res => error => {
    if (!error.status) console.error('OJT report download failed:', error);
    if (!res.headersSent) res.status(error.status || 500).json({ error: error.status ? error.message : 'Could not create the file.' });
  };
  const studentFile = kind => (req, res) => {
    if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required.' });
    return sendFile(res, req.user.uid, req.user.data, kind).catch(failed(res));
  };
  app.get('/student/ojt-report.pdf', requireUser, studentFile('pdf'));
  app.get('/student/ojt-report.doc', requireUser, studentFile('doc'));

  // Short-lived download link so the phone's browser can save the file straight to Downloads.
  const hash = token => crypto.createHash('sha256').update(token).digest('hex');
  app.post('/student/ojt-report/download-link', requireUser, async (req, res) => {
    try {
      if (req.user.role !== 'student') throw fail(403, 'Student access required.');
      const kind = req.body?.kind === 'doc' ? 'doc' : 'pdf';
      if (req.user.data.clearanceStatus !== 'cleared') throw fail(409, 'Your OJT report opens once your coordinator clears you.');
      const token = crypto.randomBytes(32).toString('hex');
      await db.collection('ojtReportLinks').doc(hash(token)).set({ studentId: req.user.uid, kind,
        expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(), createdAt: new Date().toISOString() });
      res.set('Cache-Control', 'no-store').json({ path: `/ojt-report/download?t=${token}` });
    } catch (error) { failed(res)(error); }
  });
  app.get('/ojt-report/download', async (req, res) => {
    try {
      const token = String(req.query.t || '');
      if (!/^[a-f0-9]{64}$/.test(token)) throw fail(400, 'This download link is not valid.');
      const link = await db.collection('ojtReportLinks').doc(hash(token)).get();
      if (!link.exists || Date.parse(link.data().expiresAt) < Date.now()) throw fail(410, 'This download link has expired. Tap Download again in the app.');
      const user = await db.collection('users').doc(link.data().studentId).get();
      if (!user.exists || user.data().role !== 'student') throw fail(404, 'Student not found.');
      await sendFile(res, user.id, user.data(), link.data().kind);
    } catch (error) { failed(res)(error); }
  });

  // One-page summary of a whole section.
  app.get('/coordinator/sections/:sectionId/ojt-summary', requireStaff, async (req, res) => {
    try {
      const { sectionId } = req.params;
      if (!ID.test(sectionId || '')) throw fail(400, 'Invalid section.');
      const sectionSnap = await coordinatorSection(req, sectionId);
      const section = sectionSnap.data();
      const [usersSnap, evalSnap, termSnap] = await Promise.all([
        db.collection('users').where('sectionId', '==', sectionId).where('role', '==', 'student').get(),
        db.collection('evaluations').where('sectionId', '==', sectionId).limit(1000).get(),
        section.termId && ID.test(section.termId) ? db.collection('academicTerms').doc(section.termId).get() : null,
      ]);
      const students = usersSnap.docs.filter(d => d.data().department === req.staff.data.department);
      const exits = students.length ? await db.getAll(...students.map(d => db.collection('exitInterviews').doc(d.id))) : [];
      const ratingOf = new Map();
      for (const e of evalSnap.docs.map(d => d.data())) {
        if (!e.submittedAt || !e.ratings) continue;
        const vals = Object.values(e.ratings).map(Number).filter(Number.isFinite);
        if (vals.length) ratingOf.set(e.studentId, vals.reduce((a, b) => a + b, 0) / vals.length);
      }
      const round = (v, d = 2) => (v == null ? null : Math.round(v * 10 ** d) / 10 ** d);
      const avg = list => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
      const rows = students.map((d, i) => {
        const s = d.data();
        const required = num(s.hoursRequired || section.hoursRequired || 486);
        const exit = exits[i]?.exists ? exits[i].data() : null;
        return { id: d.id, name: nameOf(s), studentNumber: s.studentId || s.username || '',
          company: s.placementStatus === 'approved' ? (s.companyName || s.company || exit?.companyName || '') : '',
          placed: s.placementStatus === 'approved', hoursRendered: num(s.hoursRendered), hoursRequired: required,
          hoursDone: num(s.hoursRendered) >= required, rating: round(ratingOf.get(d.id) ?? null),
          recommend: exit?.recommend || null, cleared: s.clearanceStatus === 'cleared' };
      }).sort((a, b) => a.name.localeCompare(b.name));
      const companies = new Map();
      for (const r of rows.filter(x => x.placed)) {
        const key = r.company || 'Company not recorded';
        if (!companies.has(key)) companies.set(key, { name: key, students: 0, ratings: [], recommendYes: 0, exits: 0 });
        const c = companies.get(key); c.students += 1;
        if (r.rating != null) c.ratings.push(r.rating);
        if (r.recommend) { c.exits += 1; if (r.recommend === 'yes') c.recommendYes += 1; }
      }
      const summary = {
        generatedAt: new Date().toISOString(),
        section: { id: sectionId, name: section.name || '', program: section.program || '', department: section.department || '',
          term: termSnap?.exists ? (termSnap.data().name || termSnap.data().label || '') : '', requiredHours: num(section.hoursRequired || 486) },
        totals: { students: rows.length, placed: rows.filter(r => r.placed).length, hoursDone: rows.filter(r => r.hoursDone).length,
          cleared: rows.filter(r => r.cleared).length, averageHours: round(avg(rows.map(r => r.hoursRendered)), 1),
          averageRating: round(avg(rows.map(r => r.rating).filter(v => v != null))) },
        companies: [...companies.values()].map(c => ({ name: c.name, students: c.students, averageRating: round(avg(c.ratings)),
          recommendYes: c.recommendYes, exits: c.exits })).sort((a, b) => b.students - a.students || a.name.localeCompare(b.name)),
        students: rows,
      };
      await db.runTransaction(async tx => audit(tx, { actorId: req.staff.uid, actorRole: req.staff.role, action: 'ojt_report.viewed',
        targetType: 'sections', targetId: sectionId, details: { kind: 'section_summary' } }));
      res.set('Cache-Control', 'private, no-store').json(summary);
    } catch (error) {
      if (!error.status) console.error('Section OJT summary failed:', error);
      res.status(error.status || 500).json({ error: error.status ? error.message : 'Could not build the section summary.' });
    }
  });
}

module.exports = { installOjtReport, saveSnapshot, buildReport };
