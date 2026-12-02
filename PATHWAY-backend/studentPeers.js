// Classmate messaging support: the classmate list, block and mute, reporting a message,
// and the coordinator's side (reports, per-section switch, per-student messaging lock).
// Sending itself goes through POST /messages, which enforces the same rules.
const ID = /^[A-Za-z0-9_-]{1,128}$/;
const fail = (status, message) => Object.assign(new Error(message), { status });
const nameOf = (s = {}) => [s.firstName, s.lastName].filter(Boolean).join(' ').trim() || String(s.fullName || s.name || '').trim() || 'Student';

// Shared rule check used by POST /messages for student-to-student messages (inside its transaction).
async function assertClassmates(tx, db, senderRef, sender, recipientRef, recipient) {
  if (sender.accountApproved !== true || recipient.accountApproved !== true) throw fail(403, 'Messaging opens once both accounts are approved.');
  if (!sender.sectionId || sender.sectionId !== recipient.sectionId || sender.department !== recipient.department) throw fail(403, 'You can only message classmates in your section.');
  if (sender.messagingDisabled === true) throw fail(403, 'Your coordinator turned off classmate messaging for your account.');
  if (sender.clearanceStatus === 'cleared') throw fail(409, 'Cleared OJT records are locked.');
  const [section, blockedByMe, blockedMe] = await Promise.all([
    tx.get(db.collection('sections').doc(sender.sectionId)),
    tx.get(senderRef.collection('blocks').doc(recipientRef.id)),
    tx.get(recipientRef.collection('blocks').doc(senderRef.id)),
  ]);
  if (!section.exists || section.data().classmateMessaging === false) throw fail(403, 'Classmate messaging is turned off for your section.');
  if (blockedByMe.exists) throw fail(403, 'You blocked this classmate. Unblock them to send a message.');
  if (blockedMe.exists) throw fail(403, 'You can’t message this classmate.');
  return section;
}

function installStudentPeers({ app, db, requireUser, requireStaff, coordinatorSection, allowRate, audit, indexedNotice }) {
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
    res.json({ classmates: [], count, enabled: section.exists && section.data().classmateMessaging !== false && me.messagingDisabled !== true,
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

  // Report a classmate's message to the section coordinator.
  app.post('/messages/:messageId/report', requireUser, student, guarded(async (req, res) => {
    const { messageId } = req.params;
    if (!ID.test(messageId || '')) throw fail(400, 'Invalid message.');
    if (!allowRate(req, res, { limit: 10, windowMs: 60 * 60_000, key: r => `message-report:${r.user.uid}` })) return;
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';
    const msgRef = db.collection('messages').doc(messageId);
    const reportRef = db.collection('messageReports').doc(`${messageId}__${req.user.uid}`);
    const now = new Date().toISOString();
    await db.runTransaction(async tx => {
      const [msg, existing] = await Promise.all([tx.get(msgRef), tx.get(reportRef)]);
      if (!msg.exists) throw fail(404, 'Message not found.');
      const m = msg.data();
      if (m.kind !== 'student' || m.recipientId !== req.user.uid) throw fail(403, 'You can only report messages a classmate sent you.');
      if (existing.exists) throw fail(409, 'You already reported this message.');
      const section = m.sectionId && ID.test(m.sectionId) ? await tx.get(db.collection('sections').doc(m.sectionId)) : null;
      const coordinatorId = section?.exists ? section.data().coordinatorId : null;
      tx.create(reportRef, { messageId, conversationId: m.conversationId, sectionId: m.sectionId || null, coordinatorId: coordinatorId || null,
        reporterId: req.user.uid, reporterName: m.recipientName || 'Student', reportedId: m.senderId, reportedName: m.senderName || 'Student',
        body: m.body || m.message || '', messageCreatedAt: m.createdAt || null, reason, status: 'open', createdAt: now });
      if (coordinatorId) tx.create(db.collection('notifications').doc(), indexedNotice({ recipientId: coordinatorId, senderId: req.user.uid, senderRole: 'student',
        senderName: m.recipientName || 'Student', title: 'Classmate message reported', message: `${m.recipientName || 'A student'} reported a message from ${m.senderName || 'a classmate'}.`,
        type: 'message_report', read: false, createdAt: now }));
      audit(tx, { actorId: req.user.uid, actorRole: 'student', action: 'message.reported', targetType: 'messages', targetId: messageId, details: { sectionId: m.sectionId || null } });
    });
    res.json({ success: true });
  }));

  // ---- Coordinator ----
  app.get('/coordinator/sections/:sectionId/message-reports', requireStaff, guarded(async (req, res) => {
    if (!ID.test(req.params.sectionId || '')) throw fail(400, 'Invalid section.');
    const section = await coordinatorSection(req, req.params.sectionId);
    const [reports, students] = await Promise.all([
      db.collection('messageReports').where('sectionId', '==', req.params.sectionId).limit(200).get(),
      db.collection('users').where('sectionId', '==', req.params.sectionId).where('role', '==', 'student').get(),
    ]);
    res.set('Cache-Control', 'private, no-store').json({
      enabled: section.data().classmateMessaging !== false,
      disabledStudents: students.docs.filter(d => d.data().messagingDisabled === true).map(d => ({ id: d.id, name: nameOf(d.data()) })),
      reports: reports.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))),
    });
  }));

  app.post('/coordinator/sections/:sectionId/classmate-messaging', requireStaff, guarded(async (req, res) => {
    if (!ID.test(req.params.sectionId || '')) throw fail(400, 'Invalid section.');
    const section = await coordinatorSection(req, req.params.sectionId);
    const enabled = req.body?.enabled !== false;
    await db.runTransaction(async tx => {
      tx.update(section.ref, { classmateMessaging: enabled });
      audit(tx, { actorId: req.staff.uid, actorRole: req.staff.role, action: 'section.classmate_messaging', targetType: 'sections', targetId: req.params.sectionId, details: { enabled } });
    });
    res.json({ success: true, enabled });
  }));

  app.post('/coordinator/message-reports/:reportId', requireStaff, guarded(async (req, res) => {
    const { reportId } = req.params;
    if (typeof reportId !== 'string' || !/^[A-Za-z0-9_-]{1,128}__[A-Za-z0-9_-]{1,128}$/.test(reportId)) throw fail(400, 'Invalid report.');
    const action = req.body?.action;
    if (!['dismiss', 'warn', 'disable', 'enable'].includes(action)) throw fail(400, 'Choose an action.');
    const ref = db.collection('messageReports').doc(reportId);
    const snap = await ref.get();
    if (!snap.exists) throw fail(404, 'Report not found.');
    const report = snap.data();
    await coordinatorSection(req, report.sectionId);
    const now = new Date().toISOString();
    await db.runTransaction(async tx => {
      const studentRef = db.collection('users').doc(report.reportedId);
      if (action === 'warn') tx.create(db.collection('notifications').doc(), indexedNotice({ recipientId: report.reportedId, senderId: req.staff.uid, senderRole: 'coordinator',
        title: 'A message you sent was reported', message: 'Please keep messages with classmates respectful. Your coordinator may turn off messaging if this continues.',
        type: 'message_warning', read: false, createdAt: now }));
      if (action === 'disable') tx.update(studentRef, { messagingDisabled: true });
      if (action === 'enable') tx.update(studentRef, { messagingDisabled: false });
      tx.update(ref, { status: action === 'enable' ? report.status : 'resolved', resolution: action, resolvedBy: req.staff.uid, resolvedAt: now });
      audit(tx, { actorId: req.staff.uid, actorRole: req.staff.role, action: 'message_report.resolved', targetType: 'messageReports', targetId: reportId, details: { action, studentId: report.reportedId } });
    });
    res.json({ success: true });
  }));
}

module.exports = { installStudentPeers, assertClassmates };
