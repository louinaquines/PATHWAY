// Classmate messaging support: finding a classmate by ID number, block and mute.
// Students in the same section can always message each other; coordinators have no controls here.
// Sending itself goes through POST /messages, which enforces the same rules.
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const fail = (status, message) => Object.assign(new Error(message), { status });
const nameOf = (s = {}) => [s.firstName, s.lastName].filter(Boolean).join(' ').trim() || String(s.fullName || s.name || '').trim() || 'Student';

// Shared rule check used by POST /messages for student-to-student messages (inside its transaction).
async function assertClassmates(tx, db, senderRef, sender, recipientRef, recipient) {
  if (sender.accountApproved !== true || recipient.accountApproved !== true) throw fail(403, 'Messaging opens once both accounts are approved.');
  if (!sender.sectionId || sender.sectionId !== recipient.sectionId || sender.department !== recipient.department) throw fail(403, 'You can only message classmates in your section.');
  if (sender.clearanceStatus === 'cleared') throw fail(409, 'Cleared OJT records are locked.');
  const [blockedByMe, blockedMe] = await Promise.all([
    tx.get(senderRef.collection('blocks').doc(recipientRef.id)),
    tx.get(recipientRef.collection('blocks').doc(senderRef.id)),
  ]);
  if (blockedByMe.exists) throw fail(403, 'You blocked this classmate. Unblock them to send a message.');
  if (blockedMe.exists) throw fail(403, 'You can’t message this classmate.');
}

function installStudentPeers({ app, db, requireUser, allowRate }) {
  const guarded = handler => async (req, res) => {
    try { await handler(req, res); } catch (error) {
      if (!error.status) console.error('Classmate messaging request failed:', error);
      res.status(error.status || 500).json({ error: error.status ? error.message : 'Something went wrong. Please try again.' });
    }
  };
  const student = (req, res, next) => {
    if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required.' });
    res.set('Cache-Control', 'no-store');
    if (!allowRate(req, res, { limit: 120, windowMs: 60_000, key: r => `peers:${r.user.uid}` })) return undefined;
    return next();
  };

  // Classmates in the same section: name, photo and company only.
  app.post('/student/classmates', requireUser, student, guarded(async (req, res) => {
    const me = req.user.data;
    if (!me.sectionId || !ID.test(me.sectionId)) return res.json({ classmates: [], enabled: false, blockedIds: [], mutedIds: [] });
    const [section, peers, blocks, mutes] = await Promise.all([
      db.collection('sections').doc(me.sectionId).get(),
      db.collection('users').where('sectionId', '==', me.sectionId).where('role', '==', 'student').get(),
      db.collection('users').doc(req.user.uid).collection('blocks').get(),
      db.collection('users').doc(req.user.uid).collection('mutes').get(),
    ]);
    // No roster is sent to the phone: students start a chat by entering a classmate's ID number.
    const count = peers.docs.filter(d => d.id !== req.user.uid && d.data().accountApproved === true && d.data().department === me.department).length;
    res.json({ classmates: [], count, enabled: true,
      sectionName: section.exists ? section.data().name || '' : '', blockedIds: blocks.docs.map(d => d.id), mutedIds: mutes.docs.map(d => d.id) });
  }));

  // Find a classmate by ID number (e.g. 26200013 or uclm-26200013). Same section only.
  app.post('/student/classmates/lookup', requireUser, student, guarded(async (req, res) => {
    if (!allowRate(req, res, { limit: 30, windowMs: 60_000, key: r => `peer-lookup:${r.user.uid}` })) return;
    const me = req.user.data;
    const raw = typeof req.body?.studentNumber === 'string' ? req.body.studentNumber.trim() : '';
    const digits = raw.replace(/\D/g, '');
    if (digits.length < 4 || raw.length > 40) throw fail(400, 'Enter your classmate’s ID number.');
    if (!me.sectionId || !ID.test(me.sectionId)) throw fail(404, 'No classmate found with that ID number in your section.');
    const peers = await db.collection('users').where('sectionId', '==', me.sectionId).where('role', '==', 'student').get();
    const match = peers.docs.find(d => {
      const s = d.data();
      return d.id !== req.user.uid && s.accountApproved === true && s.department === me.department
        && [s.studentId, s.studentNumber, s.username].some(v => typeof v === 'string' && v.replace(/\D/g, '') === digits);
    });
    if (!match) throw fail(404, 'No classmate found with that ID number in your section.');
    res.json({ classmate: { id: match.id, name: nameOf(match.data()) } });
  }));

  app.post('/student/blocks', requireUser, student, guarded(async (req, res) => {
    const { studentId, blocked } = req.body || {};
    if (!ID.test(studentId || '') || studentId === req.user.uid) throw fail(400, 'Choose a classmate.');
    const ref = db.collection('users').doc(req.user.uid).collection('blocks').doc(studentId);
    if (blocked === false) await ref.delete();
    else {
      const other = await db.collection('users').doc(studentId).get();
      if (!other.exists || other.data().role !== 'student') throw fail(404, 'Classmate not found.');
      await ref.set({ createdAt: new Date().toISOString() });
    }
    res.json({ success: true, blocked: blocked !== false });
  }));

  app.post('/student/mutes', requireUser, student, guarded(async (req, res) => {
    const { conversationId, muted } = req.body || {};
    if (typeof conversationId !== 'string' || !conversationId.split('__').includes(req.user.uid) || conversationId.length > 300 || conversationId.includes('/')) throw fail(400, 'Invalid conversation.');
    const ref = db.collection('users').doc(req.user.uid).collection('mutes').doc(conversationId);
    if (muted === false) await ref.delete(); else await ref.set({ createdAt: new Date().toISOString() });
    res.json({ success: true, muted: muted !== false });
  }));
}

module.exports = { installStudentPeers, assertClassmates };
