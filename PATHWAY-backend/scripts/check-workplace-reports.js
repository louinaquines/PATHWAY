// PATHWAY-backend/scripts/check-workplace-reports.js
// Read-only: checks that workplace reports reach the coordinator on this project.
//   node scripts/check-workplace-reports.js <service-account.json>
const path = require('path');
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore, FieldPath } = require('firebase-admin/firestore');
const sa = require(path.resolve(process.argv[2] || ''));
initializeApp({ credential: cert(sa) });
const db = getFirestore();
const ok = (good, text) => console.log(`${good ? 'OK  ' : 'FIX '} ${text}`);
(async () => {
  console.log(`Project: ${sa.project_id}\n`);
  // 1. The exact query the coordinator Messages page runs (fails here if the index is missing).
  try {
    await db.collection('workplaceSupportReports').orderBy('priority', 'asc').orderBy('createdAt', 'desc').orderBy(FieldPath.documentId(), 'asc').limit(1).get();
    ok(true, 'Coordinator report list query works (index present)');
  } catch (e) { ok(false, `Coordinator list query fails: ${e.message.split('\n')[0]} -> deploy Firestore indexes`); }
  const reports = await db.collection('workplaceSupportReports').orderBy('createdAt', 'desc').limit(10).get();
  ok(true, `Reports found: ${reports.size}${reports.size ? '' : ' (send one from the student app first)'}`);
  for (const r of reports.docs) {
    const d = r.data();
    const student = (await db.collection('users').doc(d.studentId).get()).data() || {};
    const section = student.sectionId ? (await db.collection('sections').doc(student.sectionId).get()).data() || {} : {};
    const coord = d.assignedCoordinatorId ? (await db.collection('users').doc(d.assignedCoordinatorId).get()).data() || {} : {};
    const notice = await db.collection('notifications').where('reportId', '==', r.id).limit(1).get();
    console.log(`\n  ${d.createdAt} | ${d.priority} | ${d.status}`);
    console.log(`  Student: ${[student.lastName, student.firstName].join(', ')} | section ${section.name || 'none'} | dept ${student.department || 'none'}`);
    ok(!!d.assignedCoordinatorId, `  Assigned to: ${coord.email || 'NOBODY'}${section.coordinatorId && section.coordinatorId !== d.assignedCoordinatorId ? ' (section coordinator differs!)' : ''}`);
    ok(coord.accountApproved === true && coord.department === student.department, `  Coordinator approved and same department`);
    ok(!notice.empty, `  Bell/Notifications entry ${notice.empty ? 'missing (report sent before the backend update?)' : 'present'}`);
  }
  process.exit(0);
})().catch(e => { console.error(e.message); process.exit(1); });
