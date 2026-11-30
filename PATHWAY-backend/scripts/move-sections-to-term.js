// PATHWAY-backend/scripts/move-sections-to-term.js
// Puts the named sections (and their students) into one academic term, creating it if needed.
//   node scripts/move-sections-to-term.js <key.json> "<term name>" "<section>" ["<section>" ...] [--apply]
const path = require('path');
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const args = process.argv.slice(2).filter(a => a !== '--apply');
const apply = process.argv.includes('--apply');
const [keyPath, termName, ...wanted] = args;
if (!keyPath || !termName || !wanted.length) { console.error('Usage: node scripts/move-sections-to-term.js <key.json> "<term name>" "<section>" ... [--apply]'); process.exit(1); }
const sa = require(path.resolve(keyPath));
initializeApp({ credential: cert(sa) });
const db = getFirestore();
const norm = v => String(v || '').toLowerCase().replace(/[^a-z0-9]/g, '');
(async () => {
  console.log(`Project: ${sa.project_id}${apply ? '' : '  (report only)'}\n`);
  const sections = (await db.collection('sections').get()).docs;
  const terms = (await db.collection('academicTerms').get()).docs.map(d => ({ id: d.id, ref: d.ref, ...d.data() }));
  const picked = wanted.map(name => ({ name, doc: sections.find(d => norm(d.data().name) === norm(name)) }));
  for (const p of picked) if (!p.doc) console.log(`  Not found: "${p.name}". Sections here: ${sections.map(d => d.data().name).join(', ')}`);
  const found = picked.filter(p => p.doc);
  if (!found.length) process.exit(1);
  const now = new Date().toISOString();
  for (const dept of [...new Set(found.map(p => p.doc.data().department || ''))]) {
    let term = terms.find(t => norm(t.name) === norm(termName) && (t.department || '') === dept);
    if (!term) {
      term = { id: db.collection('academicTerms').doc().id, name: termName, department: dept || null, startDate: '2026-11-01', endDate: '2027-05-31', isCurrent: true, isActive: false, createdAt: now, updatedAt: now, createdBy: 'move-sections-to-term' };
      console.log(`  ${apply ? 'Creating' : 'Would create'} term "${termName}" for ${dept || 'no department'} (Nov 1, 2026 – May 31, 2027, current)`);
      if (apply) await db.collection('academicTerms').doc(term.id).set((({ id, ...rest }) => rest)(term));
    } else console.log(`  Using existing term "${term.name}" for ${dept || 'no department'}`);
    if (apply) for (const other of terms.filter(t => (t.department || '') === dept && t.id !== term.id && t.isCurrent)) await other.ref.update({ isCurrent: false, updatedAt: now });
    for (const p of found.filter(p => (p.doc.data().department || '') === dept)) {
      const students = await db.collection('users').where('sectionId', '==', p.doc.id).get();
      console.log(`  ${p.doc.data().name}: ${p.doc.data().termName || 'no term'} -> ${termName} (${students.size} students)`);
      if (!apply) continue;
      const batch = db.batch();
      batch.update(p.doc.ref, { termId: term.id, termName, updatedAt: now });
      students.docs.forEach(s => batch.update(s.ref, { termId: term.id, termName }));
      await batch.commit();
    }
  }
  console.log(apply ? '\nDone.' : '\nReport only. Add --apply to make these changes.');
  process.exit(0);
})().catch(err => { console.error(err.message || err); process.exit(1); });
