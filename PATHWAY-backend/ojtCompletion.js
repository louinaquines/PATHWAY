// End-of-OJT feedback: the exit interview (about the placement) and the reflection (about the student's growth).
// Both unlock once the student's rendered hours reach the required hours; clearance needs
// the exit interview submitted and the reflection accepted by the coordinator.
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const RATING_KEYS = ['fit', 'supervisor', 'safety', 'workload'];
const REFLECTION_KEYS = ['learned', 'people', 'challenge', 'career'];
const MIN_REFLECTION_WORDS = 300;
const words = text => (String(text || '').trim().match(/\S+/g) || []).length;
const clean = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const fail = (status, message) => Object.assign(new Error(message), { status });

function requiredHoursOf(student, section) {
  return Number(student.hoursRequired || section?.hoursRequired || 486);
}
function nameOf(student = {}) {
  return `${student.firstName || ''} ${student.lastName || ''}`.trim() || String(student.fullName || student.name || '').trim() || 'Student';
}
// What clearance needs from this module; used by the clearance route.
async function completionBlocker(db, studentId) {
  const [exit, reflection] = await Promise.all([
    db.collection('exitInterviews').doc(studentId).get(),
    db.collection('reflections').doc(studentId).get(),
  ]);
  if (!exit.exists || !exit.data().submittedAt) return 'The student has not submitted the exit interview yet.';
  if (!reflection.exists || reflection.data().status !== 'accepted') return 'The student\'s reflection has not been accepted yet.';
  return '';
}

function installOjtCompletion({ app, db, requireUser, requireStaff, coordinatorSection, allowRate, indexedNotice }) {
  const student = (req, res, next) => {
    if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required.' });
    res.set('Cache-Control', 'no-store');
    if (!allowRate(req, res, { limit: 60, windowMs: 60_000, key: r => `completion:${r.user.uid}` })) return undefined;
    return next();
  };
  const guarded = handler => async (req, res) => {
    try { await handler(req, res); } catch (error) {
      if (!error.status) console.error('OJT completion request failed:', error);
      res.status(error.status || 500).json({ error: error.status ? error.message : 'Something went wrong. Please try again.' });
    }
  };
  async function studentState(uid) {
    const userSnap = await db.collection('users').doc(uid).get();
    if (!userSnap.exists) throw fail(404, 'Account not found.');
    const data = userSnap.data();
    const section = data.sectionId ? (await db.collection('sections').doc(data.sectionId).get()).data() : null;
    const requiredHours = requiredHoursOf(data, section);
    const hoursRendered = Number(data.hoursRendered || 0);
    return { data, section, requiredHours, hoursRendered, unlocked: data.accountApproved === true && hoursRendered >= requiredHours };
  }
  const publicExit = snap => (snap.exists ? { ...snap.data(), id: snap.id } : null);
  const publicReflection = snap => (snap.exists ? { ...snap.data(), id: snap.id } : null);

  // ---- Student ----
  app.post('/student/completion', requireUser, student, guarded(async (req, res) => {
    const state = await studentState(req.user.uid);
    const [exit, reflection] = await Promise.all([
      db.collection('exitInterviews').doc(req.user.uid).get(),
      db.collection('reflections').doc(req.user.uid).get(),
    ]);
    res.json({ unlocked: state.unlocked, hoursRendered: state.hoursRendered, requiredHours: state.requiredHours,
      minReflectionWords: MIN_REFLECTION_WORDS, clearanceStatus: state.data.clearanceStatus || null,
      exitInterview: publicExit(exit), reflection: publicReflection(reflection) });
  }));

  app.post('/student/exit-interview', requireUser, student, guarded(async (req, res) => {
    const state = await studentState(req.user.uid);
    if (!state.unlocked) throw fail(409, 'The exit interview opens when your required hours are complete.');
    const body = req.body || {};
    const ratings = {};
    for (const key of RATING_KEYS) {
      const value = Number(body.ratings?.[key]);
      if (!Number.isInteger(value) || value < 1 || value > 5) throw fail(400, 'Rate every question from 1 to 5.');
      ratings[key] = value;
    }
    if (!['yes', 'maybe', 'no'].includes(body.recommend)) throw fail(400, 'Choose whether you would recommend this company.');
    const tasks = clean(body.tasks, 2000);
    if (!tasks) throw fail(400, 'Describe the main tasks you did.');
    const ref = db.collection('exitInterviews').doc(req.user.uid);
    const now = new Date().toISOString();
    const companyId = state.data.companyId || state.data.assignedCompanyId || null;
    let companyName = state.data.companyName || state.data.company || state.data.assignedCompanyName || null;
    if (!companyName && companyId && ID.test(companyId)) {
      const company = await db.collection('companies').doc(companyId).get();
      if (company.exists) companyName = company.data().name || company.data().companyName || null;
    }
    await db.runTransaction(async tx => {
      const existing = await tx.get(ref);
      if (existing.exists && existing.data().submittedAt) throw fail(409, 'You already submitted your exit interview.');
      tx.set(ref, { studentId: req.user.uid, studentName: nameOf(state.data), sectionId: state.data.sectionId || null,
        department: state.data.department || null, termId: state.section?.termId || null,
        companyId, companyName,
        ratings, recommend: body.recommend, tasks, problems: clean(body.problems, 2000), suggestions: clean(body.suggestions, 2000),
        submittedAt: now });
    });
    res.json({ success: true, submittedAt: now });
  }));

  app.post('/student/reflection', requireUser, student, guarded(async (req, res) => {
    const state = await studentState(req.user.uid);
    if (!state.unlocked) throw fail(409, 'The reflection opens when your required hours are complete.');
    const body = req.body || {};
    const answers = {};
    for (const key of REFLECTION_KEYS) answers[key] = clean(body.answers?.[key], 6000);
    const wordCount = REFLECTION_KEYS.reduce((sum, key) => sum + words(answers[key]), 0);
    const submit = body.submit === true;
    if (submit) {
      if (REFLECTION_KEYS.some(key => !answers[key])) throw fail(400, 'Answer every reflection question before submitting.');
      if (wordCount < MIN_REFLECTION_WORDS) throw fail(400, `Write at least ${MIN_REFLECTION_WORDS} words in total (you have ${wordCount}).`);
    }
    const ref = db.collection('reflections').doc(req.user.uid);
    const now = new Date().toISOString();
    let status = 'draft';
    await db.runTransaction(async tx => {
      const existing = await tx.get(ref);
      const current = existing.exists ? existing.data() : null;
      if (current?.status === 'accepted') throw fail(409, 'Your reflection was already accepted.');
      if (current?.status === 'submitted') throw fail(409, 'Your reflection is waiting for your coordinator.');
      status = submit ? 'submitted' : (current?.status === 'revision' ? 'revision' : 'draft');
      tx.set(ref, { studentId: req.user.uid, studentName: nameOf(state.data), sectionId: state.data.sectionId || null,
        department: state.data.department || null, termId: state.section?.termId || null,
        answers, wordCount, status, updatedAt: now,
        ...(submit ? { submittedAt: now } : {}),
        ...(current?.coordinatorComment ? { coordinatorComment: current.coordinatorComment } : {}) }, { merge: true });
    });
    res.json({ success: true, status, wordCount });
  }));

  // ---- Coordinator ----
  app.get('/coordinator/sections/:sectionId/completion', requireStaff, guarded(async (req, res) => {
    if (!ID.test(req.params.sectionId || '')) throw fail(400, 'Invalid section.');
    const section = await coordinatorSection(req, req.params.sectionId);
    res.set('Cache-Control', 'private, no-store');
    const students = await db.collection('users').where('sectionId', '==', req.params.sectionId).where('role', '==', 'student').get();
    const list = students.docs.filter(s => s.data().department === req.staff.data.department);
    const refs = list.flatMap(s => [db.collection('exitInterviews').doc(s.id), db.collection('reflections').doc(s.id)]);
    const docs = refs.length ? await db.getAll(...refs) : [];
    const rows = list.map((s, i) => {
      const d = s.data();
      return { studentId: s.id, name: nameOf(d), studentNumber: d.studentId || d.username || '',
        hoursRendered: Number(d.hoursRendered || 0), requiredHours: requiredHoursOf(d, section.data()),
        clearanceStatus: d.clearanceStatus || null,
        exitInterview: publicExit(docs[i * 2]), reflection: publicReflection(docs[i * 2 + 1]) };
    });
    res.json({ students: rows, minReflectionWords: MIN_REFLECTION_WORDS });
  }));

  app.post('/coordinator/reflections/:studentId/review', requireStaff, guarded(async (req, res) => {
    if (req.staff.role !== 'coordinator') throw fail(403, 'Coordinator access required.');
    if (!ID.test(req.params.studentId || '')) throw fail(400, 'Invalid student.');
    if (!allowRate(req, res, { limit: 120, windowMs: 60 * 60_000, key: r => `reflection-review:${r.staff.uid}` })) return;
    const decision = req.body?.decision;
    const comment = clean(req.body?.comment, 1000);
    if (!['accept', 'revise'].includes(decision)) throw fail(400, 'Choose accept or send back.');
    if (decision === 'revise' && !comment) throw fail(400, 'Tell the student what to change.');
    const ref = db.collection('reflections').doc(req.params.studentId);
    const snap = await ref.get();
    if (!snap.exists) throw fail(404, 'Reflection not found.');
    await coordinatorSection(req, snap.data().sectionId || '__none__');
    if (snap.data().status !== 'submitted') throw fail(409, 'Only a submitted reflection can be reviewed.');
    const now = new Date().toISOString();
    const batch = db.batch();
    batch.update(ref, { status: decision === 'accept' ? 'accepted' : 'revision', coordinatorComment: comment || null, reviewedAt: now, reviewedBy: req.staff.uid });
    batch.set(db.collection('notifications').doc(), indexedNotice({
      recipientId: req.params.studentId, senderId: req.staff.uid, senderRole: 'coordinator',
      title: decision === 'accept' ? 'Reflection accepted' : 'Reflection needs revision',
      message: decision === 'accept' ? 'Your coordinator accepted your OJT reflection.' : comment,
      type: 'reflection', read: false, createdAt: now,
    }));
    await batch.commit();
    res.json({ success: true, status: decision === 'accept' ? 'accepted' : 'revision' });
  }));

  // Per-company averages, shown only when at least 3 interns answered (so answers can't be traced to one student).
  app.get('/coordinator/exit-interviews/summary', requireStaff, guarded(async (req, res) => {
    if (req.staff.role !== 'coordinator') throw fail(403, 'Coordinator access required.');
    res.set('Cache-Control', 'private, no-store');
    const snap = await db.collection('exitInterviews').where('department', '==', req.staff.data.department).limit(2000).get();
    // Some answers have only a company ID (or nothing): fill the name from the student's record
    // and the companies collection.
    const needName = snap.docs.filter(doc => !doc.data().companyName);
    const live = {};
    if (needName.length) {
      const ids = [...new Set(needName.map(doc => doc.data().studentId).filter(id => ID.test(id || '')))];
      const users = ids.length ? await db.getAll(...ids.map(id => db.collection('users').doc(id))) : [];
      for (const u of users) if (u.exists) live[u.id] = { companyId: u.data().companyId || null, companyName: u.data().companyName || u.data().company || null };
      const companyIds = [...new Set(needName.map(doc => doc.data().companyId || live[doc.data().studentId]?.companyId).filter(id => ID.test(id || '')))];
      const companies = companyIds.length ? await db.getAll(...companyIds.map(id => db.collection('companies').doc(id))) : [];
      const names = Object.fromEntries(companies.filter(c => c.exists).map(c => [c.id, c.data().name || c.data().companyName || null]));
      for (const doc of needName) {
        const d = doc.data(), cur = live[d.studentId] || {};
        const id = d.companyId || cur.companyId || null;
        live[d.studentId] = { companyId: id, companyName: cur.companyName || (id ? names[id] : null) || null };
      }
    }
    const byCompany = new Map();
    for (const doc of snap.docs) {
      const extra = live[doc.data().studentId] || {};
      const d = { ...doc.data(), companyId: doc.data().companyId || extra.companyId || null, companyName: doc.data().companyName || extra.companyName || null };
      const key = d.companyId || d.companyName || 'unknown';
      if (!byCompany.has(key)) byCompany.set(key, { companyId: d.companyId || null, companyName: d.companyName || 'Unassigned company', n: 0, sums: {}, recommend: 0 });
      const row = byCompany.get(key);
      row.n += 1;
      if (d.recommend === 'yes') row.recommend += 1;
      for (const k of RATING_KEYS) row.sums[k] = (row.sums[k] || 0) + Number(d.ratings?.[k] || 0);
    }
    const companies = [...byCompany.values()].map(row => row.n < 3
      ? { companyId: row.companyId, companyName: row.companyName, responses: row.n, hidden: true }
      : { companyId: row.companyId, companyName: row.companyName, responses: row.n, hidden: false,
        averages: Object.fromEntries(RATING_KEYS.map(k => [k, Math.round((row.sums[k] / row.n) * 10) / 10])),
        recommendRate: Math.round((row.recommend / row.n) * 100) });
    res.json({ companies, minResponses: 3 });
  }));
}

module.exports = { installOjtCompletion, completionBlocker, MIN_REFLECTION_WORDS };
