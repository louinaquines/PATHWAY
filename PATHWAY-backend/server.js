const indexedNotice = data => ({ ...data, ...require('./coordinatorInbox').inboxFields(data) });
// Background jobs read Firestore even when nobody is online. On the free plan keep them slow:
// override with BACKGROUND_SLOW_MS / BACKGROUND_FAST_MS (milliseconds) on Render if needed.
const BACKGROUND_SLOW_MS = Math.max(60_000, Number(process.env.BACKGROUND_SLOW_MS) || 30 * 60_000);
const BACKGROUND_FAST_MS = Math.max(60_000, Number(process.env.BACKGROUND_FAST_MS) || 5 * 60_000);
// pathway-backend/server.js
if (process.env.NODE_ENV !== 'production' && process.env.PATHWAY_LOCAL_WORKFLOW !== '1') require('dotenv').config();
// Fail before Firebase initialization or any local QA credential loading.
require('./productionPreflight').assertProductionStartup(process.env);
// Isolated emulator suites supply their own stub credentials and provider URL.
if (process.env.PATHWAY_LOCAL_WORKFLOW === '1' && (process.env.PATHWAY_CLOUDINARY_QA === '1'
  || (process.env.PORT === '3100' && process.env.GOOGLE_CLOUD_PROJECT === 'demo-pathway-security'
    && process.env.FIRESTORE_EMULATOR_HOST === '127.0.0.1:8080'
    && process.env.FIREBASE_AUTH_EMULATOR_HOST === '127.0.0.1:9099'))) {
  require('./localCloudinaryQa').loadLocalCloudinaryQa();
}
const { notifyStudentUpdate } = require('./studentUpdateNotifications');
const adminApp = require('./firebaseAdmin');
const { getAuth }                      = require('firebase-admin/auth');
const { FieldValue, getFirestore }     = require('firebase-admin/firestore');

const adminAuth = getAuth(adminApp);
const adminDb   = getFirestore(adminApp);
const express = require('express');
const cors    = require('cors');
const crypto  = require('crypto');
const {
  cloudinaryConfig, signParams, secureEqual, fetchCloudinaryAsset,
  fetchCloudinaryAssetDownload, validateAssetMetadata, formatFileSize,
} = require('./cloudinaryUploads');
const { validEmail, endorsementMailer, sendEndorsement } = require('./endorsementMail');

const app = express();
// Cloud Run terminates TLS in front of the container. Trust only its single
// forwarding hop so request IP-based throttles use the originating client IP.
if (process.env.K_SERVICE) app.set('trust proxy', 1);
const allowedOrigins = new Set((process.env.CORS_ALLOWED_ORIGINS || 'http://localhost:3001,http://localhost:8081,http://localhost:8082,http://localhost:19006')
  .split(',').map(origin => origin.trim()).filter(Boolean));
// Explicit opt-in for the local Expo browser test; never accept arbitrary ports.
if (process.env.CORS_LOCAL_TEST_ORIGIN === 'http://localhost:8082') {
  allowedOrigins.add(process.env.CORS_LOCAL_TEST_ORIGIN);
}
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS'));
  },
}));
app.use(express.json({ limit: '1mb' }));

// Liveness endpoint for Cloud Run and deployment smoke checks. It intentionally
// does not expose project details or require Firebase to be reachable.
app.get('/healthz', (_req, res) => res.status(200).json({ status: 'ok' }));

const recentRequests = new Map();
function allowRate(req, res, { limit, windowMs, key }) {
  const now = Date.now();
  const bucketKey = key(req);
  const history = (recentRequests.get(bucketKey) || []).filter(time => now - time < windowMs);
  if (history.length >= limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((history[0] + windowMs - now) / 1000));
    res.set('Retry-After', String(retryAfterSeconds));
    res.status(429).json({ error: 'Too many requests. Please try again shortly.', retryAfterSeconds });
    return false;
  }
  history.push(now);
  recentRequests.set(bucketKey, history);
  if (recentRequests.size > 5000) {
    for (const [entry, times] of recentRequests) {
      if (!times.length || now - times[times.length - 1] > windowMs) recentRequests.delete(entry);
    }
  }
  return true;
}

const { createRequireUser, reportUnavailable, createRetryTask } = require('./requestAuthentication');
function logAuthenticationFailure(label, diagnostic) {
  // The SDK resolves the target lazily, during the first database request.
  let projectId = 'unresolved';
  try {
    const resolved = adminDb.projectId;
    if (typeof resolved === 'string' && /^[a-zA-Z0-9-]{1,100}$/.test(resolved)) projectId = resolved;
  } catch { /* Initialization may itself have failed. */ }
  console.error(label, { ...diagnostic, projectId, database: '(default)' });
}
const requireUser = createRequireUser({ auth: adminAuth, db: adminDb, log: logAuthenticationFailure });

require('./studentInbox').installStudentInbox({ app, db: adminDb, requireUser, allowRate });
require('./studentEvaluations').installStudentEvaluations({ app, db: adminDb, requireUser, allowRate });
require('./departmentJournals').installDepartmentJournals({ app, db: adminDb, requireStaff, requireUser, allowRate, audit: writeAuditInTransaction });
require('./studentJournalSubmission').installStudentJournalSubmission({ app, db: adminDb, requireUser, allowRate, assertRecordsOpen, assertActivePlacement, audit: writeAuditInTransaction, periodAware: true });
const { createSupportUploads, cleanupSupportAttachments } = require('./workplaceSupportAttachments');
const supportUploads = createSupportUploads();
require('./workplaceSupport').installWorkplaceSupport({ app, db: adminDb, requireUser, requireStaff, allowRate, audit: writeAuditInTransaction, uploads: supportUploads });
const { reconcileSupport, markSupportAssignment } = require('./workplaceSupportNotifications');
const reconcileSupportTask = createRetryTask({
  intervalMs: BACKGROUND_SLOW_MS,
  task: async () => {
    await reconcileSupport({ db: adminDb, audit: writeAuditInTransaction });
    await reconcileSupport({ db: adminDb, audit: writeAuditInTransaction, queued: true });
  },
  onError: error => reportUnavailable(console.error, 'Support reconciliation unavailable', error),
});
setInterval(reconcileSupportTask, BACKGROUND_SLOW_MS).unref();
const cleanupSupportTask = createRetryTask({
  intervalMs: BACKGROUND_SLOW_MS,
  task: async () => {
    if (cloudinaryConfig()) await cleanupSupportAttachments({ db: adminDb, uploads: supportUploads });
  },
  onError: error => reportUnavailable(console.error, 'Support attachment cleanup unavailable', error),
});
setInterval(cleanupSupportTask, BACKGROUND_SLOW_MS).unref();

app.post('/register-student', async (req, res) => {
  return res.status(410).json({ error: 'Student self-registration is no longer available. Contact your coordinator for an account.' });
});

require('./studentAccounts').installStudentAccounts({
  app, auth: adminAuth, db: adminDb, requireStaff, coordinatorSection,
  coordinatorOwnsStudent, allowRate, audit: writeAuditInTransaction,
});

const defaultRequirementIds = new Set(['application_form', 'updated_resume', 'medical_certificate', 'endorsement_letter', 'signed_moa']);
const uploadIntents = adminDb.collection('cloudinaryUploadIntents');
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

// Ongoing / post-deployment documents stay uploadable after internship tracking is approved (until clearance).
const ONGOING_REQUIREMENT_IDS = new Set(['dtr', 'logbook', 'narrative', 'eval_sheet', 'coc']);
function requirementLocked(data, requirementId) {
  if (!data || !data.accountApproved || data.clearanceStatus === 'cleared') return true;
  return data.preDeploymentStatus === 'approved' && !ONGOING_REQUIREMENT_IDS.has(requirementId);
}

async function getEditableRequirement(uid, requirementId) {
  const userRef = adminDb.collection('users').doc(uid);
  const profile = await userRef.get();
  if (!profile.exists || requirementLocked(profile.data(), requirementId)) {
    throw Object.assign(new Error('This requirement can no longer be changed.'), { status: 403 });
  }
  const student = profile.data();
  assertRecordsOpen(student);
  const customRequirement = student.sectionId
    ? await adminDb.collection('sections').doc(student.sectionId).collection('requirements').doc(requirementId).get()
    : null;
  if (!defaultRequirementIds.has(requirementId) && !customRequirement?.exists) {
    throw Object.assign(new Error('Requirement not found for your section.'), { status: 404 });
  }
  return { userRef, student };
}

async function issueCloudinaryIntent(req, res, { kind, requirementId = null }) {
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required.' });
  if (!allowRate(req, res, { limit: 60, windowMs: 60 * 60_000, key: request => `cloudinary-intent:${request.user.uid}` })) return;
  if (kind === 'requirement' && !/^[A-Za-z0-9_-]{1,80}$/.test(requirementId || '')) return res.status(400).json({ error: 'Invalid requirement.' });
  const config = cloudinaryConfig();
  if (!config) return res.status(503).json({ error: 'Document uploads are not configured. Contact your administrator.' });
  try {
    let placementProposalId = null;
    if (kind === 'requirement') {
      const { student } = await getEditableRequirement(req.user.uid, requirementId);
      if (requirementId === 'endorsement_letter') {
        placementProposalId = student.placementProposalId;
        if (student.placementStatus !== 'approved' || typeof placementProposalId !== 'string'
          || !/^[A-Za-z0-9_-]{1,120}$/.test(placementProposalId)) {
          return res.status(409).json({ error: 'A current coordinator-approved placement is required before uploading its signed endorsement letter.' });
        }
        const endorsementSnap = await adminDb.collection('endorsements').doc(placementProposalId).get();
        const endorsement = endorsementSnap.exists ? endorsementSnap.data() : null;
        if (!endorsement || endorsement.status !== 'awaiting_document'
          || endorsement.proposalId !== placementProposalId || endorsement.studentId !== req.user.uid
          || endorsement.sectionId !== student.sectionId || endorsement.department !== student.department
          || endorsement.companyId !== student.companyId) {
          return res.status(409).json({ error: 'There is no active endorsement request for your current approved placement.' });
        }
      }
    } else if (req.user.data.accountApproved !== true) return res.status(403).json({ error: 'This account cannot update a profile photo.' });

    const timestamp = Math.floor(Date.now() / 1000);
    const intentId = crypto.randomUUID();
    const folder = kind === 'profile' ? `pathway/profile/${req.user.uid}` : `pathway/requirements/${req.user.uid}`;
    const publicId = `${folder}/${kind === 'profile' ? 'profile' : requirementId}-${crypto.randomBytes(16).toString('hex')}`;
    const deliveryType = kind === 'requirement' && requirementId === 'endorsement_letter' ? 'authenticated' : 'upload';
    const params = { overwrite: 'false', public_id: publicId, timestamp,
      ...(deliveryType === 'authenticated' ? { type: 'authenticated' } : {}),
    };
    const signature = signParams(params, config.apiSecret);
    await uploadIntents.doc(intentId).create({
      uid: req.user.uid, kind, requirementId, publicId, timestamp, signature, deliveryType,
      ...(placementProposalId ? { placementProposalId } : {}),
      createdAt: Date.now(), expiresAt: Date.now() + 60 * 60_000, status: 'issued',
    });
    const resourceType = kind === 'profile' ? 'image' : 'auto';
    return res.json({
      intentId, cloudName: config.cloudName, apiKey: config.apiKey,
      timestamp, signature, publicId, folder, resourceType, deliveryType,
      uploadUrl: `https://api.cloudinary.com/v1_1/${config.cloudName}/${resourceType}/upload`,
    });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not prepare the secure upload.' });
  }
}

async function verifyCloudinaryUpload({ req, intentId, publicId, version, responseSignature, kind }) {
  const config = cloudinaryConfig();
  if (!config) throw Object.assign(new Error('Document uploads are not configured.'), { status: 503 });
  if (typeof intentId !== 'string' || !/^[0-9a-f-]{36}$/i.test(intentId)
    || typeof publicId !== 'string' || typeof version !== 'number' || !Number.isSafeInteger(version)
    || typeof responseSignature !== 'string' || !/^[a-f0-9]{40}$/i.test(responseSignature)) {
    throw Object.assign(new Error('Invalid uploaded file details.'), { status: 400 });
  }
  const intentRef = uploadIntents.doc(intentId);
  const intentSnap = await intentRef.get();
  if (!intentSnap.exists) throw Object.assign(new Error('Upload authorization was not found.'), { status: 403 });
  const intent = intentSnap.data();
  if (intent.uid !== req.user.uid || intent.kind !== kind || intent.status !== 'issued'
    || intent.expiresAt < Date.now()
    // Cloudinary appends the file extension to raw files (e.g. .xlsx/.docx) public IDs.
    || !(publicId === intent.publicId || (kind !== 'profile' && new RegExp(`^${intent.publicId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\.(pdf|docx?|xlsx?)$`, 'i').test(publicId)))) {
    throw Object.assign(new Error('Upload authorization is invalid or expired.'), { status: 403 });
  }
  const expectedSignature = signParams({ public_id: publicId, version }, config.apiSecret);
  if (!secureEqual(expectedSignature, responseSignature.toLowerCase())) {
    throw Object.assign(new Error('Cloudinary could not verify the upload response.'), { status: 400 });
  }
  const resourceType = kind === 'profile' ? 'image' : null;
  const resourceTypes = resourceType ? [resourceType] : ['raw', 'image'];
  const deliveryType = intent.deliveryType === 'authenticated' ? 'authenticated' : 'upload';
  let asset;
  for (const type of resourceTypes) {
    try {
      asset = await fetchCloudinaryAsset({ ...config, resourceType: type, publicId, deliveryType });
      if (asset) break;
    } catch (error) {
      if (error.status === 400 && type !== resourceTypes[resourceTypes.length - 1]) continue;
      throw error;
    }
  }
  if (!asset || !validateAssetMetadata(asset, {
    cloudName: config.cloudName, expectedPublicId: publicId, expectedVersion: version, kind,
    expectedDeliveryType: deliveryType,
  })) {
    throw Object.assign(new Error('The uploaded file type, size, or URL is not allowed.'), { status: 400 });
  }
  const assetCreatedAt = Date.parse(asset.created_at);
  if (!Number.isFinite(assetCreatedAt) || assetCreatedAt < intent.createdAt - 60_000 || assetCreatedAt > Date.now() + 5 * 60_000) {
    throw Object.assign(new Error('The uploaded asset does not match this upload authorization.'), { status: 400 });
  }
  return { asset, intentRef, intent, config };
}

app.post('/requirements/:requirementId/upload-signature', requireUser, (req, res) =>
  issueCloudinaryIntent(req, res, { kind: 'requirement', requirementId: req.params.requirementId }));

// Student shares a Google Drive folder link ("Anyone with the link can view").
app.put('/student/drive-folder', requireUser, async (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required.' });
  if (!allowRate(req, res, { limit: 10, windowMs: 60 * 60_000, key: request => `drive-folder:${request.user.uid}` })) return;
  const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  if (url.length > 300 || !/^https:\/\/drive\.google\.com\/(drive\/(u\/\d+\/)?folders\/|open\?id=)[A-Za-z0-9_-]+([?#][^\s]*)?$/.test(url)) {
    return res.status(400).json({ error: 'Paste a Google Drive folder link (drive.google.com/drive/folders/…).' });
  }
  try {
    const userRef = adminDb.collection('users').doc(req.user.uid);
    const now = new Date().toISOString();
    await adminDb.runTransaction(async transaction => {
      const user = (await transaction.get(userRef)).data() || {};
      const section = user.sectionId ? (await transaction.get(adminDb.collection('sections').doc(user.sectionId))).data() : null;
      transaction.update(userRef, { driveFolderUrl: url, driveFolderUpdatedAt: now });
      if (section?.coordinatorId && user.driveFolderUrl !== url) {
        const name = `${user.lastName || ''}${user.lastName && user.firstName ? ', ' : ''}${user.firstName || ''}`.trim() || 'A student';
        transaction.set(adminDb.collection('notifications').doc(), indexedNotice({
          recipientId: section.coordinatorId, senderId: req.user.uid, senderRole: 'student',
          title: 'Google Drive folder shared', message: `${name} shared a Google Drive folder.`,
          type: 'drive_folder', studentId: req.user.uid, sectionId: user.sectionId, driveFolderUrl: url, read: false, createdAt: now,
        }));
      }
    });
    return res.json({ success: true, url });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Could not save the link. Try again.' });
  }
});

// Student confirms they submitted a requirement through the coordinator's external link.
app.post('/requirements/:requirementId/link-submitted', requireUser, async (req, res) => {
  const { requirementId } = req.params;
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required.' });
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(requirementId)) return res.status(400).json({ error: 'Invalid requirement.' });
  if (!allowRate(req, res, { limit: 20, windowMs: 60 * 60_000, key: request => `requirement-change:${request.user.uid}` })) return;
  try {
    const { userRef, student } = await getEditableRequirement(req.user.uid, requirementId);
    const reqDoc = student.sectionId ? await adminDb.collection('sections').doc(student.sectionId).collection('requirements').doc(requirementId).get() : null;
    if (!reqDoc?.exists || !reqDoc.data().submissionLink) return res.status(409).json({ error: 'This requirement is not submitted through a link.' });
    const submittedAt = new Date().toISOString();
    await adminDb.runTransaction(async transaction => {
      const fresh = await transaction.get(userRef);
      if (!fresh.exists || requirementLocked(fresh.data(), requirementId)) throw Object.assign(new Error('This requirement can no longer be changed.'), { status: 403 });
      const previous = fresh.data().requirements?.[requirementId] || {};
      if (previous.status === 'approved') throw Object.assign(new Error('This requirement is already approved.'), { status: 409 });
      transaction.update(userRef, { [`requirements.${requirementId}`]: {
        status: 'submitted', viaLink: true, submissionLink: reqDoc.data().submissionLink, submittedAt,
        fileUrl: null, fileName: null, fileSize: null, uploadedBytes: null, cloudinaryPublicId: null, cloudinaryVersion: null,
      } });
      writeAuditInTransaction(transaction, {
        actorId: req.user.uid, actorRole: 'student', action: 'requirement.submitted', targetType: 'requirements', targetId: requirementId,
        details: { studentId: req.user.uid, sectionId: fresh.data().sectionId || null, previousStatus: previous.status || 'not_submitted', deliveryType: 'link' },
      });
    });
    return res.json({ success: true, submittedAt, viaLink: true });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not mark this as submitted.' });
  }
});

app.put('/requirements/:requirementId', requireUser, async (req, res) => {
  const { requirementId } = req.params;
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required.' });
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(requirementId)) return res.status(400).json({ error: 'Invalid requirement.' });
  const { status } = req.body || {};
  if (!['submitted', 'not_submitted'].includes(status)) return res.status(400).json({ error: 'Invalid requirement status.' });
  if (!allowRate(req, res, { limit: 20, windowMs: 60 * 60_000, key: request => `requirement-change:${request.user.uid}` })) return;
  try {
    const { userRef } = await getEditableRequirement(req.user.uid, requirementId);
    if (status === 'submitted') {
      const { intentId, publicId, version, signature, fileName, aiReviewConsent = false, aiReviewConsentVersion } = req.body || {};
      if (typeof aiReviewConsent !== 'boolean' || (aiReviewConsent && aiReviewConsentVersion !== '1')) return res.status(400).json({ error: 'Confirm the current AI file-sharing notice before enabling automatic checking.' });
      if (typeof fileName !== 'string' || !fileName.trim() || fileName.trim().length > 180) {
        return res.status(400).json({ error: 'Enter a valid file name.' });
      }
      const verified = await verifyCloudinaryUpload({ req, intentId, publicId, version, responseSignature: signature, kind: 'requirement' });
      if (verified.intent.requirementId !== requirementId) return res.status(403).json({ error: 'Upload authorization is for a different requirement.' });
      const authenticatedEndorsement = requirementId === 'endorsement_letter'
        && verified.intent.deliveryType === 'authenticated';
      if (requirementId === 'endorsement_letter' && !authenticatedEndorsement) {
        return res.status(409).json({ error: 'The signed letter upload authorization is outdated. Start the upload again.' });
      }
      const submittedAt = new Date().toISOString();
      let autoReview;
      await adminDb.runTransaction(async transaction => {
        const intentPlacementProposalId = authenticatedEndorsement ? verified.intent.placementProposalId : null;
        const endorsementRef = intentPlacementProposalId
          ? adminDb.collection('endorsements').doc(intentPlacementProposalId) : null;
        const [freshIntent, freshUser, freshEndorsement] = await Promise.all([
          transaction.get(verified.intentRef), transaction.get(userRef),
          endorsementRef ? transaction.get(endorsementRef) : Promise.resolve(null),
        ]);
        if (!freshIntent.exists || freshIntent.data().status !== 'issued' || freshIntent.data().uid !== req.user.uid
          || freshIntent.data().expiresAt < Date.now()) throw Object.assign(new Error('Upload authorization was already used or expired.'), { status: 409 });
        if (!freshUser.exists || requirementLocked(freshUser.data(), requirementId)) {
          throw Object.assign(new Error('This requirement can no longer be changed.'), { status: 403 });
        }
        if (freshUser.data().requirements?.[requirementId]?.status === 'approved') {
          throw Object.assign(new Error('An approved document cannot be replaced.'), { status: 409 });
        }
        if (authenticatedEndorsement) {
          const currentStudent = freshUser.data();
          const currentEndorsement = freshEndorsement?.exists ? freshEndorsement.data() : null;
          if (typeof intentPlacementProposalId !== 'string'
            || !/^[A-Za-z0-9_-]{1,120}$/.test(intentPlacementProposalId)
            || currentStudent.placementStatus !== 'approved'
            || currentStudent.placementProposalId !== intentPlacementProposalId
            || !currentEndorsement || currentEndorsement.status !== 'awaiting_document'
            || currentEndorsement.proposalId !== intentPlacementProposalId
            || currentEndorsement.studentId !== req.user.uid
            || currentEndorsement.sectionId !== currentStudent.sectionId
            || currentEndorsement.department !== currentStudent.department
            || currentEndorsement.companyId !== currentStudent.companyId) {
            throw Object.assign(new Error('The approved placement changed while this file was uploading. Start the upload again for the current placement.'), { status: 409 });
          }
        }
        const previousRequirement = freshUser.data().requirements?.[requirementId] || {};
        const requirement = {
          status: 'submitted', fileUrl: authenticatedEndorsement ? null : verified.asset.secure_url, fileName: fileName.trim(),
          fileSize: formatFileSize(verified.asset.bytes), uploadedBytes: verified.asset.bytes,
          cloudinaryPublicId: verified.asset.public_id, cloudinaryVersion: verified.asset.version, submittedAt,
          ...(verified.asset.asset_id ? { cloudinaryAssetId: verified.asset.asset_id } : {}), cloudinaryResourceType: verified.asset.resource_type,
          aiReviewConsent, ...(aiReviewConsent ? { aiReviewConsentVersion: '1', aiReviewConsentedAt: submittedAt } : {}),
          ...(authenticatedEndorsement ? {
            cloudinaryAssetId: verified.asset.asset_id,
            cloudinaryDeliveryType: 'authenticated',
            placementProposalId: intentPlacementProposalId,
          } : {}),
        };
        autoReview = await requirementChecks.queue(transaction, { studentId: req.user.uid, student: freshUser.data(), requirementId, requirement });
        transaction.update(userRef, { [`requirements.${requirementId}`]: { ...requirement, autoReview } });
        transaction.update(verified.intentRef, { status: 'used', usedAt: Date.now() });
        writeAuditInTransaction(transaction, {
          actorId: req.user.uid, actorRole: 'student', action: 'requirement.submitted',
          targetType: 'requirements', targetId: requirementId,
          details: {
            studentId: req.user.uid, sectionId: freshUser.data().sectionId || null,
            previousStatus: previousRequirement.status || 'not_submitted',
            deliveryType: authenticatedEndorsement ? 'authenticated' : 'upload',
          },
        });
      });
      return res.json({ success: true, fileUrl: authenticatedEndorsement ? null : verified.asset.secure_url, fileName: fileName.trim(),
        fileSize: formatFileSize(verified.asset.bytes), submittedAt, autoReview });
    }

    await adminDb.runTransaction(async transaction => {
      const profile = await transaction.get(userRef);
      if (!profile.exists || requirementLocked(profile.data(), requirementId)) {
        throw Object.assign(new Error('This requirement can no longer be changed.'), { status: 403 });
      }
      const student = profile.data();
      const existing = student.requirements?.[requirementId] || {};
      if (existing.status === 'approved') throw Object.assign(new Error('An approved document cannot be removed.'), { status: 409 });
      transaction.update(userRef, { [`requirements.${requirementId}`]: {
        status, fileUrl: null, fileName: null, fileSize: null, submittedAt: null, uploadedBytes: null,
        cloudinaryPublicId: null, cloudinaryVersion: null, cloudinaryAssetId: null,
        cloudinaryDeliveryType: null, placementProposalId: null,
      } });
      writeAuditInTransaction(transaction, {
        actorId: req.user.uid, actorRole: 'student', action: 'requirement.removed',
        targetType: 'requirements', targetId: requirementId,
        details: {
          studentId: req.user.uid, sectionId: student.sectionId || null,
          previousStatus: existing.status || 'not_submitted',
          previousDeliveryType: existing.cloudinaryDeliveryType || 'upload',
        },
      });
    });
    return res.json({ success: true });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(502).json({ error: 'Could not verify or save the uploaded file.' });
  }
});

async function streamAuthenticatedRequirement(res, { studentId, requirementId, student, actorId, actorRole }) {
  const requirement = student.requirements?.[requirementId];
  if (!(requirement?.cloudinaryDeliveryType === 'authenticated' && requirement.cloudinaryAssetId)
    && !(requirement?.cloudinaryPublicId && requirement.cloudinaryVersion)) {
    return res.status(404).json({ error: 'A verified file is not available for this requirement.' });
  }
  if (!Number.isSafeInteger(requirement.uploadedBytes) || requirement.uploadedBytes < 1
    || requirement.uploadedBytes > MAX_UPLOAD_BYTES) {
    return res.status(404).json({ error: 'A private file is not available for this requirement.' });
  }
  const config = cloudinaryConfig();
  if (!config) return res.status(503).json({ error: 'Protected document delivery is not configured.' });
  const deliveryType = requirement.cloudinaryDeliveryType === 'authenticated' ? 'authenticated' : 'upload';
  let assetId = requirement.cloudinaryAssetId;
  if (deliveryType !== 'authenticated' || !assetId) {
    // Resolve older verified uploads through the provider's authenticated API,
    // never fetch an arbitrary stored/client URL or relax CDN access controls.
    const storedUrl = new URL(requirement.fileUrl || '');
    const prefix = `/${config.cloudName}/`;
    if (storedUrl.protocol !== 'https:' || storedUrl.hostname !== 'res.cloudinary.com'
      || !storedUrl.pathname.startsWith(prefix)
      || !requirement.cloudinaryPublicId.startsWith(`pathway/requirements/${studentId}/${requirementId}-`)) {
      return res.status(404).json({ error: 'A verified file is not available for this requirement.' });
    }
    const resourceType = storedUrl.pathname.slice(prefix.length).split('/')[0];
    if (!['image', 'raw'].includes(resourceType)) return res.status(404).json({ error: 'Unsupported document resource.' });
    const asset = await fetchCloudinaryAsset({ ...config, resourceType, publicId: requirement.cloudinaryPublicId, deliveryType });
    if (!validateAssetMetadata(asset, { cloudName: config.cloudName, expectedPublicId: requirement.cloudinaryPublicId,
      expectedVersion: requirement.cloudinaryVersion, kind: 'requirement', expectedDeliveryType: deliveryType })
      || asset.bytes !== requirement.uploadedBytes) {
      return res.status(404).json({ error: 'Document verification failed.' });
    }
    assetId = asset.asset_id;
  }
  const bytes = await fetchCloudinaryAssetDownload({
    ...config, assetId, fileName: requirement.fileName,
  });
  const safeFileName = String(requirement.fileName || 'endorsement-letter').replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 160) || 'endorsement-letter';
  await recordAudit({
    actorId, actorRole, action: 'requirement.downloaded', targetType: 'requirements', targetId: requirementId,
    details: { studentId, sectionId: student.sectionId || null, deliveryType },
  });
  res.set({
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': `attachment; filename="${safeFileName}"`,
  });
  return res.status(200).send(bytes);
}

app.get('/requirements/:requirementId/download', requireUser, async (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required.' });
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(req.params.requirementId)) return res.status(400).json({ error: 'Invalid requirement.' });
  if (!allowRate(req, res, { limit: 30, windowMs: 60 * 60_000, key: request => `private-document:${request.user.uid}` })) return;
  try {
    const studentSnap = await adminDb.collection('users').doc(req.user.uid).get();
    if (!studentSnap.exists || studentSnap.data().role !== 'student' || studentSnap.data().accountApproved !== true) {
      return res.status(403).json({ error: 'An approved student account is required.' });
    }
    return await streamAuthenticatedRequirement(res, {
      studentId: req.user.uid, requirementId: req.params.requirementId, student: studentSnap.data(),
      actorId: req.user.uid, actorRole: 'student',
    });
  } catch (error) {
    if (error.status === 404 || error.status === 503) return res.status(error.status).json({ error: error.message });
    console.error('Student protected document download failed:', error.message);
    return res.status(502).json({ error: 'Could not retrieve the protected document.' });
  }
});

app.get('/coordinator/students/:studentId/requirements/:requirementId/download', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!allowRate(req, res, { limit: 30, windowMs: 60 * 60_000, key: request => `private-document:${request.staff.uid}` })) return;
  if (typeof req.params.studentId !== 'string' || req.params.studentId.length > 128
    || !/^[A-Za-z0-9_-]{1,80}$/.test(req.params.requirementId)) {
    return res.status(400).json({ error: 'Invalid document request.' });
  }
  try {
    const studentSnap = await adminDb.collection('users').doc(req.params.studentId).get();
    if (!studentSnap.exists || studentSnap.data().role !== 'student') return res.status(404).json({ error: 'Student not found.' });
    const student = studentSnap.data();
    if (!(await coordinatorOwnsStudent(req.staff.uid, student))) {
      return res.status(403).json({ error: 'You can only access documents for students in your assigned sections.' });
    }
    return await streamAuthenticatedRequirement(res, {
      studentId: req.params.studentId, requirementId: req.params.requirementId, student,
      actorId: req.staff.uid, actorRole: 'coordinator',
    });
  } catch (error) {
    if (error.status === 404 || error.status === 503) return res.status(error.status).json({ error: error.message });
    console.error('Protected document download failed:', error.message);
    return res.status(502).json({ error: 'Could not retrieve the protected document.' });
  }
});

app.post('/profile/photo/upload-signature', requireUser, (req, res) =>
  issueCloudinaryIntent(req, res, { kind: 'profile' }));

app.put('/profile/photo', requireUser, async (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required.' });
  if (!allowRate(req, res, { limit: 10, windowMs: 60 * 60_000, key: request => `profile-photo:${request.user.uid}` })) return;
  try {
    const { intentId, publicId, version, signature } = req.body || {};
    const verified = await verifyCloudinaryUpload({ req, intentId, publicId, version, responseSignature: signature, kind: 'profile' });
    await adminDb.runTransaction(async transaction => {
      const [freshIntent, freshUser] = await Promise.all([transaction.get(verified.intentRef), transaction.get(adminDb.collection('users').doc(req.user.uid))]);
      if (!freshIntent.exists || freshIntent.data().status !== 'issued' || freshIntent.data().uid !== req.user.uid
        || freshIntent.data().expiresAt < Date.now()) throw Object.assign(new Error('Upload authorization was already used or expired.'), { status: 409 });
      if (!freshUser.exists || freshUser.data().accountApproved !== true) throw Object.assign(new Error('This account cannot update a profile photo.'), { status: 403 });
      transaction.update(freshUser.ref, { profilePhotoUrl: verified.asset.secure_url, updatedAt: new Date().toISOString() });
      transaction.update(verified.intentRef, { status: 'used', usedAt: Date.now() });
    });
    return res.json({ success: true, profilePhotoUrl: verified.asset.secure_url });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(502).json({ error: 'Could not verify or save the profile photo.' });
  }
});

const placementProposalFields = {
  companyName: 160, companyAddress: 500, companyIndustry: 120, companyEmail: 254, companyPhone: 40,
  supervisorName: 160, supervisorPosition: 120, supervisorEmail: 254, supervisorPhone: 40,
  internshipRole: 160, startDate: 10, endDate: 10, workArrangement: 80, notes: 2000,
};

function boundedText(value, field, maxLength) {
  if (value === undefined || value === null) return '';
  if (typeof value !== 'string') throw Object.assign(new Error(`Invalid ${field}.`), { status: 400 });
  const normalized = value.trim();
  if (normalized.length > maxLength) throw Object.assign(new Error(`${field} is too long.`), { status: 400 });
  return normalized;
}

function isIsoDate(value) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function placementStudentName(student) {
  return [student.firstName, student.lastName].filter(value => typeof value === 'string' && value.trim())
    .map(value => value.trim()).join(' ') || snapshotText(student.name, 160) || snapshotText(student.email, 254) || 'Student';
}

function snapshotText(value, maxLength = 500) {
  return typeof value === 'string' ? value.slice(0, maxLength) : '';
}

app.post('/student/company-proposals', requireUser, require('./coordinatorAssignmentPolicy').coordinatorAssignmentOnly);

app.post('/student/placement-requests', requireUser, async (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required.' });
  if (!allowRate(req, res, { limit: 30, windowMs: 60 * 60_000, key: request => `placement-proposal:${request.user.uid}` })) return;
  const { proposalId = '', status } = req.body || {};
  if (!['draft', 'pending_review'].includes(status)) return res.status(400).json({ error: 'Invalid placement proposal status.' });
  if (proposalId && (typeof proposalId !== 'string' || !/^[A-Za-z0-9_-]{1,120}$/.test(proposalId))) {
    return res.status(400).json({ error: 'Invalid placement proposal.' });
  }

  let fields;
  let companyId;
  try {
    fields = Object.fromEntries(Object.entries(placementProposalFields)
      .map(([field, maxLength]) => [field, boundedText(req.body?.[field], field, maxLength)]));
    companyId = boundedText(req.body?.companyId, 'company', 120);
    if (companyId && !/^[A-Za-z0-9_-]{1,120}$/.test(companyId)) throw Object.assign(new Error('Invalid company.'), { status: 400 });
    for (const field of companyId ? ['supervisorEmail'] : ['companyEmail', 'supervisorEmail']) {
      if (fields[field] && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields[field])) {
        throw Object.assign(new Error(`Enter a valid ${field === 'companyEmail' ? 'company' : 'supervisor'} email.`), { status: 400 });
      }
    }
    if (!isIsoDate(fields.startDate) || !isIsoDate(fields.endDate)) {
      throw Object.assign(new Error('Enter valid placement dates in YYYY-MM-DD format.'), { status: 400 });
    }
    if (fields.startDate && fields.endDate && fields.endDate < fields.startDate) {
      throw Object.assign(new Error('The placement end date must be on or after its start date.'), { status: 400 });
    }
  } catch (error) {
    return res.status(error.status || 400).json({ error: error.message || 'Invalid placement details.' });
  }

  const studentRef = adminDb.collection('users').doc(req.user.uid);
  const proposalRef = proposalId ? adminDb.collection('companyProposals').doc(proposalId) : adminDb.collection('companyProposals').doc();
  const companyRef = companyId ? adminDb.collection('companies').doc(companyId) : null;
  const now = new Date().toISOString();
  try {
    const saved = await adminDb.runTransaction(async transaction => {
      const studentSnap = await transaction.get(studentRef);
      if (!studentSnap.exists || studentSnap.data().role !== 'student' || studentSnap.data().accountApproved !== true) {
        throw Object.assign(new Error('An approved student account is required to submit a placement.'), { status: 403 });
      }
      const student = studentSnap.data();
      if (typeof student.sectionId !== 'string' || !/^[A-Za-z0-9_-]{1,120}$/.test(student.sectionId)
        || typeof student.department !== 'string' || !student.department.trim()) {
        throw Object.assign(new Error('Your section assignment is required before submitting a placement.'), { status: 409 });
      }
      const sectionRef = adminDb.collection('sections').doc(student.sectionId);
      assertRecordsOpen(student);
      if (student.placementStatus === 'approved') throw Object.assign(new Error('Your coordinator has already assigned your placement.'), { status: 409 });
      const pending = await transaction.get(adminDb.collection('companyProposals').where('studentId', '==', req.user.uid).where('status', '==', 'pending_review').limit(1));
      if (!pending.empty) throw Object.assign(new Error('A placement request is already under review.'), { status: 409 });
      const sectionSnap = await transaction.get(sectionRef);
      if (!sectionSnap.exists || sectionSnap.data().department !== student.department || !sectionSnap.data().coordinatorId) {
        throw Object.assign(new Error('Your assigned coordinator could not be verified.'), { status: 409 });
      }
      const coordinatorId = sectionSnap.data().coordinatorId;
      const [coordinatorSnap, existingSnap, companySnap] = await Promise.all([
        transaction.get(adminDb.collection('users').doc(coordinatorId)),
        proposalId ? transaction.get(proposalRef) : Promise.resolve(null),
        companyRef ? transaction.get(companyRef) : Promise.resolve(null),
      ]);
      if (!coordinatorSnap.exists || coordinatorSnap.data().role !== 'coordinator'
        || coordinatorSnap.data().department !== student.department) {
        throw Object.assign(new Error('Your assigned coordinator could not be verified.'), { status: 409 });
      }

      const existing = existingSnap?.exists ? existingSnap.data() : null;
      if (proposalId && !existing) throw Object.assign(new Error('Placement proposal not found.'), { status: 404 });
      if (existing && (existing.studentId !== req.user.uid || existing.sectionId !== student.sectionId
        || existing.department !== student.department)) {
        throw Object.assign(new Error('Placement proposal not found.'), { status: 404 });
      }
      if (existing && !['draft', 'needs_revision', 'rejected'].includes(existing.status)) {
        throw Object.assign(new Error('This placement proposal can no longer be edited.'), { status: 409 });
      }

      let savedFields = { ...fields, companyId };
      if (companyRef) {
        if (!companySnap?.exists || companySnap.data().active === false || companySnap.data().status === 'inactive') {
          throw Object.assign(new Error('Choose an active company from the directory.'), { status: 400 });
        }
        const company = companySnap.data();
        if (!companyInDepartment(company, student.department)) {
          throw Object.assign(new Error('Choose a company from your department\'s directory.'), { status: 400 });
        }
        savedFields = {
          ...savedFields,
          companyName: boundedText(company.name, 'company name', placementProposalFields.companyName),
          companyAddress: boundedText(company.address, 'company address', placementProposalFields.companyAddress),
          companyIndustry: boundedText(company.industry, 'company industry', placementProposalFields.companyIndustry),
          companyEmail: boundedText(company.email, 'company email', placementProposalFields.companyEmail),
          companyPhone: boundedText(company.phone, 'company phone', placementProposalFields.companyPhone),
        };
      }
      if (status === 'pending_review') {
        const required = ['companyName', 'companyAddress', 'supervisorName', 'supervisorEmail', 'internshipRole', 'startDate', 'endDate'];
        if (required.some(field => !savedFields[field])) {
          throw Object.assign(new Error(companyRef
            ? 'The selected company or placement details are incomplete. Contact your coordinator if directory data is missing.'
            : 'Complete the required placement details before submitting.'), { status: companyRef ? 409 : 400 });
        }
        if (companyRef) {
          const company = companySnap.data();
          const capacity = Number(company.capacity);
          if (!Number.isSafeInteger(capacity) || capacity < 1) {
            throw Object.assign(new Error('This company is not accepting placements yet. Ask your coordinator to contact the administrator.'), { status: 409 });
          }
          const stayingAtCompany = student.placementStatus === 'approved' && student.companyId === companyId;
          const assigned = await transaction.get(adminDb.collection('users').where('companyId', '==', companyId));
          const occupied = assigned.docs.filter(item => item.data().role === 'student' && item.data().placementStatus === 'approved').length;
          if (!stayingAtCompany && occupied >= capacity) {
            throw Object.assign(new Error('This company has no internship slots available. Choose another company or contact your coordinator.'), { status: 409 });
          }
        }
      }

      const data = {
        ...savedFields,
        studentId: req.user.uid,
        studentName: placementStudentName(student),
        department: student.department,
        sectionId: student.sectionId,
        coordinatorId,
        status,
        reviewReason: status === 'pending_review' ? '' : (existing?.reviewReason || ''),
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        submittedAt: status === 'pending_review' ? now : (existing?.submittedAt || null),
        reviewedBy: null,
        reviewedAt: null,
      };
      transaction.set(proposalRef, data);
      if (status === 'pending_review') {
        const isResubmission = existing && ['needs_revision', 'rejected'].includes(existing.status);
        transaction.set(adminDb.collection('notifications').doc(), indexedNotice({
          recipientId: coordinatorId, senderId: req.user.uid, senderRole: 'student',
          title: 'Company placement request',
          message: `${data.studentName} submitted a company placement for review.`,
          type: 'placement', read: false, createdAt: now,
        }));
        writeAuditInTransaction(transaction, {
          actorId: req.user.uid, actorRole: 'student',
          action: isResubmission ? 'placement.resubmitted' : 'placement.submitted',
          targetType: 'companyProposals', targetId: proposalRef.id,
          details: { sectionId: student.sectionId },
        });
      }
      return { id: proposalRef.id, status };
    });
    return res.status(proposalId ? 200 : 201).json({ success: true, ...saved });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not save the company placement proposal.' });
  }
});

app.post('/student/final-reviews', requireUser, async (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required.' });
  if (!allowRate(req, res, { limit: 12, windowMs: 60 * 60_000, key: request => `final-review-submission:${request.user.uid}` })) return;
  const { requestId = '' } = req.body || {};
  if (Object.keys(req.body || {}).some(key => key !== 'requestId')
    || (requestId && (typeof requestId !== 'string' || !/^[A-Za-z0-9_-]{1,120}$/.test(requestId)))) {
    return res.status(400).json({ error: 'Invalid final-review submission.' });
  }

  const studentRef = adminDb.collection('users').doc(req.user.uid);
  const requestRef = requestId ? adminDb.collection('finalReviewRequests').doc(requestId) : adminDb.collection('finalReviewRequests').doc();
  const now = new Date().toISOString();
  try {
    const submitted = await adminDb.runTransaction(async transaction => {
      const studentSnap = await transaction.get(studentRef);
      if (!studentSnap.exists || studentSnap.data().role !== 'student' || studentSnap.data().accountApproved !== true) {
        throw Object.assign(new Error('An approved student account is required for final review.'), { status: 403 });
      }
      const student = studentSnap.data();
      if (student.preDeploymentStatus === 'approved') throw Object.assign(new Error('Final review has already been approved.'), { status: 409 });
      assertRecordsOpen(student);
      if (student.placementStatus !== 'approved' || typeof student.sectionId !== 'string'
        || !/^[A-Za-z0-9_-]{1,120}$/.test(student.sectionId)
        || typeof student.department !== 'string' || !student.department.trim()) {
        throw Object.assign(new Error('An approved company placement and section assignment are required.'), { status: 409 });
      }

      const sectionRef = adminDb.collection('sections').doc(student.sectionId);
      const requirementsRef = sectionRef.collection('requirements');
      const pendingQuery = adminDb.collection('finalReviewRequests').where('studentId', '==', req.user.uid);
      const [sectionSnap, configuredRequirements, pendingRequests, existingSnap] = await Promise.all([
        transaction.get(sectionRef), transaction.get(requirementsRef), transaction.get(pendingQuery),
        requestId ? transaction.get(requestRef) : Promise.resolve(null),
      ]);
      if (!sectionSnap.exists || sectionSnap.data().department !== student.department || !sectionSnap.data().coordinatorId) {
        throw Object.assign(new Error('Your assigned coordinator could not be verified.'), { status: 409 });
      }
      const coordinatorId = sectionSnap.data().coordinatorId;
      const coordinatorSnap = await transaction.get(adminDb.collection('users').doc(coordinatorId));
      if (!coordinatorSnap.exists || coordinatorSnap.data().role !== 'coordinator'
        || coordinatorSnap.data().department !== student.department) {
        throw Object.assign(new Error('Your assigned coordinator could not be verified.'), { status: 409 });
      }

      const existing = existingSnap?.exists ? existingSnap.data() : null;
      if (requestId && !existing) throw Object.assign(new Error('Final review request not found.'), { status: 404 });
      if (existing && (existing.studentId !== req.user.uid || existing.sectionId !== student.sectionId
        || existing.department !== student.department)) {
        throw Object.assign(new Error('Final review request not found.'), { status: 404 });
      }
      if (existing && !['needs_revision', 'rejected'].includes(existing.status)) {
        throw Object.assign(new Error('This final review request cannot be resubmitted.'), { status: 409 });
      }
      if (pendingRequests.docs.some(item => item.id !== requestRef.id && item.data().status === 'pending_review')) {
        throw Object.assign(new Error('A final review request is already awaiting coordinator review.'), { status: 409 });
      }

      const companyProposalId = typeof student.placementProposalId === 'string' ? student.placementProposalId : '';
      if (companyProposalId) {
        if (!/^[A-Za-z0-9_-]{1,120}$/.test(companyProposalId)) {
          throw Object.assign(new Error('The official company placement could not be verified.'), { status: 409 });
        }
        const officialProposalSnap = await transaction.get(adminDb.collection('companyProposals').doc(companyProposalId));
        if (!officialProposalSnap.exists || officialProposalSnap.data().studentId !== req.user.uid
          || officialProposalSnap.data().sectionId !== student.sectionId
          || officialProposalSnap.data().department !== student.department
          || officialProposalSnap.data().status !== 'approved') {
          throw Object.assign(new Error('The official company placement could not be verified.'), { status: 409 });
        }
      }

      const companySnapshot = {
        companyId: snapshotText(student.companyId, 120), companyName: snapshotText(student.company || student.companyName, 160),
        companyAddress: snapshotText(student.companyAddress), companyIndustry: snapshotText(student.companyIndustry, 120),
        companyEmail: snapshotText(student.companyEmail, 254), companyPhone: snapshotText(student.companyPhone, 40),
        supervisorName: snapshotText(student.supervisorName, 160), supervisorPosition: snapshotText(student.supervisorPosition, 120),
        supervisorEmail: snapshotText(student.supervisorEmail, 254), supervisorPhone: snapshotText(student.supervisorPhone, 40),
        internshipRole: snapshotText(student.internshipRole, 160), startDate: snapshotText(student.startDate, 10),
        endDate: snapshotText(student.endDate, 10), workArrangement: snapshotText(student.workArrangement, 80),
        status: 'approved',
      };
      const requiredCompanyFields = ['companyName', 'companyAddress', 'supervisorName', 'supervisorEmail', 'internshipRole', 'startDate', 'endDate'];
      if (requiredCompanyFields.some(field => typeof companySnapshot[field] !== 'string' || !companySnapshot[field].trim())) {
        throw Object.assign(new Error('The approved placement is missing required company or supervisor details.'), { status: 409 });
      }

      const definitions = configuredRequirements.empty
        ? [...defaultRequirementIds].map(id => ({ id, label: id.replace(/_/g, ' '), required: true, category: 'Pre-OJT' }))
        : configuredRequirements.docs.map(item => ({ id: item.id, ...item.data() }));
      if (definitions.length > 100) throw Object.assign(new Error('The section requirement list is too large for final review. Contact your coordinator.'), { status: 409 });
      const preDeploymentRequirements = definitions.filter(item => item.required !== false
        && (!item.category || /pre|deploy/i.test(item.category)));
      const savedRequirements = student.requirements || {};
      const missing = preDeploymentRequirements.filter(item => !['submitted', 'approved'].includes(savedRequirements[item.id]?.status));
      if (missing.length) throw Object.assign(new Error('Complete all required pre-deployment documents before submitting final review.'), { status: 409 });
      const requirementSnapshot = definitions.map(item => ({
        id: snapshotText(item.id, 120), label: snapshotText(item.label || item.id, 160),
        status: snapshotText(savedRequirements[item.id]?.status, 40) || 'not_submitted',
        fileName: typeof savedRequirements[item.id]?.fileName === 'string' ? savedRequirements[item.id].fileName.slice(0, 180) : '',
        submittedAt: typeof savedRequirements[item.id]?.submittedAt === 'string' ? savedRequirements[item.id].submittedAt : '',
      }));

      const data = {
        studentId: req.user.uid, studentName: placementStudentName(student),
        sectionId: student.sectionId, department: student.department,
        coordinatorId, companyProposalId, status: 'pending_review', submittedAt: now, updatedAt: now,
        requirementSnapshot, companySnapshot, reviewReason: '',
        createdAt: existing?.createdAt || now, reviewedBy: null, reviewedAt: null,
      };
      transaction.set(requestRef, data);
      transaction.set(adminDb.collection('notifications').doc(), indexedNotice({
        recipientId: coordinatorId, senderId: req.user.uid, senderRole: 'student',
        title: existing ? 'Final review resubmitted' : 'Final review submitted',
        message: `${placementStudentName(student)} submitted a pre-deployment package for review.`,
        type: 'review', read: false, createdAt: now,
      }));
      writeAuditInTransaction(transaction, {
        actorId: req.user.uid, actorRole: 'student',
        action: existing ? 'final_review.resubmitted' : 'final_review.submitted',
        targetType: 'finalReviewRequests', targetId: requestRef.id,
        details: { sectionId: student.sectionId },
      });
      return { requestId: requestRef.id, status: 'pending_review', submittedAt: now };
    });
    return res.status(requestId ? 200 : 201).json({ success: true, ...submitted });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not submit the final review package.' });
  }
});

app.post('/coordinator/final-reviews/:requestId/decision', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator approval is required.' });
  if (!allowRate(req, res, { limit: 30, windowMs: 60 * 60_000, key: request => `final-review:${request.staff.uid}` })) return;
  const { status, reason = '' } = req.body || {};
  const note = typeof reason === 'string' ? reason.trim().slice(0, 2000) : '';
  if (!['approved', 'needs_revision', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid decision.' });
  if (status !== 'approved' && !note) return res.status(400).json({ error: 'A reason is required for this decision.' });
  try {
    const requestRef = adminDb.collection('finalReviewRequests').doc(req.params.requestId);
    const now = new Date().toISOString();
    let studentId;
    await adminDb.runTransaction(async transaction => {
      const requestSnap = await transaction.get(requestRef);
      if (!requestSnap.exists) throw Object.assign(new Error('Final review request not found.'), { status: 404 });
      const review = requestSnap.data();
      const studentRef = adminDb.collection('users').doc(review.studentId);
      const studentSnap = await transaction.get(studentRef);
      if (!studentSnap.exists || studentSnap.data().role !== 'student') throw Object.assign(new Error('Student not found.'), { status: 404 });
      if (review.sectionId !== studentSnap.data().sectionId || review.department !== studentSnap.data().department) {
        throw Object.assign(new Error('The submitted review assignment no longer matches the student profile.'), { status: 409 });
      }
      if (req.staff.role === 'coordinator' && !(await coordinatorOwnsStudent(req.staff.uid, studentSnap.data()))) {
        throw Object.assign(new Error('You cannot review a student outside your assigned section.'), { status: 403 });
      }
      if (review.status !== 'pending_review') throw Object.assign(new Error('This request has already been reviewed.'), { status: 409 });
      assertRecordsOpen(studentSnap.data());
      if (status === 'approved') {
        if (studentSnap.data().accountApproved !== true) throw Object.assign(new Error('The student account must be approved before final approval.'), { status: 409 });
        const student = studentSnap.data();
        if (student.placementStatus !== 'approved') throw Object.assign(new Error('The official company placement must be approved first.'), { status: 409 });
        if ((review.companyProposalId && review.companyProposalId !== student.placementProposalId)
          || (review.companySnapshot?.companyId && review.companySnapshot.companyId !== student.companyId)) {
          throw Object.assign(new Error('The placement changed after this review was submitted. Ask the student to submit a new final review.'), { status: 409 });
        }
        const requirementsRef = adminDb.collection('sections').doc(studentSnap.data().sectionId).collection('requirements');
        const configuredRequirements = await transaction.get(requirementsRef);
        const requiredIds = configuredRequirements.empty
          ? ['application_form', 'updated_resume', 'medical_certificate', 'endorsement_letter', 'signed_moa']
          : configuredRequirements.docs
            .filter(item => item.data().required !== false && (!item.data().category || /pre|deploy/i.test(item.data().category)))
            .map(item => item.id);
        const submissions = student.requirements || {};
        const missing = requiredIds.filter(id => submissions[id]?.status !== 'approved');
        if (missing.length) {
          const labels = new Map(configuredRequirements.docs.map(doc => [doc.id, doc.data().label]));
          const blockers = missing.slice(0, 8).map(id => {
            const submission = submissions[id];
            const status = submission?.autoReview?.status === 'needs_review' ? 'needs coordinator review'
              : ['submitted', 'needs_revision', 'rejected'].includes(submission?.status)
                ? submission.status.replaceAll('_', ' ') : 'not submitted';
            return (snapshotText(labels.get(id), 160) || id.replaceAll('_', ' ')) + ' (' + status + ')';
          });
          const more = missing.length > blockers.length ? ' and ' + (missing.length - blockers.length) + ' more' : '';
          throw Object.assign(new Error('Approve these required documents before final approval: ' + blockers.join(', ') + more + '.'), { status: 409 });
        }
      }
      studentId = review.studentId;
      transaction.update(requestRef, { status, reviewReason: note, reviewedBy: req.staff.uid, reviewedAt: now, updatedAt: now });
      if (status === 'approved') transaction.update(studentRef, { preDeploymentStatus: 'approved' });
      transaction.set(adminDb.collection('notifications').doc(), indexedNotice({
        recipientId: studentId,
        senderId: req.staff.uid,
        senderRole: req.staff.role,
        title: `Final review ${status === 'needs_revision' ? 'needs changes' : status}`,
        message: status === 'approved' ? 'Your final review was approved.' : note,
        type: 'review', read: false, createdAt: now,
      }));
    });
    return res.json({ success: true, status, studentId });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not record final-review decision.' });
  }
});

app.post('/coordinator/students/:studentId/logbook/:entryId/decision', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!allowRate(req, res, { limit: 60, windowMs: 60 * 60_000, key: request => `logbook-review:${request.staff.uid}` })) return;
  const { status, reason } = req.body || {};
  if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid logbook decision.' });
  const customReason = typeof reason === 'string' ? reason.trim().slice(0, 1000) : '';
  if (status === 'rejected' && !customReason) return res.status(400).json({ error: 'Add a reason so the student knows what to change.' });
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(req.params.entryId)) return res.status(400).json({ error: 'Invalid logbook entry.' });
  const studentRef = adminDb.collection('users').doc(req.params.studentId);
  const coordinatorRef = adminDb.collection('users').doc(req.staff.uid);
  const entryRef = studentRef.collection('logbook').doc(req.params.entryId);
  const now = new Date().toISOString();
  try {
    await adminDb.runTransaction(async transaction => {
      const [studentSnap, coordinatorSnap] = await Promise.all([transaction.get(studentRef), transaction.get(coordinatorRef)]);
      if (!studentSnap.exists || studentSnap.data().role !== 'student') throw Object.assign(new Error('Student not found.'), { status: 404 });
      const student = studentSnap.data();
      if (!coordinatorSnap.exists || coordinatorSnap.data().role !== 'coordinator'
        || coordinatorSnap.data().department !== student.department || !student.sectionId) {
        throw Object.assign(new Error('You can only review students in your assigned sections.'), { status: 403 });
      }
      const sectionSnap = await transaction.get(adminDb.collection('sections').doc(student.sectionId));
      if (!sectionSnap.exists || sectionSnap.data().coordinatorId !== req.staff.uid
        || sectionSnap.data().department !== coordinatorSnap.data().department) {
        throw Object.assign(new Error('You can only review students in your assigned sections.'), { status: 403 });
      }
      const entrySnap = await transaction.get(entryRef);
      assertRecordsOpen(student);
      if (!entrySnap.exists) throw Object.assign(new Error('Logbook entry not found.'), { status: 404 });
      if (entrySnap.data().status !== 'pending') throw Object.assign(new Error('This entry is no longer awaiting review.'), { status: 409 });
      const reviewReason = status === 'rejected' ? customReason : '';
      transaction.update(entryRef, { status, reviewedBy: req.staff.uid, reviewedAt: now, reviewReason });
      transaction.set(adminDb.collection('notifications').doc(), indexedNotice({
        recipientId: req.params.studentId, senderId: req.staff.uid, senderRole: 'coordinator',
        title: status === 'approved' ? 'Logbook approved' : 'Logbook rejected',
        message: status === 'approved' ? 'Your logbook entry was approved.' : reviewReason,
        type: 'logbook', read: false, createdAt: now,
      }));
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: 'coordinator', action: 'logbook.reviewed',
        targetType: 'logbook', targetId: req.params.entryId,
        details: { studentId: req.params.studentId, sectionId: student.sectionId, status },
      });
    });
    return res.json({ success: true, status });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not process this logbook review.' });
  }
});

app.get('/coordinator/placement-workspace', requireStaff, require('./coordinatorPlacementWorkspace').createPlacementWorkspaceHandler({ adminDb, allowRate }));

app.get('/coordinator/companies', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  try {
    const [companySnapshot, studentSnapshot] = await Promise.all([
      adminDb.collection('companies').get(),
      adminDb.collection('users').where('placementStatus', '==', 'approved').get(),
    ]);
    const occupiedByCompany = new Map();
    studentSnapshot.docs.forEach(snapshot => {
      const student = snapshot.data();
      if (student.role === 'student' && typeof student.companyId === 'string' && student.companyId) {
        occupiedByCompany.set(student.companyId, (occupiedByCompany.get(student.companyId) || 0) + 1);
      }
    });
    const companies = companySnapshot.docs.filter(snapshot => companyVisibleToStaff(req.staff, snapshot.data())).map(snapshot => {
      const company = snapshot.data();
      const capacity = Number.isSafeInteger(company.capacity) ? company.capacity : null;
      const occupiedSlots = occupiedByCompany.get(snapshot.id) || 0;
      return { id: snapshot.id, name: snapshotText(company.name, 160), address: snapshotText(company.address, 300),
        industry: snapshotText(company.industry, 120), email: snapshotText(company.email, 254), phone: snapshotText(company.phone, 60),
        active: company.active !== false && company.status !== 'inactive', capacity, occupiedSlots,
        availableSlots: capacity === null ? null : Math.max(0, capacity - occupiedSlots) };
    }).filter(company => company.active).sort((a, b) => a.name.localeCompare(b.name));
    return res.json({ companies });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Could not load companies for placement review.' });
  }
});

app.get('/coordinator/placement-history', requireStaff,
  require('./coordinatorPlacementHistory').createPlacementHistoryHandler({ adminDb, allowRate }));

app.post('/coordinator/endorsements/:proposalId/draft', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  res.set('Cache-Control', 'no-store');
  if (!allowRate(req, res, { limit: 30, windowMs: 60 * 60_000, key: request => `endorsement-draft:${request.staff.uid}` })) return;
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(req.params.proposalId)
    || Object.keys(req.body || {}).length > 0) {
    return res.status(400).json({ error: 'Invalid endorsement draft request.' });
  }

  const proposalId = req.params.proposalId;
  const templateVersion = 'pathway-endorsement-draft-v1';
  const endorsementRef = adminDb.collection('endorsements').doc(proposalId);
  const proposalRef = adminDb.collection('companyProposals').doc(proposalId);
  try {
    const draft = await adminDb.runTransaction(async transaction => {
      const endorsementSnap = await transaction.get(endorsementRef);
      if (!endorsementSnap.exists) throw Object.assign(new Error('Endorsement record not found.'), { status: 404 });
      const endorsement = endorsementSnap.data();
      if (endorsement.status !== 'awaiting_document' || endorsement.proposalId !== proposalId) {
        throw Object.assign(new Error('This placement no longer needs an endorsement draft.'), { status: 409 });
      }
      if (typeof endorsement.studentId !== 'string' || typeof endorsement.sectionId !== 'string') {
        throw Object.assign(new Error('The endorsement record is incomplete.'), { status: 409 });
      }

      const coordinatorRef = adminDb.collection('users').doc(req.staff.uid);
      const studentRef = adminDb.collection('users').doc(endorsement.studentId);
      const sectionRef = adminDb.collection('sections').doc(endorsement.sectionId);
      const [coordinatorSnap, studentSnap, sectionSnap, proposalSnap] = await Promise.all([
        transaction.get(coordinatorRef), transaction.get(studentRef), transaction.get(sectionRef), transaction.get(proposalRef),
      ]);
      if (!coordinatorSnap.exists || coordinatorSnap.data().role !== 'coordinator'
        || !sectionSnap.exists || sectionSnap.data().coordinatorId !== req.staff.uid
        || sectionSnap.data().department !== coordinatorSnap.data().department
        || endorsement.department !== coordinatorSnap.data().department) {
        throw Object.assign(new Error('You can only prepare letters for your assigned sections.'), { status: 403 });
      }
      assertRecordsOpen(studentSnap.data());
      if (!studentSnap.exists || studentSnap.data().role !== 'student' || studentSnap.data().accountApproved !== true
        || studentSnap.data().placementStatus !== 'approved' || studentSnap.data().placementProposalId !== proposalId
        || studentSnap.data().companyId !== endorsement.companyId
        || !proposalSnap.exists || proposalSnap.data().status !== 'approved'
        || proposalSnap.data().studentId !== endorsement.studentId
        || proposalSnap.data().sectionId !== endorsement.sectionId
        || proposalSnap.data().department !== endorsement.department
        || proposalSnap.data().companyId !== endorsement.companyId
        || proposalSnap.data().companyName !== endorsement.companyName) {
        throw Object.assign(new Error('The approved placement has changed. Refresh the placement queue before preparing a draft.'), { status: 409 });
      }

      const requiredFields = ['studentName', 'companyName', 'companyAddress', 'supervisorName', 'internshipRole', 'startDate', 'endDate'];
      if (requiredFields.some(field => typeof endorsement[field] !== 'string' || !endorsement[field].trim())) {
        throw Object.assign(new Error('The approved placement is missing information required for the letter.'), { status: 409 });
      }

      const preparedAt = new Date().toISOString();
      const currentVersion = Number.isSafeInteger(endorsement.draftVersion) && endorsement.draftVersion > 0
        ? endorsement.draftVersion : 0;
      const draftVersion = currentVersion + 1;
      const coordinator = coordinatorSnap.data();
      const coordinatorName = placementStudentName(coordinator);
      const draftSnapshot = {
        studentName: endorsement.studentName, department: endorsement.department,
        sectionName: snapshotText(sectionSnap.data().name, 160), companyName: endorsement.companyName,
        companyAddress: endorsement.companyAddress, supervisorName: endorsement.supervisorName,
        internshipRole: endorsement.internshipRole, startDate: endorsement.startDate, endDate: endorsement.endDate,
      };
      transaction.update(endorsementRef, {
        draftStatus: 'prepared', draftPreparedAt: preparedAt,
        draftPreparedBy: req.staff.uid, draftPreparedByName: coordinatorName,
        draftVersion, draftTemplateVersion: templateVersion, draftSnapshot,
      });
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: 'coordinator', action: 'endorsement.draft_prepared',
        targetType: 'endorsements', targetId: proposalId,
        details: { studentId: endorsement.studentId, sectionId: endorsement.sectionId, draftVersion, templateVersion },
      });

      return {
        proposalId, draftVersion, templateVersion, preparedAt, preparedBy: coordinatorName, ...draftSnapshot,
      };
    });
    return res.json({ success: true, draft });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not prepare the endorsement draft.' });
  }
});

// The draft is not an issued letter. Only the coordinator-verified private
// upload for the student's *current* placement can be mailed externally.
app.post('/coordinator/endorsements/:proposalId/send', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!allowRate(req, res, { limit: 10, windowMs: 60 * 60_000, key: request => `endorsement-send:${request.staff.uid}` })) return;
  const proposalId = req.params.proposalId;
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(proposalId) || Object.keys(req.body || {}).length) {
    return res.status(400).json({ error: 'Invalid endorsement delivery request.' });
  }
  const endorsementRef = adminDb.collection('endorsements').doc(proposalId);
  const mailer = endorsementMailer();
  try {
    const endorsementSnap = await endorsementRef.get();
    if (!endorsementSnap.exists) return res.status(404).json({ error: 'Endorsement not found.' });
    const endorsement = endorsementSnap.data();
    const studentRef = adminDb.collection('users').doc(endorsement.studentId);
    const proposalRef = adminDb.collection('companyProposals').doc(proposalId);
    const [studentSnap, proposalSnap] = await Promise.all([studentRef.get(), proposalRef.get()]);
    const student = studentSnap.exists ? studentSnap.data() : null;
    if (!student || student.role !== 'student') return res.status(404).json({ error: 'Student not found.' });
    if (!(await coordinatorOwnsStudent(req.staff.uid, student))
      || endorsement.sectionId !== student.sectionId || endorsement.department !== student.department) {
      return res.status(403).json({ error: 'You can only deliver endorsements for students in your assigned sections.' });
    }
    const proposal = proposalSnap.exists ? proposalSnap.data() : null;
    const signedCopy = student.requirements?.endorsement_letter;
    const currentPlacement = proposal?.status === 'approved' && proposal.studentId === endorsement.studentId
      && proposal.sectionId === student.sectionId && proposal.department === student.department
      && proposal.companyId === endorsement.companyId && student.companyId === endorsement.companyId
      && student.placementProposalId === proposalId && student.endorsementId === proposalId
      && student.placementStatus === 'approved' && endorsement.proposalId === proposalId
      && endorsement.status === 'signed_copy_verified';
    const privateSignedCopy = signedCopy?.status === 'approved'
      && signedCopy.placementProposalId === proposalId
      && signedCopy.reviewedAt === endorsement.signedCopyVerifiedAt
      && signedCopy.cloudinaryDeliveryType === 'authenticated'
      && typeof signedCopy.cloudinaryAssetId === 'string'
      && /^[A-Za-z0-9_-]{16,80}$/.test(signedCopy.cloudinaryAssetId)
      && Number.isSafeInteger(signedCopy.uploadedBytes) && signedCopy.uploadedBytes > 0
      && signedCopy.uploadedBytes <= MAX_UPLOAD_BYTES;
    if (!currentPlacement || !privateSignedCopy) {
      return res.status(409).json({ error: 'The current placement needs a coordinator-verified private signed endorsement copy before email delivery.' });
    }
    const authStudent = await adminAuth.getUser(endorsement.studentId);
    const studentEmail = authStudent.email?.trim() || '';
    const companyEmail = endorsement.companyEmail?.trim() || '';
    if (!validEmail(studentEmail) || !validEmail(companyEmail)
      || studentEmail.toLowerCase() === companyEmail.toLowerCase()
      || studentEmail.toLowerCase() !== String(student.email || '').trim().toLowerCase()
      || companyEmail.toLowerCase() !== String(student.companyEmail || '').trim().toLowerCase()) {
      return res.status(409).json({ error: 'Confirm the student and official company email addresses before delivery.' });
    }
    if (!mailer || !cloudinaryConfig()) {
      return res.status(503).json({ error: 'Email or protected document delivery is not configured on the backend.' });
    }
    if (endorsement.deliveryStatus === 'sent' || endorsement.deliveryStatus === 'sending') {
      return res.status(409).json({ error: endorsement.deliveryStatus === 'sent'
        ? 'This signed copy has already been sent to both recipients.'
        : 'A delivery is in progress or needs reconciliation. Check the mail provider and delivery record before retrying.' });
    }
    const fileName = String(signedCopy.fileName || 'signed-endorsement.pdf').replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 160);
    const bytes = await fetchCloudinaryAssetDownload({
      ...cloudinaryConfig(), assetId: signedCopy.cloudinaryAssetId, fileName,
    });
    if (bytes.length !== signedCopy.uploadedBytes) {
      return res.status(502).json({ error: 'The protected signed copy did not match its verified upload size.' });
    }

    const attemptId = crypto.randomUUID();
    const now = new Date().toISOString();
    const reserved = await adminDb.runTransaction(async transaction => {
      const [freshEndorsementSnap, freshStudentSnap, freshProposalSnap, sectionSnap] = await Promise.all([
        transaction.get(endorsementRef), transaction.get(studentRef), transaction.get(proposalRef),
        transaction.get(adminDb.collection('sections').doc(student.sectionId)),
      ]);
      const fresh = freshEndorsementSnap.data();
      const freshStudent = freshStudentSnap.data();
      assertRecordsOpen(freshStudent);
      const freshProposal = freshProposalSnap.data();
      if (!fresh || !freshStudent || !freshProposal || !sectionSnap.exists
        || sectionSnap.data().coordinatorId !== req.staff.uid
        || sectionSnap.data().department !== req.staff.data.department
        || freshStudent.sectionId !== student.sectionId || freshStudent.department !== student.department
        || String(freshStudent.email || '').trim().toLowerCase() !== studentEmail.toLowerCase()
        || String(freshStudent.companyEmail || '').trim().toLowerCase() !== companyEmail.toLowerCase()
        || freshStudent.placementProposalId !== proposalId || freshStudent.endorsementId !== proposalId
        || freshStudent.placementStatus !== 'approved' || freshStudent.companyId !== endorsement.companyId
        || freshProposal.status !== 'approved' || freshProposal.studentId !== endorsement.studentId
        || freshProposal.companyId !== endorsement.companyId
        || freshProposal.sectionId !== student.sectionId || freshProposal.department !== student.department
        || fresh.sectionId !== student.sectionId || fresh.department !== student.department
        || fresh.companyId !== endorsement.companyId
        || fresh.status !== 'signed_copy_verified' || fresh.signedCopyVerifiedAt !== signedCopy.reviewedAt
        || freshStudent.requirements?.endorsement_letter?.status !== 'approved'
        || freshStudent.requirements.endorsement_letter.cloudinaryDeliveryType !== 'authenticated'
        || freshStudent.requirements.endorsement_letter.placementProposalId !== proposalId
        || freshStudent.requirements.endorsement_letter.cloudinaryAssetId !== signedCopy.cloudinaryAssetId
        || freshStudent.requirements.endorsement_letter.uploadedBytes !== bytes.length
        || fresh.companyEmail !== companyEmail) {
        throw Object.assign(new Error('The placement or verified signed copy changed. Refresh before sending.'), { status: 409 });
      }
      if (!['not_sent', 'failed', 'partial_failed'].includes(fresh.deliveryStatus)) {
        throw Object.assign(new Error('This delivery was already sent or is awaiting reconciliation.'), { status: 409 });
      }
      const previous = fresh.deliveryRecipients || {};
      const addresses = { student: studentEmail, company: companyEmail };
      const recipients = {};
      for (const kind of ['student', 'company']) {
        const prior = previous[kind];
        if (prior && prior.email !== addresses[kind]) {
          throw Object.assign(new Error('A recipient address changed after an attempt. Reconcile the delivery before retrying.'), { status: 409 });
        }
        if (fresh.deliveryStatus !== 'not_sent' && !prior) {
          throw Object.assign(new Error('The prior delivery record is incomplete. Reconcile it before retrying.'), { status: 409 });
        }
        if (prior?.status === 'sent') { recipients[kind] = prior; continue; }
        if (prior && prior.status !== 'failed') {
          throw Object.assign(new Error('The prior delivery outcome is uncertain. Reconcile it before retrying.'), { status: 409 });
        }
        recipients[kind] = {
          email: addresses[kind], status: 'pending',
          messageId: `<endorsement-${proposalId}-${attemptId}-${kind}@${mailer.from.split('@')[1]}>`,
          attemptId,
        };
      }
      if (!Object.values(recipients).some(recipient => recipient.status === 'pending')) {
        throw Object.assign(new Error('Both recipients have already received this letter.'), { status: 409 });
      }
      transaction.update(endorsementRef, {
        deliveryStatus: 'sending', deliveryRecipients: recipients,
        deliveryAttemptId: attemptId, deliveryAttemptedAt: now, deliveryAttemptedBy: req.staff.uid,
        signedCopyAssetId: signedCopy.cloudinaryAssetId,
      });
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: 'coordinator', action: 'endorsement.delivery_started',
        targetType: 'endorsements', targetId: proposalId,
        details: { studentId: endorsement.studentId, sectionId: student.sectionId, attemptId,
          recipientKinds: Object.entries(recipients).filter(([, value]) => value.status === 'pending').map(([kind]) => kind) },
      });
      return recipients;
    });

    for (const kind of ['student', 'company']) {
      const recipient = reserved[kind];
      if (recipient.status !== 'pending') continue;
      let sentMessageId = recipient.messageId;
      let accepted = false;
      try {
        sentMessageId = await sendEndorsement({
          mailer, to: recipient.email, studentName: endorsement.studentName || 'the student',
          companyName: endorsement.companyName, fileName, bytes, messageId: recipient.messageId,
        });
        accepted = true;
      } catch (mailError) {
        console.error('Endorsement SMTP delivery failed:', mailError.code || mailError.name || 'unknown');
      }
      const recordedAt = new Date().toISOString();
      await adminDb.runTransaction(async transaction => {
        const snapshot = await transaction.get(endorsementRef);
        const current = snapshot.data();
        if (!current || current.deliveryStatus !== 'sending' || current.deliveryAttemptId !== attemptId
          || current.deliveryRecipients?.[kind]?.status !== 'pending') {
          throw Object.assign(new Error('The delivery outcome could not be recorded. Reconcile with the mail provider.'), { status: 409 });
        }
        const recipients = { ...current.deliveryRecipients, [kind]: {
          ...current.deliveryRecipients[kind], status: accepted ? 'sent' : 'failed',
          ...(accepted ? { sentAt: recordedAt, messageId: sentMessageId } : { failedAt: recordedAt }),
        } };
        transaction.update(endorsementRef, { deliveryRecipients: recipients });
        if (accepted && kind === 'student') transaction.set(adminDb.collection('notifications').doc(), indexedNotice({
          recipientId: endorsement.studentId, senderId: req.staff.uid, senderRole: 'coordinator',
          title: 'Signed endorsement sent', message: 'Your verified signed endorsement copy was emailed to you.',
          type: 'endorsement', read: false, createdAt: recordedAt,
        }));
        writeAuditInTransaction(transaction, {
          actorId: req.staff.uid, actorRole: 'coordinator',
          action: accepted ? 'endorsement.email_accepted' : 'endorsement.email_failed',
          targetType: 'endorsements', targetId: proposalId,
          details: { studentId: endorsement.studentId, sectionId: student.sectionId, attemptId, recipientKind: kind },
        });
      });
    }
    const deliveryStatus = await adminDb.runTransaction(async transaction => {
      const snapshot = await transaction.get(endorsementRef);
      const current = snapshot.data();
      if (!current || current.deliveryStatus !== 'sending' || current.deliveryAttemptId !== attemptId) {
        throw Object.assign(new Error('Delivery status needs reconciliation.'), { status: 409 });
      }
      const statuses = ['student', 'company'].map(kind => current.deliveryRecipients?.[kind]?.status);
      if (statuses.some(status => !['sent', 'failed'].includes(status))) {
        throw Object.assign(new Error('Delivery status needs reconciliation.'), { status: 409 });
      }
      const status = statuses.every(value => value === 'sent') ? 'sent'
        : statuses.some(value => value === 'sent') ? 'partial_failed' : 'failed';
      transaction.update(endorsementRef, {
        deliveryStatus: status,
        ...(status === 'sent' ? { emailAcceptedAt: new Date().toISOString() } : {}),
      });
      return status;
    });
    return res.status(deliveryStatus === 'sent' ? 200 : 502).json({
      success: deliveryStatus === 'sent', deliveryStatus,
      ...(deliveryStatus !== 'sent' ? { error: 'Some recipients were not accepted by the email server. Review the status and retry failed recipients only.' } : {}),
    });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error('Endorsement delivery failed:', error.code || error.name || 'unknown');
    return res.status(502).json({ error: 'Endorsement delivery could not finish. Check the delivery record before retrying.' });
  }
});

app.post('/coordinator/company-placements/:proposalId/decision', requireStaff, decideCompanyPlacement);
app.post('/coordinator/sections/:sectionId/placements/:studentId/assign', requireStaff, decideCompanyPlacement);

async function decideCompanyPlacement(req, res) {
  const directAssignment = req.params.studentId !== undefined;
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!allowRate(req, res, { limit: 40, windowMs: 60 * 60_000, key: request => `placement-review:${request.staff.uid}` })) return;
  const { reason = '' } = req.body || {};
  const status = directAssignment ? 'approved' : req.body?.status;
  const requestedCompanyId = req.body?.companyId;
  if (requestedCompanyId !== undefined && (typeof requestedCompanyId !== 'string'
    || !/^[A-Za-z0-9_-]{1,120}$/.test(requestedCompanyId))) {
    return res.status(400).json({ error: 'Choose a valid company directory entry.' });
  }
  const note = typeof reason === 'string' ? reason.trim().slice(0, 2000) : '';
  if (!['approved', 'needs_revision', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid placement decision.' });
  if (status !== 'approved' && !note) return res.status(400).json({ error: 'A reason is required for this decision.' });
  let assignmentFields;
  if (directAssignment) {
    if (![req.params.studentId, req.params.sectionId, requestedCompanyId].every(value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,120}$/.test(value))) {
      return res.status(400).json({ error: 'Choose a valid section, student, and company.' });
    }
    try {
      assignmentFields = Object.fromEntries(['supervisorName', 'supervisorEmail', 'internshipRole', 'startDate', 'endDate', 'workArrangement']
        .map(field => [field, boundedText(req.body?.[field], field, placementProposalFields[field])]));
      const { supervisorEmail, startDate, endDate } = assignmentFields;
      if (Object.values(assignmentFields).some(value => !value) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supervisorEmail)
        || !isIsoDate(startDate) || !isIsoDate(endDate) || endDate < startDate
        || !['On-site', 'Remote', 'Hybrid'].includes(assignmentFields.workArrangement)) {
        throw new Error('Complete the assignment with a valid supervisor email, schedule, and work arrangement.');
      }
    } catch (error) {
      return res.status(400).json({ error: error.message });
    }
  }
  const proposals = adminDb.collection('companyProposals');
  const proposalRef = directAssignment ? proposals.doc() : proposals.doc(req.params.proposalId);
  const coordinatorRef = adminDb.collection('users').doc(req.staff.uid);
  const now = new Date().toISOString();
  try {
    await adminDb.runTransaction(async transaction => {
      const proposalSnap = directAssignment ? null : await transaction.get(proposalRef);
      if (!directAssignment && !proposalSnap.exists) throw Object.assign(new Error('Placement proposal not found.'), { status: 404 });
      const studentRef = adminDb.collection('users').doc(directAssignment ? req.params.studentId : proposalSnap.data().studentId);
      const [studentSnap, coordinatorSnap] = await Promise.all([transaction.get(studentRef), transaction.get(coordinatorRef)]);
      if (!studentSnap.exists || studentSnap.data().role !== 'student') throw Object.assign(new Error('Student not found.'), { status: 404 });
      const student = studentSnap.data();
      const proposal = directAssignment ? {
        ...assignmentFields, studentId: studentRef.id, studentName: placementStudentName(student),
        sectionId: req.params.sectionId, department: student.department,
        coordinatorId: req.staff.uid, source: 'coordinator_assignment', createdAt: now,
      } : proposalSnap.data();
      if (!coordinatorSnap.exists || coordinatorSnap.data().role !== 'coordinator'
        || coordinatorSnap.data().department !== student.department || !student.sectionId
        || proposal.sectionId !== student.sectionId || proposal.department !== student.department) {
        throw Object.assign(new Error('You can only review placement proposals from your assigned sections.'), { status: 403 });
      }
      const sectionSnap = await transaction.get(adminDb.collection('sections').doc(student.sectionId));
      if (!sectionSnap.exists || sectionSnap.data().coordinatorId !== req.staff.uid
        || sectionSnap.data().department !== coordinatorSnap.data().department) {
        throw Object.assign(new Error('You can only review placement proposals from your assigned sections.'), { status: 403 });
      }
      if (directAssignment) {
        if (student.accountApproved !== true || student.placementStatus === 'approved') {
          throw Object.assign(new Error('Choose an active student who has no assigned placement.'), { status: 409 });
        }
        const pending = await transaction.get(proposals.where('studentId', '==', studentRef.id).where('status', '==', 'pending_review').limit(1));
        if (!pending.empty) throw Object.assign(new Error('Review the student’s pending request before assigning a placement.'), { status: 409 });
      } else if (proposal.status !== 'pending_review') throw Object.assign(new Error('This placement proposal has already been reviewed.'), { status: 409 });
      assertRecordsOpen(student);
      const decisionFields = { status, reviewReason: note, reviewedBy: req.staff.uid, reviewedAt: now, updatedAt: now };
      let needsFreshFinalReview = false;
      if (status === 'approved') {
        const companyId = requestedCompanyId || proposal.companyId;
        if (!companyId) throw Object.assign(new Error('Map this proposal to an active company directory entry before approval.'), { status: 409 });
        const companyRef = adminDb.collection('companies').doc(companyId);
        const currentCompanyId = student.placementStatus === 'approved' && typeof student.companyId === 'string'
          ? student.companyId : '';
        const currentCompanyRef = currentCompanyId && currentCompanyId !== companyId
          ? adminDb.collection('companies').doc(currentCompanyId) : null;
        const [companySnap, currentCompanySnap] = await Promise.all([
          transaction.get(companyRef),
          currentCompanyRef ? transaction.get(currentCompanyRef) : Promise.resolve(null),
        ]);
        if (!companySnap.exists || companySnap.data().active === false || companySnap.data().status === 'inactive') {
          throw Object.assign(new Error('The selected company is not active in the company directory.'), { status: 409 });
        }
        if (!companyInDepartment(companySnap.data(), student.department)) {
          throw Object.assign(new Error('This company belongs to another department.'), { status: 409 });
        }
        const company = companySnap.data();
        const capacity = Number(company.capacity);
        if (!Number.isSafeInteger(capacity) || capacity < 1) {
          throw Object.assign(new Error('Set a valid company capacity before approving this placement.'), { status: 409 });
        }
        const targetAssignments = await transaction.get(adminDb.collection('users').where('companyId', '==', companyId));
        const targetOccupied = targetAssignments.docs.filter(item => item.data().role === 'student' && item.data().placementStatus === 'approved').length;
        const alreadyAtCompany = currentCompanyId === companyId;
        if (!alreadyAtCompany && targetOccupied >= capacity) {
          throw Object.assign(new Error('This company has no internship slots available.'), { status: 409 });
        }

        // A new approval starts a new endorsement preparation record. Preserve
        // the prior record for audit, but do not leave old pending paperwork in
        // the coordinator's active queue after a placement change.
        const priorEndorsementId = typeof student.endorsementId === 'string' ? student.endorsementId : '';
        const priorEndorsementRef = priorEndorsementId && /^[A-Za-z0-9_-]{1,120}$/.test(priorEndorsementId)
          && priorEndorsementId !== proposalRef.id ? adminDb.collection('endorsements').doc(priorEndorsementId) : null;
        const priorEndorsementSnap = priorEndorsementRef ? await transaction.get(priorEndorsementRef) : null;
        if (priorEndorsementSnap?.data()?.deliveryStatus === 'sending') {
          throw Object.assign(new Error('The previous placement has an endorsement email attempt in progress or awaiting reconciliation. Resolve it before changing the official assignment.'), { status: 409 });
        }
        const replacingApprovedPlacement = student.placementStatus === 'approved'
          && student.placementProposalId !== proposalRef.id;
        const priorReviewSnaps = replacingApprovedPlacement
          ? await transaction.get(adminDb.collection('finalReviewRequests').where('studentId', '==', proposal.studentId))
          : null;
        if (priorReviewSnaps && priorReviewSnaps.size > 100) {
          throw Object.assign(new Error('Too many prior final reviews to update safely. Contact the administrator.'), { status: 409 });
        }
        const staleReviews = priorReviewSnaps?.docs.filter(item =>
          ['pending_review', 'approved'].includes(item.data().status)
          && item.data().companyProposalId !== proposalRef.id) || [];
        needsFreshFinalReview = replacingApprovedPlacement
          && (student.preDeploymentStatus === 'approved' || staleReviews.length > 0);

        const oldCompanyUpdates = [];
        if (currentCompanyRef && currentCompanySnap?.exists) {
          const oldCompany = currentCompanySnap.data();
          const oldAssignments = await transaction.get(adminDb.collection('users').where('companyId', '==', currentCompanyId));
          let oldOccupied = oldAssignments.docs.filter(item => item.data().role === 'student' && item.data().placementStatus === 'approved').length;
          oldOccupied = Math.max(0, oldOccupied - 1);
          const oldCapacity = Number(oldCompany.capacity);
          oldCompanyUpdates.push({ ref: currentCompanyRef, occupiedSlots: oldOccupied,
            ...(Number.isSafeInteger(oldCapacity) ? { availableSlots: Math.max(0, oldCapacity - oldOccupied) } : {}) });
        }

        const placementFields = [
          'supervisorName', 'supervisorPosition', 'supervisorEmail', 'supervisorPhone', 'internshipRole',
          'startDate', 'endDate', 'workArrangement',
        ];
        const updates = Object.fromEntries(placementFields.map(field => [field,
          typeof proposal[field] === 'string' ? proposal[field].slice(0, 500) : '',
        ]));
        Object.assign(updates, {
          company: snapshotText(company.name, 160), companyId,
          companyAddress: snapshotText(company.address, 300),
          companyIndustry: snapshotText(company.industry, 120),
          companyEmail: snapshotText(company.email, 254), companyPhone: snapshotText(company.phone, 60),
        });
        updates.placementStatus = 'approved';
        updates.placementProposalId = proposalRef.id;
        updates.endorsementId = proposalRef.id;
        if (needsFreshFinalReview) updates.preDeploymentStatus = 'needs_revision';
        if (replacingApprovedPlacement) {
          // Endorsement and MOA documents refer to a specific host company.
          // Preserve the previous file metadata for review, but require a new
          // upload and coordinator approval before the next final review.
          for (const requirementId of ['endorsement_letter', 'signed_moa']) {
            if (['approved', 'submitted'].includes(student.requirements?.[requirementId]?.status)) {
              updates[`requirements.${requirementId}.status`] = 'needs_revision';
              updates[`requirements.${requirementId}.invalidatedByPlacementProposalId`] = proposalRef.id;
              updates.requirementsStatus = 'needs_revision';
            }
          }
        }
        transaction.update(studentRef, updates);
        const nextOccupied = alreadyAtCompany ? targetOccupied : targetOccupied + 1;
        transaction.update(companyRef, {
          occupiedSlots: nextOccupied, availableSlots: Math.max(0, capacity - nextOccupied), updatedAt: now,
        });
        oldCompanyUpdates.forEach(update => transaction.update(update.ref, {
          occupiedSlots: update.occupiedSlots,
          ...(Number.isSafeInteger(update.availableSlots) ? { availableSlots: update.availableSlots } : {}),
          updatedAt: now,
        }));

        Object.assign(decisionFields, {
          companyId,
          companyName: updates.company,
          companyAddress: updates.companyAddress,
          companyIndustry: updates.companyIndustry,
          companyEmail: updates.companyEmail,
          companyPhone: updates.companyPhone,
        });
        if (priorEndorsementSnap?.exists && priorEndorsementSnap.data().studentId === proposal.studentId
          && ['awaiting_document', 'signed_copy_verified'].includes(priorEndorsementSnap.data().status)) {
          transaction.update(priorEndorsementRef, {
            priorStatus: priorEndorsementSnap.data().status, status: 'superseded',
            supersededAt: now, supersededByProposalId: proposalRef.id,
          });
        }
        transaction.create(adminDb.collection('endorsements').doc(proposalRef.id), {
          studentId: proposal.studentId, studentName: placementStudentName(student),
          department: student.department, sectionId: student.sectionId,
          coordinatorId: req.staff.uid, proposalId: proposalRef.id,
          companyId, companyName: updates.company, companyAddress: updates.companyAddress,
          companyEmail: updates.companyEmail, supervisorName: updates.supervisorName,
          supervisorEmail: updates.supervisorEmail, internshipRole: updates.internshipRole,
          startDate: updates.startDate, endDate: updates.endDate,
          status: 'awaiting_document', deliveryStatus: 'not_sent', createdAt: now,
        });
        staleReviews.forEach(item => transaction.update(item.ref, {
          priorStatus: item.data().status, status: 'superseded', updatedAt: now,
          supersededAt: now, supersededByProposalId: proposalRef.id,
        }));
        const historyRef = adminDb.collection('placementHistory').doc();
        transaction.create(historyRef, {
          studentId: proposal.studentId, studentName: placementStudentName(student),
          department: student.department, sectionId: student.sectionId,
          proposalId: proposalRef.id, coordinatorId: req.staff.uid, status: 'approved', createdAt: now,
          before: {
            companyId: snapshotText(student.companyId, 120), companyName: snapshotText(student.company || student.companyName, 160),
            companyAddress: snapshotText(student.companyAddress, 300), companyIndustry: snapshotText(student.companyIndustry, 120),
            companyEmail: snapshotText(student.companyEmail, 254), companyPhone: snapshotText(student.companyPhone, 60),
            supervisorName: snapshotText(student.supervisorName, 160), supervisorPosition: snapshotText(student.supervisorPosition, 120),
            supervisorEmail: snapshotText(student.supervisorEmail, 254), supervisorPhone: snapshotText(student.supervisorPhone, 60),
            internshipRole: snapshotText(student.internshipRole, 160), workArrangement: snapshotText(student.workArrangement, 80),
            startDate: snapshotText(student.startDate, 30), endDate: snapshotText(student.endDate, 30),
          },
          after: {
            companyId, companyName: updates.company, companyAddress: updates.companyAddress,
            companyIndustry: updates.companyIndustry, companyEmail: updates.companyEmail, companyPhone: updates.companyPhone,
            supervisorName: updates.supervisorName, supervisorPosition: updates.supervisorPosition,
            supervisorEmail: updates.supervisorEmail, supervisorPhone: updates.supervisorPhone,
            internshipRole: updates.internshipRole, workArrangement: updates.workArrangement,
            startDate: updates.startDate, endDate: updates.endDate,
          },
        });
      }
      if (directAssignment) transaction.create(proposalRef, { ...proposal, ...decisionFields });
      else transaction.update(proposalRef, decisionFields);
      transaction.set(adminDb.collection('notifications').doc(), indexedNotice({
        recipientId: proposal.studentId, senderId: req.staff.uid, senderRole: 'coordinator',
        title: `Company placement ${status === 'needs_revision' ? 'needs changes' : status}`,
        message: status === 'approved'
          ? `Your company placement was approved. Endorsement paperwork is pending preparation; no letter has been issued or emailed yet.${needsFreshFinalReview ? ' Your previous final review was superseded. Update the endorsement letter and signed MOA, then submit a new review for this placement.' : ''}`
          : note,
        type: 'placement', read: false, createdAt: now,
      }));
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: 'coordinator', action: 'placement.reviewed',
        targetType: 'companyProposals', targetId: proposalRef.id,
        details: { studentId: proposal.studentId, sectionId: student.sectionId, status,
          ...(decisionFields.companyId ? { companyId: decisionFields.companyId } : {}),
          ...(needsFreshFinalReview ? { finalReviewReset: true } : {}) },
      });
    });
    return res.json({ success: true, status });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not process this placement review.' });
  }
}

app.post('/coordinator/student-roster', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!allowRate(req, res, { limit: 30, windowMs: 60 * 60_000, key: request => `roster:${request.staff.uid}` })) return;
  const { idNumbers } = req.body || {};
  if (!Array.isArray(idNumbers) || idNumbers.length < 1 || idNumbers.length > 250
    || idNumbers.some(id => typeof id !== 'string' || !/^[A-Za-z0-9-]{4,20}$/.test(id.trim()))) {
    return res.status(400).json({ error: 'Provide 1–250 valid student IDs.' });
  }
  const ids = [...new Set(idNumbers.map(id => id.trim()))];
  const now = new Date().toISOString();
  try {
    await adminDb.runTransaction(async transaction => {
      const refs = ids.map(id => adminDb.collection('studentRoster').doc(id));
      const snapshots = await Promise.all(refs.map(ref => transaction.get(ref)));
      for (let index = 0; index < snapshots.length; index += 1) {
        const snapshot = snapshots[index];
        const id = ids[index];
        if (snapshot.exists && snapshot.data().department !== req.staff.data.department) {
          throw Object.assign(new Error(`Student ID ${id} is already owned by another department.`), { status: 409 });
        }
        if (snapshot.exists && snapshot.data().claimedBy) {
          throw Object.assign(new Error(`Student ID ${id} is already claimed by a registered account.`), { status: 409 });
        }
      }
      refs.forEach((ref, index) => {
        const snapshot = snapshots[index];
        transaction.set(ref, {
          idNumber: ids[index], department: req.staff.data.department, active: true,
          ...(snapshot.exists ? { updatedBy: req.staff.uid, updatedAt: now } : { createdBy: req.staff.uid, createdAt: now }),
        }, { merge: true });
      });
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: 'coordinator', action: 'roster.updated',
        targetType: 'studentRoster', targetId: null,
        details: { operation: 'activate', count: ids.length, department: req.staff.data.department },
      });
    });
    return res.json({ success: true, count: ids.length });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not update the authorized roster.' });
  }
});

app.delete('/coordinator/student-roster/:studentId', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!allowRate(req, res, { limit: 60, windowMs: 60 * 60_000, key: request => `roster:${request.staff.uid}` })) return;
  const studentId = req.params.studentId;
  if (!/^[A-Za-z0-9-]{4,20}$/.test(studentId)) return res.status(400).json({ error: 'Invalid student ID.' });
  const rosterRef = adminDb.collection('studentRoster').doc(studentId);
  try {
    await adminDb.runTransaction(async transaction => {
      const rosterSnap = await transaction.get(rosterRef);
      if (!rosterSnap.exists) throw Object.assign(new Error('Student ID was not found.'), { status: 404 });
      if (rosterSnap.data().department !== req.staff.data.department) throw Object.assign(new Error('You cannot change a roster from another department.'), { status: 403 });
      if (rosterSnap.data().active !== true) throw Object.assign(new Error('This student ID is already inactive.'), { status: 409 });
      const now = new Date().toISOString();
      transaction.update(rosterRef, { active: false, updatedBy: req.staff.uid, updatedAt: now });
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: 'coordinator', action: 'roster.updated',
        targetType: 'studentRoster', targetId: studentId, details: { operation: 'deactivate' },
      });
    });
    return res.json({ success: true });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not update the authorized roster.' });
  }
});

app.post('/coordinator/assign-student', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!allowRate(req, res, { limit: 40, windowMs: 60 * 60_000, key: request => `assignment:${request.staff.uid}` })) return;
  const { studentId, sectionId } = req.body || {};
  if (typeof studentId !== 'string' || typeof sectionId !== 'string') return res.status(400).json({ error: 'Student and section are required.' });
  try {
    const sectionRef = adminDb.collection('sections').doc(sectionId);
    const studentRef = adminDb.collection('users').doc(studentId);
    const now = new Date().toISOString();
    await adminDb.runTransaction(async transaction => {
      const [sectionSnap, studentSnap] = await Promise.all([transaction.get(sectionRef), transaction.get(studentRef)]);
      if (!sectionSnap.exists || sectionSnap.data().coordinatorId !== req.staff.uid) throw Object.assign(new Error('You can only assign students to your sections.'), { status: 403 });
      if (!studentSnap.exists || studentSnap.data().role !== 'student') throw Object.assign(new Error('Student not found.'), { status: 404 });
      const student = studentSnap.data();
      if (student.department !== sectionSnap.data().department || student.sectionId) throw Object.assign(new Error('Student must be unassigned and belong to this department.'), { status: 409 });
      assertRecordsOpen(student);
      const hoursRequired = Number(sectionSnap.data().hoursRequired);
      if (!Number.isFinite(hoursRequired) || hoursRequired <= 0) throw Object.assign(new Error('Section has an invalid required-hours setting.'), { status: 409 });
      transaction.update(studentRef, { sectionId, hoursRequired });
      markSupportAssignment(transaction, adminDb, studentId);
      transaction.set(adminDb.collection('notifications').doc(), indexedNotice({
        recipientId: studentId, senderId: req.staff.uid, senderRole: 'coordinator',
        title: 'Section assignment updated', message: `You have been assigned to ${sectionSnap.data().name || 'your OJT section'}.`,
        type: 'registration', read: false, createdAt: now,
      }));
    });
    await recordAudit({ actorId: req.staff.uid, actorRole: req.staff.role, action: 'student.assigned', targetType: 'users', targetId: studentId, details: { sectionId } });
    return res.json({ success: true });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not assign student.' });
  }
});

const registrationSnapshots = new Map();
const registrationName = row => [row.lastName, row.firstName].filter(Boolean).join(', ').trim();
const registrationOrder = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

app.get('/coordinator/registrations', requireStaff, async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  const { sectionId, tab = 'pending', search = '', cursor = '', view = 'rows', refresh = '' } = req.query;
  const tabs = ['pending', 'approved', 'rejected'];
  if (typeof sectionId !== 'string' || (sectionId && !/^[A-Za-z0-9_-]{1,120}$/.test(sectionId))
    || !tabs.includes(tab) || typeof search !== 'string' || search.length > 150
    || typeof cursor !== 'string' || cursor.length > 1200 || !['rows', 'counts'].includes(view)) {
    return res.status(400).json({ error: 'Invalid account query.' });
  }
  const department = req.staff.data.department;
  if (!department) return res.status(403).json({ error: 'Department access required.' });
  const key = JSON.stringify([req.staff.uid, department, sectionId]);
  try {
    if (sectionId) {
      const section = (await adminDb.collection('sections').doc(sectionId).get()).data();
      if (!section || section.coordinatorId !== req.staff.uid || section.department !== department) {
        return res.status(403).json({ error: 'Choose one of your assigned sections.' });
      }
    }
    if (refresh === '1') registrationSnapshots.delete(key);
    let snapshot = registrationSnapshots.get(key);
    if (!snapshot || snapshot.expires <= Date.now()) {
      snapshot = {
        expires: Date.now() + 30_000,
        rows: (async () => {
          const data = await adminDb.collection('users').where('role', '==', 'student')
            .where('department', '==', department).where('sectionId', '==', sectionId)
            .select('firstName', 'lastName', 'idNumber', 'username', 'createdAt', 'status', 'accountApproved')
            .limit(20001).get();
          if (data.size > 20000) throw new Error('Account scope exceeds the supported limit.');
          return data.docs.map(doc => {
            const fields = doc.data();
            return { ...fields, id: doc.id, department, queue: fields.status === 'rejected_registration' || fields.status === 'inactive'
              ? 'rejected' : fields.accountApproved === true ? 'approved' : 'pending' };
          }).sort((a, b) => registrationOrder.compare(registrationName(a), registrationName(b))
            || registrationOrder.compare(a.idNumber || '', b.idNumber || '') || a.id.localeCompare(b.id));
        })(),
      };
      if (registrationSnapshots.size >= 8) registrationSnapshots.delete(registrationSnapshots.keys().next().value);
      registrationSnapshots.set(key, snapshot);
    }
    const rows = await snapshot.rows;
    if (view === 'counts') {
      const counts = { pending: 0, approved: 0, rejected: 0 };
      for (const row of rows) counts[row.queue]++;
      return res.json({ counts });
    }
    const term = search.trim().toLowerCase();
    const matches = rows.filter(row => row.queue === tab
      && (!term || registrationName(row).toLowerCase().includes(term) || String(row.idNumber || '').includes(term)));
    const scope = JSON.stringify([key, tab, term]);
    let offset = 0;
    if (cursor) {
      try {
        const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8'));
        if (parsed.scope !== scope || !Number.isSafeInteger(parsed.offset) || parsed.offset < 0 || parsed.offset > 20000 || parsed.offset % 25) throw new Error();
        offset = parsed.offset;
      } catch {
        return res.status(400).json({ error: 'Invalid account page cursor.' });
      }
    }
    const nextOffset = offset + 25;
    return res.json({ rows: matches.slice(offset, nextOffset), total: matches.length,
      nextCursor: nextOffset < matches.length ? Buffer.from(JSON.stringify({ scope, offset: nextOffset })).toString('base64url') : null });
  } catch {
    registrationSnapshots.delete(key);
    return res.status(503).json({ error: 'Student accounts could not load. Try again.' });
  }
});

// Student self-registration is removed: accounts come only from coordinator class lists, so there is nothing to approve.
app.post('/coordinator/registrations/:studentId/decision', requireStaff, (req, res) => res.status(410).json({ error: 'Student self-registration was removed. Accounts are created from the class list.' }));

app.post('/coordinator/students/:studentId/requirements/:requirementId/decision', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!allowRate(req, res, { limit: 60, windowMs: 60 * 60_000, key: request => `requirement-review:${request.staff.uid}` })) return;
  const { status, reason = '' } = req.body || {};
  const note = typeof reason === 'string' ? reason.trim().slice(0, 2000) : '';
  if (!['approved', 'rejected'].includes(status)) return res.status(400).json({ error: 'Invalid requirement decision.' });
  if (status === 'rejected' && !note) return res.status(400).json({ error: 'A reason is required to reject a document.' });
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(req.params.requirementId)) return res.status(400).json({ error: 'Invalid requirement.' });
  const studentRef = adminDb.collection('users').doc(req.params.studentId);
  const now = new Date().toISOString();
  try {
    let sectionId = '';
    await adminDb.runTransaction(async transaction => {
      const studentSnap = await transaction.get(studentRef);
      if (!studentSnap.exists || studentSnap.data().role !== 'student') throw Object.assign(new Error('Student not found.'), { status: 404 });
      const student = studentSnap.data();
      if (!(await coordinatorOwnsStudent(req.staff.uid, student))) throw Object.assign(new Error('You can only review students in your assigned sections.'), { status: 403 });
      sectionId = student.sectionId;
      const configuredRef = adminDb.collection('sections').doc(sectionId).collection('requirements');
      assertRecordsOpen(student);
      const hasCurrentPlacement = typeof student.placementProposalId === 'string'
        && /^[A-Za-z0-9_-]{1,120}$/.test(student.placementProposalId);
      const endorsementRef = req.params.requirementId === 'endorsement_letter' && hasCurrentPlacement
        ? adminDb.collection('endorsements').doc(student.placementProposalId) : null;
      const [configured, target, endorsementSnap] = await Promise.all([
        transaction.get(configuredRef), transaction.get(configuredRef.doc(req.params.requirementId)),
        endorsementRef ? transaction.get(endorsementRef) : Promise.resolve(null),
      ]);
      const fallbackIds = ['application_form', 'updated_resume', 'medical_certificate', 'endorsement_letter', 'signed_moa'];
      const validId = configured.empty ? fallbackIds.includes(req.params.requirementId) : target.exists;
      if (!validId) throw Object.assign(new Error('Requirement not found for this section.'), { status: 404 });
      const requirements = { ...(student.requirements || {}) };
      const current = requirements[req.params.requirementId] || {};
      if (!['submitted', 'rejected'].includes(current.status)) throw Object.assign(new Error('This document is not awaiting review.'), { status: 409 });
      const currentEndorsement = endorsementSnap?.exists ? endorsementSnap.data() : null;
      const matchesCurrentEndorsement = currentEndorsement
        && student.placementStatus === 'approved'
        && currentEndorsement.status === 'awaiting_document'
        && currentEndorsement.studentId === studentRef.id
        && currentEndorsement.proposalId === student.placementProposalId
        && currentEndorsement.sectionId === student.sectionId
        && currentEndorsement.department === student.department
        && currentEndorsement.companyId === student.companyId;
      if (status === 'approved' && req.params.requirementId === 'endorsement_letter') {
        const hasPrivateAuthenticatedCopy = current.cloudinaryDeliveryType === 'authenticated'
          && typeof current.cloudinaryAssetId === 'string'
          && /^[A-Za-z0-9_-]{16,80}$/.test(current.cloudinaryAssetId)
          && Number.isSafeInteger(current.uploadedBytes) && current.uploadedBytes > 0
          && current.uploadedBytes <= MAX_UPLOAD_BYTES;
        if (!matchesCurrentEndorsement || current.placementProposalId !== student.placementProposalId
          || !current.fileName || (!current.fileUrl && !hasPrivateAuthenticatedCopy)) {
          throw Object.assign(new Error('This signed copy is not linked to the student’s current approved placement. Ask the student to upload the signed letter again before approving it.'), { status: 409 });
        }
      }
      requirements[req.params.requirementId] = {
        ...current, status, reviewedBy: req.staff.uid, reviewedAt: now,
        rejectionReason: status === 'rejected' ? note : '',
      };
      const requiredItems = configured.empty
        ? fallbackIds
        : configured.docs.filter(item => item.data().required !== false && (!item.data().category || /pre|deploy/i.test(item.data().category))).map(item => item.id);
      const allPreDeploymentApproved = requiredItems.length > 0
        && requiredItems.every(id => requirements[id]?.status === 'approved');
      transaction.update(studentRef, {
        [`requirements.${req.params.requirementId}`]: requirements[req.params.requirementId],
        ...(allPreDeploymentApproved ? { requirementsStatus: 'approved' } : {}),
      });
      transaction.set(adminDb.collection('notifications').doc(), indexedNotice({
        recipientId: req.params.studentId, senderId: req.staff.uid, senderRole: 'coordinator',
        title: status === 'approved' ? 'Requirement approved' : 'Requirement needs attention',
        message: status === 'approved' ? 'Your submitted requirement was approved.' : `Your document needs attention: ${note}`,
        type: 'requirement', read: false, createdAt: now,
      }));
      if (status === 'approved' && req.params.requirementId === 'endorsement_letter' && matchesCurrentEndorsement) {
        transaction.update(endorsementRef, {
          status: 'signed_copy_verified',
          signedCopyRequirementId: 'endorsement_letter',
          signedCopySubmittedAt: current.submittedAt || null,
          signedCopyVerifiedAt: now,
          signedCopyVerifiedBy: req.staff.uid,
        });
      }
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: req.staff.role, action: 'requirement.updated',
        targetType: 'requirements', targetId: req.params.requirementId,
        details: {
          studentId: req.params.studentId, sectionId, status,
          ...(status === 'approved' && req.params.requirementId === 'endorsement_letter' && matchesCurrentEndorsement
            ? { endorsementStatus: 'signed_copy_verified', proposalId: student.placementProposalId } : {}),
        },
      });
    });
    return res.json({ success: true, status });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not process this document review.' });
  }
});

// Companies belong to one department; admins see every department.
function staffDepartment(staff) { return typeof staff?.data?.department === 'string' ? staff.data.department : ''; }
function companyInDepartment(company, department) { return !!department && company?.department === department; }
function companyVisibleToStaff(staff, company) { return staff?.role === 'admin' || companyInDepartment(company, staffDepartment(staff)); }

async function requireStaff(req, res, next) {
  return requireUser(req, res, () => {
    if (!['admin', 'coordinator'].includes(req.user.role)) return res.status(403).json({ error: 'Staff access required' });
    req.staff = req.user;
    return next();
  });
}

async function coordinatorOwnsStudent(coordinatorId, student) {
  if (!student || student.role !== 'student' || !student.sectionId) return false;
  const [section, coordinator] = await Promise.all([
    adminDb.collection('sections').doc(student.sectionId).get(),
    adminDb.collection('users').doc(coordinatorId).get(),
  ]);
  return section.exists && coordinator.exists
    && coordinator.data().role === 'coordinator'
    && section.data().coordinatorId === coordinatorId
    && section.data().department === coordinator.data().department
    && student.department === coordinator.data().department;
}

// Messaging needs a display name, not access to the coordinator's private profile.
app.post('/student/assigned-coordinator', requireUser, async (req, res) => {
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required.' });
  try {
    const student = (await adminDb.collection('users').doc(req.user.uid).get()).data();
    if (!student?.sectionId) return res.json({ coordinator: null });
    const section = (await adminDb.collection('sections').doc(student.sectionId).get()).data();
    if (!section?.coordinatorId || section.department !== student.department) return res.json({ coordinator: null });
    const coordinator = (await adminDb.collection('users').doc(section.coordinatorId).get()).data();
    if (coordinator?.role !== 'coordinator' || coordinator.department !== student.department) return res.json({ coordinator: null });
    return res.json({ coordinator: {
      id: section.coordinatorId,
      name: [coordinator.firstName, coordinator.lastName].filter(Boolean).join(' ') || coordinator.name || 'OJT Coordinator',
    } });
  } catch (error) {
    console.error('Assigned coordinator lookup failed:', error);
    return res.status(500).json({ error: 'Could not load your assigned coordinator.' });
  }
});

app.post('/messages', requireUser, async (req, res) => {
  if (!['student', 'coordinator'].includes(req.user.role)) return res.status(403).json({ error: 'Only students and coordinators can send messages.' });
  if (!allowRate(req, res, { limit: 60, windowMs: 60 * 60_000, key: request => `message:${request.user.uid}` })) return;
  const { recipientId, body } = req.body || {};
  const messageBody = typeof body === 'string' ? body.trim() : '';
  if (typeof recipientId !== 'string' || !recipientId || recipientId === req.user.uid
    || !messageBody || messageBody.length > 4000) {
    return res.status(400).json({ error: 'Choose a recipient and enter a message of 1–4,000 characters.' });
  }
  const senderRef = adminDb.collection('users').doc(req.user.uid);
  const recipientRef = adminDb.collection('users').doc(recipientId);
  const messageRef = adminDb.collection('messages').doc();
  const notificationRef = adminDb.collection('notifications').doc();
  const now = new Date().toISOString();
  try {
    let responseData;
    await adminDb.runTransaction(async transaction => {
      const [senderSnap, recipientSnap] = await Promise.all([transaction.get(senderRef), transaction.get(recipientRef)]);
      if (!senderSnap.exists || !recipientSnap.exists) throw Object.assign(new Error('Conversation participant was not found.'), { status: 404 });
      const sender = senderSnap.data();
      const recipient = recipientSnap.data();
      let studentId;
      let coordinatorId;
      let sectionId;
      if (sender.role === 'student' && recipient.role === 'student') {
        // Classmates: same section, both approved, not blocked, messaging on.
        await require('./studentPeers').assertClassmates(transaction, adminDb, senderRef, sender, recipientRef, recipient);
        const muted = await transaction.get(recipientRef.collection('mutes').doc([senderRef.id, recipientRef.id].sort().join('__')));
        const participantIds = [senderRef.id, recipientRef.id].sort();
        const senderName = [sender.firstName, sender.lastName].filter(Boolean).join(' ').trim() || 'Student';
        const recipientName = [recipient.firstName, recipient.lastName].filter(Boolean).join(' ').trim() || 'Student';
        const message = {
          conversationId: participantIds.join('__'), participantIds, kind: 'student', sectionId: sender.sectionId,
          senderId: senderRef.id, senderRole: 'student', senderName,
          recipientId: recipientRef.id, recipientRole: 'student', recipientName,
          body: messageBody, message: messageBody, read: false, createdAt: now, type: 'direct_message',
        };
        transaction.create(messageRef, message);
        if (!muted.exists) transaction.create(notificationRef, indexedNotice({
          recipientId: recipientRef.id, senderId: senderRef.id, senderRole: 'student', senderName,
          title: `New message from ${senderName}`, message: messageBody, type: 'classmate_message', read: false, createdAt: now,
        }));
        responseData = { messageId: messageRef.id, conversationId: message.conversationId, createdAt: now };
        return;
      }
      if (sender.role === 'student' && recipient.role === 'coordinator') {
        studentId = senderRef.id;
        coordinatorId = recipientRef.id;
        sectionId = sender.sectionId;
      } else if (sender.role === 'coordinator' && recipient.role === 'student') {
        studentId = recipientRef.id;
        coordinatorId = senderRef.id;
        sectionId = recipient.sectionId;
      } else {
        throw Object.assign(new Error('Messages are only available between a student and their assigned coordinator.'), { status: 403 });
      }
      if (!sectionId || recipient.sectionId && recipient.role === 'student' && recipient.sectionId !== sectionId) {
        throw Object.assign(new Error('Conversation participant assignment is invalid.'), { status: 403 });
      }
      const sectionSnap = await transaction.get(adminDb.collection('sections').doc(sectionId));
      const student = sender.role === 'student' ? sender : recipient;
      const coordinator = sender.role === 'coordinator' ? sender : recipient;
      if (!sectionSnap.exists || sectionSnap.data().coordinatorId !== coordinatorId
        || sectionSnap.data().department !== student.department
        || sectionSnap.data().department !== coordinator.department) {
        throw Object.assign(new Error('You can only message students and coordinators assigned to the same section.'), { status: 403 });
      }
      const participantIds = [studentId, coordinatorId].sort();
      const senderName = [sender.firstName, sender.lastName].filter(Boolean).join(' ').trim() || (sender.role === 'student' ? 'Student' : 'OJT Coordinator');
      const recipientName = [recipient.firstName, recipient.lastName].filter(Boolean).join(' ').trim() || (recipient.role === 'student' ? 'Student' : 'OJT Coordinator');
      const message = {
        conversationId: participantIds.join('__'), participantIds, studentId, coordinatorId,
        senderId: senderRef.id, senderRole: sender.role, senderName,
        recipientId: recipientRef.id, recipientRole: recipient.role, recipientName,
        body: messageBody, message: messageBody, read: false, createdAt: now, type: 'direct_message',
      };
      transaction.create(messageRef, message);
      transaction.create(notificationRef, indexedNotice({
        recipientId: recipientRef.id, senderId: senderRef.id, senderRole: sender.role,
        senderName, title: `New ${sender.role === 'student' ? 'student' : 'coordinator'} message`,
        message: messageBody, type: 'message', read: false, createdAt: now,
      }));
      responseData = { messageId: messageRef.id, conversationId: message.conversationId, createdAt: now };
    });
    return res.status(201).json({ success: true, ...responseData });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not send the message.' });
  }
});

// "All sections": one request posts the announcement to every section the coordinator handles.
// Each section gets its own announcement record (so per-section lists and email tracking keep working),
// linked by a shared batchId; every student gets exactly one notification.
async function announceToAllSections(req, res, cleanTitle, cleanMessage, sectionIds) {
  // The portal sends the sections it shows (the selected term); each one is checked below.
  const ids = Array.isArray(sectionIds) ? [...new Set(sectionIds.filter(id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id)))] : [];
  if (!ids.length || ids.length > 30) return res.status(400).json({ error: 'Choose between 1 and 30 sections.' });
  const coordinatorRef = adminDb.collection('users').doc(req.staff.uid);
  const now = new Date().toISOString();
  const batchId = adminDb.collection('announcements').doc().id;
  try {
    let recipientCount = 0, sectionCount = 0;
    await adminDb.runTransaction(async transaction => {
      const [coordinatorSnap, ...sections] = await Promise.all([transaction.get(coordinatorRef), ...ids.map(id => transaction.get(adminDb.collection('sections').doc(id)))]);
      if (!coordinatorSnap.exists || coordinatorSnap.data().role !== 'coordinator') throw Object.assign(new Error('Coordinator access required.'), { status: 403 });
      const department = coordinatorSnap.data().department;
      if (sections.some(section => !section.exists || section.data().coordinatorId !== req.staff.uid || section.data().department !== department)) {
        throw Object.assign(new Error('You can only announce to your assigned sections.'), { status: 403 });
      }
      const studentSnaps = await Promise.all(sections.map(section => transaction.get(adminDb.collection('users').where('sectionId', '==', section.id))));
      const bySection = sections.map((section, i) => ({ section, students: studentSnaps[i].docs.filter(item => item.data().role === 'student' && item.data().department === department) }));
      const total = bySection.reduce((sum, row) => sum + row.students.length, 0);
      if (total + sections.length + 1 > 480) throw Object.assign(new Error('Too many students for one announcement. Post to each section instead.'), { status: 413 });
      for (const { section, students } of bySection) {
        const announcementRef = adminDb.collection('announcements').doc();
        transaction.create(announcementRef, { coordinatorId: req.staff.uid, sectionId: section.id, batchId, allSections: true, title: cleanTitle, message: cleanMessage,
          createdAt: now, emailRecipients: Object.fromEntries(students.map(student => [student.id, require('./announcementEmail').initialRecipient(student.data())])) });
        for (const student of students) {
          transaction.create(adminDb.collection('notifications').doc(), indexedNotice({
            recipientId: student.id, senderId: req.staff.uid, senderRole: 'coordinator',
            title: cleanTitle, message: cleanMessage, type: 'announcement', announcementId: announcementRef.id, read: false, createdAt: now,
          }));
        }
      }
      recipientCount = total; sectionCount = sections.length;
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: 'coordinator', action: 'announcement.sent',
        targetType: 'sections', targetId: 'all', details: { recipients: total, sections: sections.length, batchId },
      });
    });
    return res.json({ success: true, count: recipientCount, sections: sectionCount, batchId });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not send the announcement.' });
  }
}

app.post('/coordinator/announcements', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!allowRate(req, res, { limit: 20, windowMs: 60 * 60_000, key: request => `announcement:${request.staff.uid}` })) return;
  const { sectionId, title, message } = req.body || {};
  const cleanTitle = typeof title === 'string' ? title.trim() : '';
  const cleanMessage = typeof message === 'string' ? message.trim() : '';
  if (typeof sectionId !== 'string' || !sectionId || cleanTitle.length < 1 || cleanTitle.length > 120
    || cleanMessage.length < 1 || cleanMessage.length > 4000) {
    return res.status(400).json({ error: 'Choose a section and enter a title (up to 120 characters) and message (up to 4,000 characters).' });
  }
  if (sectionId === 'all') return announceToAllSections(req, res, cleanTitle, cleanMessage, req.body?.sectionIds);
  const sectionRef = adminDb.collection('sections').doc(sectionId);
  const coordinatorRef = adminDb.collection('users').doc(req.staff.uid);
  const studentsQuery = adminDb.collection('users').where('sectionId', '==', sectionId);
  const now = new Date().toISOString();
  try {
    let recipientCount = 0;
    const announcementRef = adminDb.collection('announcements').doc();
    await adminDb.runTransaction(async transaction => {
      const [sectionSnap, coordinatorSnap, studentQuerySnap] = await Promise.all([
        transaction.get(sectionRef), transaction.get(coordinatorRef), transaction.get(studentsQuery),
      ]);
      if (!sectionSnap.exists || !coordinatorSnap.exists || coordinatorSnap.data().role !== 'coordinator'
        || sectionSnap.data().coordinatorId !== req.staff.uid
        || sectionSnap.data().department !== coordinatorSnap.data().department) {
        throw Object.assign(new Error('You can only announce to your assigned sections.'), { status: 403 });
      }
      const students = studentQuerySnap.docs.filter(item => item.data().role === 'student'
        && item.data().department === coordinatorSnap.data().department);
      if (students.length > 450) throw Object.assign(new Error('This section exceeds the safe one-request announcement limit.'), { status: 413 });
      recipientCount = students.length;
      transaction.create(announcementRef, { coordinatorId: req.staff.uid, sectionId, title: cleanTitle, message: cleanMessage,
        createdAt: now, emailRecipients: Object.fromEntries(students.map(student => [student.id, require('./announcementEmail').initialRecipient(student.data())])) });
      for (const student of students) {
        transaction.create(adminDb.collection('notifications').doc(), indexedNotice({
          recipientId: student.id, senderId: req.staff.uid, senderRole: 'coordinator',
          title: cleanTitle, message: cleanMessage, type: 'announcement', announcementId: announcementRef.id, read: false, createdAt: now,
        }));
      }
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: 'coordinator', action: 'announcement.sent',
        targetType: 'sections', targetId: sectionId, details: { recipients: recipientCount },
      });
    });
    return res.json({ success: true, count: recipientCount, announcementId: announcementRef.id });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not send the announcement.' });
  }
});

function manilaDateKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function canTrackAttendance(user) {
  return user?.role === 'student' && user.accountApproved === true
    && user.clearanceStatus !== 'cleared'
    && user.preDeploymentStatus === 'approved';
}

const PLACEMENT_REQUIRED = 'An approved company placement is required before recording attendance or submitting logbooks.';
function canCompleteAttendance(user) {
  return user?.role === 'student' && user.accountApproved === true && user.clearanceStatus !== 'cleared';
}
async function assertActivePlacement(transaction, student) {
  if (!canTrackAttendance(student) || student.placementStatus !== 'approved'
    || typeof student.companyId !== 'string' || !student.companyId.trim() || student.companyId.includes('/')) {
    throw Object.assign(new Error(PLACEMENT_REQUIRED), { status: 403 });
  }
  const company = await transaction.get(adminDb.collection('companies').doc(student.companyId));
  if (!company.exists || company.data().active === false || company.data().status === 'inactive') {
    throw Object.assign(new Error(PLACEMENT_REQUIRED), { status: 403 });
  }
}

function assertRecordsOpen(student) {
  if (student?.clearanceStatus === 'cleared') throw Object.assign(new Error('Cleared OJT records are locked.'), { status: 409 });
}

async function requireAdmin(req, res, next) {
  await requireStaff(req, res, () => {
    if (req.staff.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    next();
  });
}

const AUDIT_ACTIONS = new Set([
  'ojt_report.viewed', 'workplace_support.submitted', 'workplace_support.acknowledge', 'workplace_support.contact',
  'workplace_support.record_action', 'workplace_support.resolve', 'workplace_support.transferred',
  'account.activation_changed', 'coordinator.created', 'coordinator.deleted', 'coordinator.activation_changed',
  'student.provisioned', 'student.password_changed', 'student.password_reset',
  'company.created', 'company.updated', 'evaluation.deleted', 'evaluation.email_accepted', 'evaluation.email_authorization_failed', 'coordinator.password_changed', 'admin.password_changed', 'admin.signed_out_everywhere', 'section.reassigned', 'section.deleted', 'company.department_set', 'evaluation.email_unknown',
  'registration.approved', 'registration.rejected',
  'section.created', 'section.updated', 'section.deleted',
  'requirement.updated', 'requirement.submitted', 'requirement.removed', 'requirement.downloaded',
  'attendance.time_in', 'attendance.time_out', 'attendance.excused_dates_updated', 'attendance.risk_evaluated', 'attendance.risk_notice_read', 'student.assigned', 'clearance.updated',
  'logbook.reviewed', 'journal.frequency_updated', 'journal.submitted', 'journal.resubmitted', 'placement.reviewed', 'placement.submitted', 'placement.resubmitted',
  'endorsement.draft_prepared', 'endorsement.delivery_started',
  'endorsement.email_accepted', 'endorsement.email_failed',
  'final_review.submitted', 'final_review.resubmitted', 'roster.updated', 'announcement.sent',
  'academic_term.created', 'academic_term.updated', 'academic_term.activated',
  'settings.updated', 'dtr.review_saved',
]);

async function recordAudit({ actorId, actorRole, action, targetType, targetId, details = {} }) {
  if (!AUDIT_ACTIONS.has(action)) throw new Error(`Unsupported audit action: ${action}`);
  await adminDb.collection('auditLogs').add(auditEntry({ actorId, actorRole, action, targetType, targetId, details }));
}

function auditEntry({ actorId, actorRole, action, targetType, targetId, details = {} }) {
  if (!AUDIT_ACTIONS.has(action)) throw new Error(`Unsupported audit action: ${action}`);
  return {
    actorId, actorRole, action, targetType, targetId: targetId || null,
    details: typeof details === 'object' && details !== null ? details : {},
    createdAt: new Date().toISOString(),
  };
}

function writeAuditInTransaction(transaction, event) {
  transaction.set(adminDb.collection('auditLogs').doc(), auditEntry(event));
}

require('./coordinatorAccounts').installCoordinatorAccounts({ app, db: adminDb, auth: adminAuth, requireAdmin, audit: writeAuditInTransaction });
require('./adminStructure').installAdminStructure({ app, db: adminDb, requireAdmin, audit: writeAuditInTransaction });

app.patch('/admin/students/:studentId/account-status', requireAdmin, async (req, res) => {
  const { accountApproved } = req.body || {};
  if (typeof accountApproved !== 'boolean') return res.status(400).json({ error: 'Account status must be true or false.' });
  const studentRef = adminDb.collection('users').doc(req.params.studentId);
  try {
    await adminDb.runTransaction(async transaction => {
      const snapshot = await transaction.get(studentRef);
      if (!snapshot.exists || snapshot.data().role !== 'student') throw Object.assign(new Error('Student not found.'), { status: 404 });
      const student = snapshot.data();
      if (student.accountApproved === accountApproved) throw Object.assign(new Error('Account already has that status.'), { status: 409 });
      transaction.update(studentRef, { accountApproved, accountStatusUpdatedAt: new Date().toISOString(), accountStatusUpdatedBy: req.staff.uid });
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: req.staff.role, action: 'account.activation_changed',
        targetType: 'users', targetId: req.params.studentId, details: { accountApproved },
      });
    });
    return res.json({ success: true, accountApproved });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not update student account status.' });
  }
});

app.post('/coordinator/students/:studentId/clearance', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!allowRate(req, res, { limit: 30, windowMs: 60 * 60_000, key: request => `clearance:${request.staff.uid}` })) return;
  const studentRef = adminDb.collection('users').doc(req.params.studentId);
  try {
    await adminDb.runTransaction(async transaction => {
      const studentSnap = await transaction.get(studentRef);
      if (!studentSnap.exists || studentSnap.data().role !== 'student') throw Object.assign(new Error('Student not found.'), { status: 404 });
      const student = studentSnap.data();
      const sectionRef = adminDb.collection('sections').doc(student.sectionId || '__unassigned__');
      const sectionSnap = await transaction.get(sectionRef);
      if (!sectionSnap.exists || sectionSnap.data().coordinatorId !== req.staff.uid
        || sectionSnap.data().department !== req.staff.data.department
        || student.department !== req.staff.data.department) throw Object.assign(new Error('You can only clear students in your assigned sections.'), { status: 403 });
      const requiredHours = Number(student.hoursRequired || sectionSnap.data().hoursRequired || 486);
      if (student.accountApproved !== true || student.requirementsStatus !== 'approved'
        || student.preDeploymentStatus !== 'approved' || student.placementStatus !== 'approved'
        || Number(student.hoursRendered || 0) < requiredHours) throw Object.assign(new Error('Student has not met the clearance requirements.'), { status: 409 });
      const evaluations = await transaction.get(adminDb.collection('evaluations').where('studentId', '==', req.params.studentId));
      if (!evaluations.docs.some(item => item.data().used === true && item.data().submittedAt)) {
        throw Object.assign(new Error('A submitted supervisor evaluation is required before clearance.'), { status: 409 });
      }
      if (student.clearanceStatus === 'cleared') throw Object.assign(new Error('Clearance is already approved.'), { status: 409 });
      const completionIssue = await require('./ojtCompletion').completionBlocker(adminDb, req.params.studentId);
      if (completionIssue) throw Object.assign(new Error(completionIssue), { status: 409 });
      const now = new Date().toISOString();
      transaction.update(studentRef, { clearanceStatus: 'cleared', clearedBy: req.staff.uid, clearedAt: now });
      transaction.set(adminDb.collection('notifications').doc(), indexedNotice({
        recipientId: req.params.studentId, senderId: req.staff.uid, senderRole: 'coordinator',
        title: 'Clearance approved', message: 'Your OJT clearance has been approved by your coordinator.',
        type: 'clearance', read: false, createdAt: now,
      }));
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: req.staff.role, action: 'clearance.updated',
        targetType: 'users', targetId: req.params.studentId, details: { clearanceStatus: 'cleared' },
      });
    });
    require('./ojtReport').saveSnapshot(adminDb, req.params.studentId).catch(error => console.error('OJT report snapshot failed:', error));
    return res.json({ success: true, clearanceStatus: 'cleared' });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not approve clearance.' });
  }
});

const DEFAULT_SECTION_REQUIREMENTS = [
  { id: 'cor', label: 'Certificate of Registration (COR)', category: 'Pre-OJT' },
  { id: 'endorsement', label: 'Recommendation / Endorsement Letter', category: 'Pre-OJT' },
  { id: 'parental_consent', label: 'Notarized Parental Consent & Waiver', category: 'Pre-OJT' },
  { id: 'medical_cert', label: 'Medical Certificate', category: 'Pre-OJT' },
  { id: 'good_moral', label: 'Certificate of Good Moral Character', category: 'Pre-OJT' },
  { id: 'moa', label: 'MOA & Internship Plan', category: 'Pre-OJT' },
  { id: 'dtr', label: 'Daily Time Record (DTR)', category: 'Ongoing' },
  { id: 'logbook', label: 'OJT Journal / Logbook', category: 'Ongoing' },
  { id: 'coc', label: 'Certificate of Completion (COC)', category: 'Post-OJT' },
  { id: 'eval_sheet', label: 'Performance Evaluation Sheet', category: 'Post-OJT' },
  { id: 'narrative', label: 'OJT Narrative Report', category: 'Post-OJT' },
];

async function coordinatorSection(req, sectionId) {
  if (req.staff.role !== 'coordinator') throw Object.assign(new Error('Coordinator access required.'), { status: 403 });
  const snapshot = await adminDb.collection('sections').doc(sectionId).get();
  if (!snapshot.exists || snapshot.data().coordinatorId !== req.staff.uid
    || snapshot.data().department !== req.staff.data.department) throw Object.assign(new Error('Section not found or not assigned to you.'), { status: 403 });
  return snapshot;
}

function validGroupChatLink(value) {
  if (typeof value !== 'string' || value.length > 500) return false;
  if (!value.trim()) return true;
  try {
    const url = new URL(value.trim());
    return /^https:\/\//i.test(value.trim()) && url.protocol === 'https:' && Boolean(url.hostname) && !url.username && !url.password;
  } catch {
    return false;
  }
}

app.patch('/coordinator/sections/:sectionId/group-chat', requireStaff, async (req, res) => {
  if (!validGroupChatLink(req.body?.messengerLink)) {
    return res.status(400).json({ error: 'Enter a full HTTPS group chat link or leave it blank.' });
  }
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  const messengerLink = req.body.messengerLink.trim();
  const sectionRef = adminDb.collection('sections').doc(req.params.sectionId);
  try {
    await adminDb.runTransaction(async transaction => {
      const section = await transaction.get(sectionRef);
      if (!section.exists || section.data().coordinatorId !== req.staff.uid
        || section.data().department !== req.staff.data.department) {
        throw Object.assign(new Error('Section not found or not assigned to you.'), { status: 403 });
      }
      transaction.update(sectionRef, { messengerLink });
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: req.staff.role, action: 'section.updated',
        targetType: 'sections', targetId: sectionRef.id, details: { groupChatLinked: Boolean(messengerLink) },
      });
    });
    return res.json({ messengerLink });
  } catch (error) {
    if (!error.status) console.error(error);
    return res.status(error.status || 500).json({ error: error.status ? error.message : 'Could not save the group chat link.' });
  }
});

app.post('/coordinator/sections', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  const { name, department, hoursRequired, messengerLink = '' } = req.body || {};
  if (!validGroupChatLink(messengerLink)) return res.status(400).json({ error: 'Enter a full HTTPS group chat link or leave it blank.' });
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 120
    || !Number.isFinite(Number(hoursRequired)) || Number(hoursRequired) <= 0 || Number(hoursRequired) > 10000
    || department !== req.staff.data.department) return res.status(400).json({ error: 'Enter valid section details for your assigned department.' });
  try {
    const sectionRef = adminDb.collection('sections').doc();
    const wantedTerm = typeof req.body?.termId === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(req.body.termId) ? await adminDb.collection('academicTerms').doc(req.body.termId).get() : null;
    const activeTerm = wantedTerm?.exists && wantedTerm.data().department === req.staff.data.department
      ? { empty: false, docs: [wantedTerm] }
      : await adminDb.collection('academicTerms').where('department', '==', req.staff.data.department).where('isCurrent', '==', true).limit(1).get();
    const section = {
      name: name.trim(), department: req.staff.data.department, hoursRequired: Number(hoursRequired),
      messengerLink: messengerLink.trim(), coordinatorId: req.staff.uid, studentIds: [], createdAt: new Date().toISOString(),
      ...(activeTerm.empty ? {} : { termId: activeTerm.docs[0].id, termName: activeTerm.docs[0].data().name }),
    };
    const auditRef = adminDb.collection('auditLogs').doc();
    await adminDb.runTransaction(async transaction => {
      transaction.set(sectionRef, section);
      transaction.set(auditRef, auditEntry({ actorId: req.staff.uid, actorRole: req.staff.role, action: 'section.created', targetType: 'sections', targetId: sectionRef.id, details: { name: section.name, department: section.department } }));
    });
    return res.json({ success: true, section: { id: sectionRef.id, ...section } });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Could not create section.' });
  }
});

app.post('/coordinator/sections/:sectionId/requirements/defaults', requireStaff, async (req, res) => {
  try {
    await coordinatorSection(req, req.params.sectionId);
    const requirementsRef = adminDb.collection('sections').doc(req.params.sectionId).collection('requirements');
    const existing = await requirementsRef.get();
    if (!existing.empty) return res.status(409).json({ error: 'Requirements are already configured.' });
    const now = new Date().toISOString();
    const auditRef = adminDb.collection('auditLogs').doc();
    await adminDb.runTransaction(async transaction => {
      const latest = await transaction.get(requirementsRef);
      if (!latest.empty) throw Object.assign(new Error('Requirements are already configured.'), { status: 409 });
      DEFAULT_SECTION_REQUIREMENTS.forEach(item => transaction.set(requirementsRef.doc(item.id), { ...item, deadline: '', createdAt: now }));
      transaction.set(auditRef, auditEntry({ actorId: req.staff.uid, actorRole: req.staff.role, action: 'requirement.updated', targetType: 'sectionRequirements', targetId: req.params.sectionId, details: { action: 'defaults_seeded' } }));
    });
    return res.json({ success: true, requirements: DEFAULT_SECTION_REQUIREMENTS.map(item => ({ ...item, deadline: '', createdAt: now })) });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not initialize section requirements.' });
  }
});

app.post('/coordinator/sections/:sectionId/requirements', requireStaff, async (req, res) => {
  const { label, category, deadline = '', submissionLink = '' } = req.body || {};
  if (!validSubmissionLink(submissionLink)) return res.status(400).json({ error: 'Enter a full https:// submission link or leave it blank.' });
  if (typeof label !== 'string' || !label.trim() || label.trim().length > 160
    || !['Pre-OJT', 'Ongoing', 'Post-OJT'].includes(category)
    || typeof deadline !== 'string' || (deadline && !validTermDates(deadline, deadline))) return res.status(400).json({ error: 'Enter a valid requirement.' });
  try {
    await coordinatorSection(req, req.params.sectionId);
    const ref = adminDb.collection('sections').doc(req.params.sectionId).collection('requirements').doc(`req_${crypto.randomBytes(12).toString('hex')}`);
    const item = { id: ref.id, label: label.trim(), category, deadline, ...(submissionLink.trim() ? { submissionLink: submissionLink.trim() } : {}), createdAt: new Date().toISOString() };
    const auditRef = adminDb.collection('auditLogs').doc();
    await adminDb.runTransaction(async transaction => {
      transaction.set(ref, item);
      transaction.set(auditRef, auditEntry({ actorId: req.staff.uid, actorRole: req.staff.role, action: 'requirement.updated', targetType: 'sectionRequirements', targetId: ref.id, details: { sectionId: req.params.sectionId, action: 'created' } }));
    });
    return res.json({ success: true, requirement: item });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not add requirement.' });
  }
});

function validSubmissionLink(value) {
  if (value === '' || value == null) return true;
  if (typeof value !== 'string' || value.trim().length > 500) return false;
  try { const url = new URL(value.trim()); return url.protocol === 'https:' && !!url.hostname; } catch { return false; }
}

// Coordinator sets or clears an external submission link (e.g. a Google Drive folder) on a requirement.
app.patch('/coordinator/sections/:sectionId/requirements/:requirementId/link', requireStaff, async (req, res) => {
  const link = typeof req.body?.submissionLink === 'string' ? req.body.submissionLink.trim() : '';
  if (!validSubmissionLink(link)) return res.status(400).json({ error: 'Enter a full https:// link or leave it blank.' });
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(req.params.requirementId)) return res.status(400).json({ error: 'Invalid requirement.' });
  try {
    await coordinatorSection(req, req.params.sectionId);
    const ref = adminDb.collection('sections').doc(req.params.sectionId).collection('requirements').doc(req.params.requirementId);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: 'Requirement not found.' });
    await ref.update({ submissionLink: link || null });
    await recordAudit({ actorId: req.staff.uid, actorRole: req.staff.role, action: 'requirement.link_updated', targetType: 'sectionRequirements', targetId: req.params.requirementId, details: { sectionId: req.params.sectionId, hasLink: !!link } }).catch(() => {});
    return res.json({ success: true, submissionLink: link || null });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not save the link.' });
  }
});

app.patch('/coordinator/sections/:sectionId/requirements/:requirementId', requireStaff, async (req, res) => {
  const { deadline } = req.body || {};
  if (typeof deadline !== 'string' || (deadline && !validTermDates(deadline, deadline))) return res.status(400).json({ error: 'Enter a valid deadline.' });
  try {
    await coordinatorSection(req, req.params.sectionId);
    const ref = adminDb.collection('sections').doc(req.params.sectionId).collection('requirements').doc(req.params.requirementId);
    const auditRef = adminDb.collection('auditLogs').doc();
    await adminDb.runTransaction(async transaction => {
      const existing = await transaction.get(ref);
      if (!existing.exists) throw Object.assign(new Error('Requirement not found.'), { status: 404 });
      if ((existing.data().deadline || '') === deadline) return;
      await notifyStudentUpdate(transaction, adminDb, {
        department: req.staff.data.department, sectionId: req.params.sectionId, senderId: req.staff.uid,
        title: 'Requirement deadline updated',
        message: deadline
          ? `The deadline for ${existing.data().label || 'a requirement'} is now ${new Date(deadline + 'T00:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })}. Check your requirements.`
          : `Your coordinator removed the deadline for ${existing.data().label || 'a requirement'}. Check your requirements.`,
        type: 'requirement_deadline',
      });
      transaction.update(ref, { deadline });
      transaction.set(auditRef, auditEntry({ actorId: req.staff.uid, actorRole: req.staff.role, action: 'requirement.updated', targetType: 'sectionRequirements', targetId: req.params.requirementId, details: { sectionId: req.params.sectionId, action: 'deadline_changed' } }));
    });
    return res.json({ success: true });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not update requirement.' });
  }
});

// --- Requirement auto-check settings (see project-notes/REQUIREMENT-AUTO-CHECK-IMPLEMENTATION-2026-11-12.md)
const REFERENCE_MAX_BYTES = 700 * 1024; // stored in Firestore; keep the doc under the 1 MiB limit
app.get('/coordinator/sections/:sectionId/requirements/:requirementId/auto-check', requireStaff, async (req, res) => {
  try {
    await coordinatorSection(req, req.params.sectionId);
    const snap = await adminDb.collection('sections').doc(req.params.sectionId).collection('requirements').doc(req.params.requirementId).get();
    if (!snap.exists) return res.status(404).json({ error: 'Requirement not found.' });
    return res.json({ autoCheck: snap.data().autoCheck || { enabled: false, autoApprove: false, nameMustMatch: true, requiredPhrases: [], notes: '' } });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error); return res.status(500).json({ error: 'Could not load auto-check settings.' });
  }
});
app.put('/coordinator/sections/:sectionId/requirements/:requirementId/auto-check', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(req.params.requirementId)) return res.status(400).json({ error: 'Invalid requirement.' });
  const { enabled, autoApprove, nameMustMatch = true, requiredPhrases = [], notes = '', reference, removeReference } = req.body || {};
  if (typeof enabled !== 'boolean' || typeof autoApprove !== 'boolean' || typeof nameMustMatch !== 'boolean') return res.status(400).json({ error: 'Invalid settings.' });
  if (!Array.isArray(requiredPhrases) || requiredPhrases.length > 20 || requiredPhrases.some(p => typeof p !== 'string' || !p.trim() || p.length > 120)) return res.status(400).json({ error: 'Required phrases: up to 20, each up to 120 characters.' });
  if (typeof notes !== 'string' || notes.length > 1000) return res.status(400).json({ error: 'Notes must be under 1000 characters.' });
  let refBytes = null;
  if (reference) {
    if (typeof reference.data !== 'string' || typeof reference.fileName !== 'string') return res.status(400).json({ error: 'Invalid reference file.' });
    refBytes = Buffer.from(reference.data, 'base64');
    if (refBytes.length > REFERENCE_MAX_BYTES) return res.status(413).json({ error: 'Reference file must be 700 KB or smaller.' });
    try { require('./requirementCheckPolicy').sniff(refBytes); } catch { return res.status(400).json({ error: 'Reference must be a PDF, PNG or JPEG.' }); }
  }
  try {
    await coordinatorSection(req, req.params.sectionId);
    const ref = adminDb.collection('sections').doc(req.params.sectionId).collection('requirements').doc(req.params.requirementId);
    const fileRef = adminDb.collection('requirementReferences').doc(`${req.params.sectionId}_${req.params.requirementId}`);
    const auditRef = adminDb.collection('auditLogs').doc();
    let saved;
    await adminDb.runTransaction(async transaction => {
      const existing = await transaction.get(ref);
      if (!existing.exists) throw Object.assign(new Error('Requirement not found.'), { status: 404 });
      const prev = existing.data().autoCheck || {};
      const now = new Date().toISOString();
      saved = { enabled, autoApprove: false, nameMustMatch, requiredPhrases: requiredPhrases.map(p => p.trim()), notes: notes.trim(),
        referenceVersion: refBytes ? now : removeReference ? null : prev.referenceVersion || null,
        referenceName: refBytes ? reference.fileName.slice(0, 200) : removeReference ? null : prev.referenceName || null,
        updatedAt: now, updatedBy: req.staff.uid };
      if (refBytes) transaction.set(fileRef, { data: refBytes.toString('base64'), fileName: saved.referenceName, uploadedAt: now, uploadedBy: req.staff.uid });
      else if (removeReference) transaction.delete(fileRef);
      transaction.update(ref, { autoCheck: saved });
      transaction.set(auditRef, auditEntry({ actorId: req.staff.uid, actorRole: req.staff.role, action: 'requirement.updated', targetType: 'sectionRequirements', targetId: req.params.requirementId, details: { sectionId: req.params.sectionId, action: 'auto_check_settings', enabled: saved.enabled, autoApprove: saved.autoApprove, reference: !!saved.referenceVersion } }));
    });
    return res.json({ success: true, autoCheck: saved });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error); return res.status(500).json({ error: 'Could not save auto-check settings.' });
  }
});
app.post('/coordinator/students/:studentId/requirements/:requirementId/undo-auto-approval', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(req.params.requirementId)) return res.status(400).json({ error: 'Invalid requirement.' });
  const studentRef = adminDb.collection('users').doc(req.params.studentId);
  try {
    await adminDb.runTransaction(async transaction => {
      const snap = await transaction.get(studentRef), student = snap.data();
      if (!snap.exists || student.role !== 'student') throw Object.assign(new Error('Student not found.'), { status: 404 });
      if (!(await coordinatorOwnsStudent(req.staff.uid, student))) throw Object.assign(new Error('You can only review students in your assigned sections.'), { status: 403 });
      assertRecordsOpen(student);
      const current = student.requirements?.[req.params.requirementId];
      if (!current || current.status !== 'approved' || current.autoApproved !== true) throw Object.assign(new Error('Only automatic approvals can be undone here.'), { status: 409 });
      const key = `requirements.${req.params.requirementId}`;
      transaction.update(studentRef, { [`${key}.status`]: 'submitted', [`${key}.autoApproved`]: false, [`${key}.reviewedBy`]: null, [`${key}.reviewedAt`]: null, [`${key}.autoApprovalUndoneBy`]: req.staff.uid, [`${key}.autoApprovalUndoneAt`]: new Date().toISOString() });
      writeAuditInTransaction(transaction, { actorId: req.staff.uid, actorRole: req.staff.role, action: 'requirement.updated', targetType: 'requirements', targetId: req.params.requirementId, details: { studentId: req.params.studentId, sectionId: student.sectionId, action: 'auto_approval_undone' } });
    });
    return res.json({ success: true });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error); return res.status(500).json({ error: 'Could not undo the automatic approval.' });
  }
});

app.delete('/coordinator/sections/:sectionId/requirements/:requirementId', requireStaff, async (req, res) => {
  try {
    await coordinatorSection(req, req.params.sectionId);
    const ref = adminDb.collection('sections').doc(req.params.sectionId).collection('requirements').doc(req.params.requirementId);
    const auditRef = adminDb.collection('auditLogs').doc();
    await adminDb.runTransaction(async transaction => {
      const existing = await transaction.get(ref);
      if (!existing.exists) throw Object.assign(new Error('Requirement not found.'), { status: 404 });
      transaction.delete(ref);
      transaction.set(auditRef, auditEntry({ actorId: req.staff.uid, actorRole: req.staff.role, action: 'requirement.updated', targetType: 'sectionRequirements', targetId: req.params.requirementId, details: { sectionId: req.params.sectionId, action: 'deleted' } }));
    });
    return res.json({ success: true });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not delete requirement.' });
  }
});

app.get('/admin/settings', requireStaff, async (req, res) => {
  try {
    const snap = await adminDb.collection('systemSettings').doc('global').get();
    res.json({ settings: snap.exists ? snap.data() : {
      defaultHoursRequired: 486, dailyTargetHours: 8, expectedStartTime: '08:00',
      lateGraceMinutes: 15, expectedWorkdays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      notificationsEnabled: true,
    } });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Could not load system settings' }); }
});

app.put('/admin/settings', requireAdmin, async (req, res) => {
  const { defaultHoursRequired, dailyTargetHours, expectedStartTime, lateGraceMinutes, expectedWorkdays, notificationsEnabled } = req.body || {};
  const validTime = typeof expectedStartTime === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(expectedStartTime);
  const validDays = Array.isArray(expectedWorkdays) && expectedWorkdays.length > 0 && expectedWorkdays.every(day => ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].includes(day));
  if (!Number.isFinite(Number(defaultHoursRequired)) || Number(defaultHoursRequired) <= 0
    || !Number.isFinite(Number(dailyTargetHours)) || Number(dailyTargetHours) <= 0 || Number(dailyTargetHours) > 24
    || !Number.isFinite(Number(lateGraceMinutes)) || Number(lateGraceMinutes) < 0 || Number(lateGraceMinutes) > 240
    || !validTime || !validDays || typeof notificationsEnabled !== 'boolean') {
    return res.status(400).json({ error: 'Invalid system settings' });
  }
  const settings = {
    defaultHoursRequired: Number(defaultHoursRequired), dailyTargetHours: Number(dailyTargetHours),
    expectedStartTime, lateGraceMinutes: Number(lateGraceMinutes), expectedWorkdays,
    notificationsEnabled, updatedBy: req.staff.uid, updatedAt: new Date().toISOString(),
  };
  try {
    await adminDb.collection('systemSettings').doc('global').set(settings, { merge: true });
    await recordAudit({ actorId: req.staff.uid, actorRole: req.staff.role, action: 'settings.updated', targetType: 'systemSettings', targetId: 'global', details: { fields: Object.keys(settings).filter(key => !['updatedBy', 'updatedAt'].includes(key)) } });
    res.json({ success: true, settings });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Could not save system settings' }); }
});

function normalizedCompanyName(value) {
  return value.trim().toLocaleLowerCase('en').replace(/\s+/g, ' ');
}

function parseCompanyPayload(body = {}) {
  const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  const address = typeof body.address === 'string' ? body.address.trim() : '';
  const industry = typeof body.industry === 'string' ? body.industry.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
  const capacity = body.capacity;
  const active = body.active;
  if (!name || name.length > 160 || address.length > 300 || industry.length > 120
    || email.length > 254 || phone.length > 60
    || (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    || !Number.isSafeInteger(capacity) || capacity < 1 || typeof active !== 'boolean') {
    throw Object.assign(new Error('Enter a company name, valid contact details, a positive whole-number capacity, and an active status.'), { status: 400 });
  }
  let placementDefaults;
  if (body.placementDefaults !== undefined) {
    const limits = { supervisorName: 160, supervisorEmail: 254, internshipRole: 160, workArrangement: 80, startDate: 10, endDate: 10 };
    placementDefaults = Object.fromEntries(Object.keys(limits).map(key => [
      key, typeof body.placementDefaults?.[key] === 'string' ? body.placementDefaults[key].trim() : '',
    ]));
    const { supervisorEmail, workArrangement, startDate, endDate } = placementDefaults;
    if (Object.keys(limits).some(key => placementDefaults[key].length > limits[key])
      || (supervisorEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supervisorEmail))
      || (workArrangement && !['On-site', 'Remote', 'Hybrid'].includes(workArrangement))
      || (startDate && !isIsoDate(startDate)) || (endDate && !isIsoDate(endDate))
      || (startDate && endDate && endDate < startDate)) {
      throw Object.assign(new Error('Enter valid placement defaults.'), { status: 400 });
    }
  }
  return { name, normalizedName: normalizedCompanyName(name), address, industry, email, phone,
    ...(placementDefaults === undefined ? {} : { placementDefaults }),
    capacity, active, status: active ? 'active' : 'inactive',
    ...(body.geofence === undefined ? {} : { geofence: require('./geofence').parseGeofence(body.geofence) }) };
}

app.post('/attendance/location-policy', requireUser, async (req, res) => {
  if (!canCompleteAttendance(req.user.data)) return res.status(403).json({ error: 'Attendance is unavailable for this account.' });
  try {
    const shift = await adminDb.collection('users').doc(req.user.uid).collection('attendance').doc(manilaDateKey()).get();
    const companyId = shift.exists && !shift.data().timeOut ? (shift.data().companyId || req.user.data.companyId) : req.user.data.companyId;
    const company = companyId ? await adminDb.collection('companies').doc(companyId).get() : null;
    return res.json({ enabled: company?.data()?.geofence?.enabled === true });
  } catch (_) { return res.status(500).json({ error: 'Could not load attendance location policy.' }); }
});

async function attendanceLocation(transaction, student, location) {
  if (!student.companyId) return { enforced: false };
  const company = await transaction.get(adminDb.collection('companies').doc(student.companyId));
  return require('./geofence').verifyLocation(company.data()?.geofence, location);
}

app.get(['/admin/companies', '/coordinator/company-directory'], requireStaff, async (req, res) => {
  if ((req.path === '/admin/companies' && req.staff.role !== 'admin')
    || (req.path === '/coordinator/company-directory' && req.staff.role !== 'coordinator')) {
    return res.status(403).json({ error: 'Access denied for this company directory.' });
  }
  if (req.path === '/coordinator/company-directory' && req.query.page === 'true') {
    return require('./coordinatorCompanyPage').readCoordinatorCompanyPage(adminDb, req, res);
  }
  try {
    const [companySnapshot, studentSnapshot] = await Promise.all([
      adminDb.collection('companies').get(),
      adminDb.collection('users').where('placementStatus', '==', 'approved').get(),
    ]);
    const occupiedByCompany = new Map();
    studentSnapshot.docs.forEach(snapshot => {
      const student = snapshot.data();
      if (student.role === 'student' && typeof student.companyId === 'string' && student.companyId) {
        occupiedByCompany.set(student.companyId, (occupiedByCompany.get(student.companyId) || 0) + 1);
      }
    });
    const companies = companySnapshot.docs.filter(snapshot => companyVisibleToStaff(req.staff, snapshot.data())).map(snapshot => {
      const company = snapshot.data();
      const capacity = Number.isSafeInteger(company.capacity) ? company.capacity : null;
      const occupiedSlots = occupiedByCompany.get(snapshot.id) || 0;
      return { id: snapshot.id, ...company,
        active: company.active !== false && company.status !== 'inactive', capacity, occupiedSlots,
        availableSlots: capacity === null ? null : Math.max(0, capacity - occupiedSlots) };
    }).sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    return res.json({ companies });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: 'Could not load the company directory.' });
  }
});

app.post('/admin/companies', requireAdmin, (req, res) => res.status(403).json({ error: 'Company management is coordinator-only. Admin company access is read-only.' }));
app.patch('/admin/companies/:companyId', requireAdmin, (req, res) => res.status(403).json({ error: 'Company management is coordinator-only. Admin company access is read-only.' }));

app.post('/coordinator/companies', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  let company;
  try { company = parseCompanyPayload(req.body); }
  catch (error) { return res.status(error.status || 400).json({ error: error.message }); }
  const department = staffDepartment(req.staff);
  if (!department) return res.status(409).json({ error: 'Your coordinator account has no department.' });
  company = { ...company, department };
  const companyRef = adminDb.collection('companies').doc();
  const now = new Date().toISOString();
  try {
    await adminDb.runTransaction(async transaction => {
      const existing = await transaction.get(adminDb.collection('companies').where('department', '==', department));
      if (existing.docs.some(snapshot => normalizedCompanyName(String(snapshot.data().name || '')) === company.normalizedName)) {
        throw Object.assign(new Error('A company with this name already exists.'), { status: 409 });
      }
      const data = { ...company, occupiedSlots: 0, availableSlots: company.capacity,
        createdBy: req.staff.uid, createdAt: now, updatedBy: req.staff.uid, updatedAt: now };
      transaction.create(companyRef, data);
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: 'coordinator', action: 'company.created',
        targetType: 'companies', targetId: companyRef.id, details: { name: company.name, capacity: company.capacity },
      });
    });
    return res.status(201).json({ success: true, company: { id: companyRef.id, ...company, occupiedSlots: 0, availableSlots: company.capacity } });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not create company.' });
  }
});

app.patch('/coordinator/companies/:companyId', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(req.params.companyId)) return res.status(400).json({ error: 'Invalid company.' });
  let company;
  try { company = parseCompanyPayload(req.body); }
  catch (error) { return res.status(error.status || 400).json({ error: error.message }); }
  const companyRef = adminDb.collection('companies').doc(req.params.companyId);
  const now = new Date().toISOString();
  try {
    let occupiedSlots = 0;
    await adminDb.runTransaction(async transaction => {
      const [companySnapshot, assignedSnapshot, directorySnapshot] = await Promise.all([
        transaction.get(companyRef),
        transaction.get(adminDb.collection('users').where('companyId', '==', req.params.companyId)),
        transaction.get(adminDb.collection('companies')),
      ]);
      if (!companySnapshot.exists || !companyInDepartment(companySnapshot.data(), staffDepartment(req.staff))) throw Object.assign(new Error('Company not found.'), { status: 404 });
      const duplicate = directorySnapshot.docs.some(snapshot => snapshot.id !== req.params.companyId
        && snapshot.data().department === companySnapshot.data().department
        && normalizedCompanyName(String(snapshot.data().name || '')) === company.normalizedName);
      if (duplicate) throw Object.assign(new Error('A company with this name already exists.'), { status: 409 });
      occupiedSlots = assignedSnapshot.docs.filter(snapshot => snapshot.data().role === 'student'
        && snapshot.data().placementStatus === 'approved').length;
      if (company.capacity < occupiedSlots) {
        throw Object.assign(new Error(`Capacity cannot be lower than the ${occupiedSlots} currently approved placement(s).`), { status: 409 });
      }
      transaction.update(companyRef, { ...company, occupiedSlots, availableSlots: company.capacity - occupiedSlots,
        updatedBy: req.staff.uid, updatedAt: now });
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: 'coordinator', action: 'company.updated',
        targetType: 'companies', targetId: companyRef.id,
        details: { name: company.name, capacity: company.capacity, active: company.active },
      });
    });
    return res.json({ success: true, company: { id: companyRef.id, ...company, occupiedSlots, availableSlots: company.capacity - occupiedSlots } });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not update company.' });
  }
});

app.post('/admin/password-changed', requireAdmin, async (req, res) => {
  try {
    await adminDb.runTransaction(async tx => writeAuditInTransaction(tx, { actorId: req.staff.uid, actorRole: 'admin', action: 'admin.password_changed', targetType: 'users', targetId: req.staff.uid }));
    return res.json({ success: true });
  } catch (error) { console.error(error); return res.status(500).json({ error: 'Could not record the password change.' }); }
});
// Ends every session of this admin (all browsers and devices).
app.post('/admin/sign-out-everywhere', requireAdmin, async (req, res) => {
  try {
    await adminAuth.revokeRefreshTokens(req.staff.uid);
    await adminDb.runTransaction(async tx => writeAuditInTransaction(tx, { actorId: req.staff.uid, actorRole: 'admin', action: 'admin.signed_out_everywhere', targetType: 'users', targetId: req.staff.uid }));
    return res.json({ success: true });
  } catch (error) { console.error(error); return res.status(500).json({ error: 'Could not sign out other devices.' }); }
});

// The password itself is changed by Firebase Auth in the browser; this only records it.
app.post('/coordinator/password-changed', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!allowRate(req, res, { limit: 10, windowMs: 60 * 60_000, key: request => `password-changed:${request.staff.uid}` })) return;
  try {
    await adminDb.runTransaction(async transaction => {
      transaction.update(adminDb.collection('users').doc(req.staff.uid), { mustChangePassword: false, passwordChangedAt: new Date().toISOString() });
      writeAuditInTransaction(transaction, {
        actorId: req.staff.uid, actorRole: 'coordinator', action: 'coordinator.password_changed', targetType: 'users', targetId: req.staff.uid });
    });
    return res.json({ success: true });
  } catch (error) { console.error(error); return res.status(500).json({ error: 'Could not record the password change.' }); }
});

app.get('/admin/academic-terms', requireAdmin, async (req, res) => {
  try {
    const snap = await adminDb.collection('academicTerms').get();
    const terms = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.startDate).localeCompare(String(a.startDate)));
    res.json({ terms });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Could not load academic terms' }); }
});

function validTermDates(startDate, endDate) {
  const isRealDate = value => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value;
  };
  return isRealDate(startDate) && isRealDate(endDate) && startDate <= endDate;
}

app.post('/admin/academic-terms', requireAdmin, async (req, res) => {
  const { name, startDate, endDate, isActive = false } = req.body || {};
  if (!String(name || '').trim() || typeof isActive !== 'boolean' || !validTermDates(startDate, endDate)) return res.status(400).json({ error: 'Enter a valid term name and date range' });
  try {
    const ref = adminDb.collection('academicTerms').doc();
    const term = { name: String(name).trim(), startDate, endDate, isActive: Boolean(isActive), createdBy: req.staff.uid, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    await adminDb.runTransaction(async tx => {
      if (term.isActive) {
        const active = await adminDb.collection('academicTerms').where('isActive', '==', true).get();
        active.docs.forEach(docSnap => tx.update(docSnap.ref, { isActive: false, updatedAt: new Date().toISOString() }));
      }
      tx.set(ref, term);
    });
    await recordAudit({ actorId: req.staff.uid, actorRole: req.staff.role, action: term.isActive ? 'academic_term.activated' : 'academic_term.created', targetType: 'academicTerms', targetId: ref.id, details: { name: term.name } });
    res.json({ success: true, term: { id: ref.id, ...term } });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Could not create academic term' }); }
});

app.patch('/admin/academic-terms/:termId', requireAdmin, async (req, res) => {
  const { name, startDate, endDate, isActive } = req.body || {};
  if (!String(name || '').trim() || !validTermDates(startDate, endDate) || typeof isActive !== 'boolean') return res.status(400).json({ error: 'Enter valid term details' });
  try {
    const ref = adminDb.collection('academicTerms').doc(req.params.termId);
    const existing = await ref.get();
    if (!existing.exists) return res.status(404).json({ error: 'Academic term not found' });
    const update = { name: String(name).trim(), startDate, endDate, isActive, updatedAt: new Date().toISOString() };
    await adminDb.runTransaction(async tx => {
      if (isActive) {
        const active = await adminDb.collection('academicTerms').where('isActive', '==', true).get();
        active.docs.filter(docSnap => docSnap.id !== req.params.termId).forEach(docSnap => tx.update(docSnap.ref, { isActive: false, updatedAt: new Date().toISOString() }));
      }
      tx.update(ref, update);
    });
    await recordAudit({ actorId: req.staff.uid, actorRole: req.staff.role, action: isActive ? 'academic_term.activated' : 'academic_term.updated', targetType: 'academicTerms', targetId: req.params.termId, details: { name: update.name } });
    res.json({ success: true, term: { id: req.params.termId, ...existing.data(), ...update } });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Could not update academic term' }); }
});

app.post('/audit-log', requireStaff, async (req, res) => {
  return res.status(403).json({ error: 'Audit events can only be written by authorized server operations.' });
});

app.get('/admin/audit-logs', requireAdmin, async (req, res) => {
  try {
    const snap = await adminDb.collection('auditLogs').limit(250).get();
    const logs = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    res.json({ logs });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Could not load audit logs' }); }
});

app.post('/attendance/time-in', requireUser, async (req, res) => {
  if (!canTrackAttendance(req.user.data)) return res.status(403).json({ error: 'Your student account is not cleared to log attendance.' });
  if (!allowRate(req, res, { limit: 10, windowMs: 60_000, key: request => `attendance:${request.user.uid}` })) return;

  const date = manilaDateKey();
  const userRef = adminDb.collection('users').doc(req.user.uid);
  const attendanceRef = userRef.collection('attendance').doc(date);
  const timeIn = new Date().toISOString();
  try {
    await adminDb.runTransaction(async transaction => {
      const [profile, existing] = await Promise.all([transaction.get(userRef), transaction.get(attendanceRef)]);
      if (!profile.exists || !canTrackAttendance(profile.data())) throw Object.assign(new Error('Your student account is not cleared to log attendance.'), { status: 403 });
      await assertActivePlacement(transaction, profile.data());
      if (existing.exists) throw Object.assign(new Error('Attendance has already been started for today.'), { status: 409 });
      const locationEvidence = await attendanceLocation(transaction, profile.data(), req.body?.location);
      transaction.create(attendanceRef, { date, timeIn, timeOut: null, hoursToday: 0, status: 'pending', createdAt: timeIn, timeInLocation: locationEvidence, companyId: profile.data().companyId });
      writeAuditInTransaction(transaction, {
        actorId: req.user.uid, actorRole: 'student', action: 'attendance.time_in',
        targetType: 'attendance', targetId: date,
        details: { sectionId: profile.data().sectionId || null, date },
      });
    });
    return res.status(201).json({ id: date, date, timeIn, timeOut: null, hoursToday: 0, status: 'pending' });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not record time-in.' });
  }
});

app.post('/attendance/time-out', requireUser, async (req, res) => {
  if (!canCompleteAttendance(req.user.data)) return res.status(403).json({ error: 'Your student account is not cleared to log attendance.' });
  if (!allowRate(req, res, { limit: 10, windowMs: 60_000, key: request => `attendance:${request.user.uid}` })) return;

  const date = manilaDateKey();
  const userRef = adminDb.collection('users').doc(req.user.uid);
  const attendanceRef = userRef.collection('attendance').doc(date);
  const timeOut = new Date().toISOString();
  try {
    const result = await adminDb.runTransaction(async transaction => {
      const [profile, attendance] = await Promise.all([transaction.get(userRef), transaction.get(attendanceRef)]);
      if (!profile.exists || !canCompleteAttendance(profile.data())) throw Object.assign(new Error('Your student account is not cleared to log attendance.'), { status: 403 });
      if (!attendance.exists || attendance.data().timeOut) throw Object.assign(new Error('There is no active time-in for today.'), { status: 409 });
      const timeIn = new Date(attendance.data().timeIn).getTime();
      const elapsed = new Date(timeOut).getTime() - timeIn;
      if (!Number.isFinite(timeIn) || elapsed <= 0 || elapsed > 24 * 60 * 60 * 1000) {
        throw Object.assign(new Error('Time-out must be after time-in and within 24 hours.'), { status: 400 });
      }
      // A shift must be at least 3 hours before it can be closed.
      const MIN_SHIFT_MS = 3 * 60 * 60 * 1000;
      if (elapsed < MIN_SHIFT_MS) {
        const at = new Date(timeIn + MIN_SHIFT_MS).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });
        throw Object.assign(new Error(`You can time out after 3 hours on shift. You can time out at ${at}.`), { status: 409, minimumShift: true });
      }
      const hoursToday = Math.round((elapsed / 3_600_000) * 100) / 100;
      const locationEvidence = await attendanceLocation(transaction, { ...profile.data(), companyId: attendance.data().companyId || profile.data().companyId }, req.body?.location);
      transaction.update(attendanceRef, { timeOut, hoursToday, status: 'pending', timeOutLocation: locationEvidence });
      transaction.update(userRef, { hoursRendered: FieldValue.increment(hoursToday) });
      writeAuditInTransaction(transaction, {
        actorId: req.user.uid, actorRole: 'student', action: 'attendance.time_out',
        targetType: 'attendance', targetId: date,
        details: { sectionId: profile.data().sectionId || null, date, hoursToday },
      });
      return { id: date, date, timeIn: attendance.data().timeIn, timeOut, hoursToday, status: 'pending' };
    });
    return res.json(result);
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Could not record time-out.' });
  }
});

require('./evaluationMail').installEvaluationMail({ app, db: adminDb, requireStaff, coordinatorOwnsStudent, allowRate, writeAuditInTransaction });
// Coordinators can remove evaluation history they created (the link stops working).
app.delete('/coordinator/evaluations/:evaluationId', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(req.params.evaluationId)) return res.status(400).json({ error: 'Invalid evaluation.' });
  const ref = adminDb.collection('evaluations').doc(req.params.evaluationId);
  try {
    await adminDb.runTransaction(async transaction => {
      const snap = await transaction.get(ref);
      if (!snap.exists) throw Object.assign(new Error('Evaluation not found.'), { status: 404 });
      if (snap.data().createdBy !== req.staff.uid) throw Object.assign(new Error('You can only delete evaluations you created.'), { status: 403 });
      transaction.delete(ref);
      writeAuditInTransaction(transaction, { actorId: req.staff.uid, actorRole: 'coordinator', action: 'evaluation.deleted', targetType: 'evaluations', targetId: ref.id, details: { studentId: snap.data().studentId || null } });
    });
    return res.json({ deleted: true });
  } catch (error) {
    if (error.status) return res.status(error.status).json({ error: error.message });
    console.error('Evaluation delete failed:', error.code || 'unknown');
    return res.status(500).json({ error: 'Could not delete this evaluation.' });
  }
});
require('./dtrReview').installDtrReview({ app, db: adminDb, requireStaff, coordinatorOwnsStudent, allowRate, streamAuthenticatedRequirement, assertRecordsOpen, writeAuditInTransaction });
require('./coordinatorInbox').installCoordinatorInbox({ app, db: adminDb, requireStaff, allowRate });
require('./coordinatorAnalytics').installCoordinatorAnalytics({ app, db: adminDb, requireStaff, coordinatorSection, allowRate, audit: writeAuditInTransaction });
require('./attendanceExcusedDates').installAttendanceExcusedDates({ app, db: adminDb, requireStaff, allowRate, audit: writeAuditInTransaction });
const { installAttendanceRiskAlerts, riskAlertsEnabled } = require('./attendanceRiskAlerts');
const attendanceRiskWorker = installAttendanceRiskAlerts({ app, db: adminDb, requireStaff, allowRate, audit: writeAuditInTransaction });
require('./attendanceRiskSchedule').installAttendanceRiskSchedule({ app, db: adminDb, worker: attendanceRiskWorker, requireStaff, allowRate });
if (riskAlertsEnabled(adminDb)) {
  const evaluate = () => attendanceRiskWorker.evaluateDueAttendanceRisk().catch(() => console.error('Attendance risk worker unavailable.'));
  evaluate();
  setInterval(evaluate, BACKGROUND_SLOW_MS).unref();
}
require('./reviewAnalysis').installReviewAnalysis({ app, db: adminDb, requireStaff, coordinatorOwnsStudent, allowRate, coordinatorSection, audit: writeAuditInTransaction });
require('./companyProfileImport').installCompanyProfileImport({ app, requireStaff, allowRate });
const { createCompanyInbox, installCompanyInbox } = require('./companyMailInbox');
const companyInbox = createCompanyInbox(require('./localCompanyInbox').loadLocalCompanyInbox(process.env));
const companySender = require('./companyMailSender').createCompanySender(process.env);
require('./announcementEmail').installAnnouncementEmail({ app, db: adminDb, requireStaff, coordinatorSection, allowRate, sender: companySender });
require('./announcementList').installAnnouncementList({ app, db: adminDb, requireStaff, coordinatorSection, allowRate });
require('./ojtCompletion').installOjtCompletion({ app, db: adminDb, requireUser, requireStaff, coordinatorSection, allowRate, indexedNotice });
require('./studentPeers').installStudentPeers({ app, db: adminDb, requireUser, allowRate });
require('./ojtReport').installOjtReport({ app, db: adminDb, requireUser, requireStaff, coordinatorSection, audit: writeAuditInTransaction });
require('./pushNotifications').installPushNotifications({ app, db: adminDb, requireUser, allowRate, FieldValue });
require('./coordinatorTerms').installCoordinatorTerms({ app, db: adminDb, requireStaff, coordinatorSection, recordAudit });
installCompanyInbox({ app, db: adminDb, requireStaff, coordinatorSection, allowRate, inbox: companyInbox, sender: companySender,
  discoveryEnabled: process.env.COMPANY_INBOX_PLACEMENT_DISCOVERY_ENABLED === '1' });
require('./companyMailReplies').installCompanyReplies({ app, db: adminDb, requireStaff, coordinatorSection, allowRate, sender: companySender });
require('./companyTestLink').installCompanyTestLink({ app, db: adminDb, requireStaff, coordinatorSection, allowRate,
  inbox: companyInbox, sender: companySender, enabled: process.env.COMPANY_INBOX_TEST_LINK_ENABLED === '1' });

app.post('/create-evaluation-token', requireStaff, async (req, res) => {
  if (req.staff.role !== 'coordinator') return res.status(403).json({ error: 'Coordinator access required.' });
  if (!allowRate(req, res, { limit: 20, windowMs: 60 * 60_000, key: request => `evaluation:${request.staff.uid}` })) return;
  const { studentId, supervisorName, supervisorEmail, companyName, formDefinition: requestedForm } = req.body || {};
  const cleanSupervisorName = typeof supervisorName === 'string' ? supervisorName.trim() : '';
  const cleanSupervisorEmail = typeof supervisorEmail === 'string' ? supervisorEmail.trim() : '';
  const cleanCompanyName = typeof companyName === 'string' ? companyName.trim() : '';
  if (typeof studentId !== 'string' || !studentId.trim()
    || !cleanSupervisorName || cleanSupervisorName.length > 120
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanSupervisorEmail) || cleanSupervisorEmail.length > 254
    || !cleanCompanyName || cleanCompanyName.length > 200) {
    return res.status(400).json({ error: 'Enter a valid student, supervisor name/email, and company name.' });
  }
  try {
    const formDefinition = requestedForm === undefined ? null : require('./evaluationForm').validateForm(requestedForm);
    const studentSnap = await adminDb.collection('users').doc(studentId).get();
    if (!studentSnap.exists || studentSnap.data().role !== 'student') return res.status(404).json({ error: 'Student not found' });
    if (studentSnap.data().preDeploymentStatus !== 'approved') return res.status(409).json({ error: 'This student has not been approved for internship tracking yet.' });
    const student = studentSnap.data();
    if (req.staff.role === 'coordinator' && !(await coordinatorOwnsStudent(req.staff.uid, student))) {
      return res.status(403).json({ error: 'You can only create evaluations for students in your assigned sections.' });
    }
    const rawToken = crypto.randomBytes(32).toString('hex');
    assertRecordsOpen(student);
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    const evaluation = adminDb.collection('evaluations').doc();
    await adminDb.runTransaction(async transaction => {
      const freshStudent = await transaction.get(studentSnap.ref);
      assertRecordsOpen(freshStudent.data());
      transaction.create(evaluation, { ...(formDefinition ? { formDefinition } : {}), studentId, studentName: [student.lastName, student.firstName].filter(Boolean).join(', '), sectionId: student.sectionId || '', department: student.department || '', supervisorName: cleanSupervisorName, supervisorEmail: cleanSupervisorEmail, companyName: cleanCompanyName, tokenHash, expiresAt, used: false, createdBy: req.staff.uid, createdAt: new Date().toISOString() });
    });
    res.set('Cache-Control', 'no-store').json({ id: evaluation.id, token: rawToken, expiresAt });
  } catch (e) { if (e.status) return res.status(e.status).json({ error: e.message }); console.error(e); res.status(500).json({ error: 'Could not create evaluation link' }); }
});

app.get('/coordinator-evaluations', requireStaff, async (req, res) => {
  try {
    const snap = await adminDb.collection('evaluations').where('createdBy', '==', req.staff.uid).get();
    const evaluations = snap.docs.map(d => {
      const data = d.data();
      return { id: d.id, formDefinition: data.formDefinition || null, answers: data.answers || null, studentId: data.studentId, studentName: data.studentName, supervisorName: data.supervisorName, supervisorEmail: data.supervisorEmail, companyName: data.companyName, expiresAt: data.expiresAt, used: data.used, submitted: Boolean(data.submittedAt || data.used), ratings: data.ratings || null, comments: data.comments || '', submittedAt: data.submittedAt || null, emailStatus: data.emailStatus || 'not_sent', emailAcceptedAt: data.emailAcceptedAt || null };
    });
    res.json({ evaluations });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Could not load evaluations' }); }
});

require('./evaluationOtp').installEvaluationOtp({ app, db: adminDb, allowRate, mailerFactory: require('./endorsementMail').endorsementMailer });
app.get('/evaluation/:token', async (req, res) => {
  if (!allowRate(req, res, { limit: 60, windowMs: 10 * 60_000, key: request => `evaluation-read:${request.ip}` })) return;
  if (!/^[a-f0-9]{64}$/.test(req.params.token)) return res.status(404).json({ error: 'Evaluation link is invalid' });
  try {
    const tokenHash = crypto.createHash('sha256').update(req.params.token).digest('hex');
    const snap = await adminDb.collection('evaluations').where('tokenHash', '==', tokenHash).limit(1).get();
    if (snap.empty) return res.status(404).json({ error: 'Evaluation link is invalid' });
    const data = snap.docs[0].data();
    if (data.used || new Date(data.expiresAt) < new Date()) return res.status(410).json({ error: 'Evaluation link is expired or already submitted' });
    res.set('Cache-Control', 'no-store');
    try { require('./evaluationOtp').sessionValid(data, req.headers['x-evaluation-session']); }
    catch (error) { if (error.status === 410) return res.status(410).json({ error: error.message }); return res.json({ verificationRequired: true }); }
    res.json({ ...(data.formDefinition ? { formDefinition: data.formDefinition } : {}), studentName: data.studentName, companyName: data.companyName, supervisorName: data.supervisorName, expiresAt: data.expiresAt });
  } catch (e) { res.status(500).json({ error: 'Could not load evaluation' }); }
});

app.post('/evaluation/:token/submit', async (req, res) => {
  if (!allowRate(req, res, { limit: 20, windowMs: 10 * 60_000, key: request => `evaluation-submit:${request.ip}` })) return;
  if (!/^[a-f0-9]{64}$/.test(req.params.token)) return res.status(404).json({ error: 'Evaluation link is invalid' });
  const { ratings, comments } = req.body || {};
  const requiredRatingFields = ['technicalSkills', 'workQuality', 'professionalism', 'communication', 'attendance'];
  const validRatings = ratings && typeof ratings === 'object' && !Array.isArray(ratings)
    && Object.keys(ratings).length === requiredRatingFields.length
    && requiredRatingFields.every(field => Number.isInteger(ratings[field]) && ratings[field] >= 1 && ratings[field] <= 5);
  try {
    const tokenHash = crypto.createHash('sha256').update(req.params.token).digest('hex');
    const snap = await adminDb.collection('evaluations').where('tokenHash', '==', tokenHash).limit(1).get();
    if (snap.empty) return res.status(404).json({ error: 'Evaluation link is invalid' });
    const ref = snap.docs[0].ref;
    const notificationRef = adminDb.collection('notifications').doc();
    await adminDb.runTransaction(async transaction => {
      const evaluation = await transaction.get(ref);
      if (!evaluation.exists) throw Object.assign(new Error('Evaluation link is invalid'), { status: 404 });
      const data = evaluation.data();
      require('./evaluationOtp').sessionValid(data, req.headers['x-evaluation-session']);
      const student = await transaction.get(adminDb.collection('users').doc(data.studentId));
      assertRecordsOpen(student.data());
      if (data.used || new Date(data.expiresAt) < new Date()) {
        throw Object.assign(new Error('Evaluation link is expired or already submitted'), { status: 410 });
      }
      const submittedAt = new Date().toISOString();
      let submission;
      if (data.formDefinition) {
        submission = { answers: require('./evaluationForm').validateAnswers(data.formDefinition, req.body?.answers) };
      } else {
        if (!validRatings || typeof comments !== 'string' || !comments.trim() || comments.trim().length > 4000) throw Object.assign(new Error('Complete all five ratings and enter comments up to 4,000 characters.'), { status: 400 });
        submission = { ratings, comments: comments.trim() };
      }
      transaction.update(ref, { ...submission, submittedAt, used: true });
      transaction.create(notificationRef, indexedNotice({ recipientId: data.studentId, title: 'Supervisor evaluation submitted', message: `Your supervisor submitted an evaluation for ${data.companyName}.`, type: 'evaluation', read: false, createdAt: submittedAt }));
    });
    res.json({ success: true });
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message });
    console.error(e);
    res.status(500).json({ error: 'Could not submit evaluation' });
  }
});

const anthropicAnalysis = require('./anthropicAnalysis').createAnthropicAnalysis();
const requirementChecks = require('./requirementChecks').createRequirementChecks({
  db: adminDb, ai: anthropicAnalysis, audit: writeAuditInTransaction,
  getReference: async ({ sectionId, requirementId }) => {
    const snap = await adminDb.collection('requirementReferences').doc(`${sectionId}_${requirementId}`).get();
    return snap.exists && snap.data().data ? { bytes: Buffer.from(snap.data().data, 'base64'), fileName: snap.data().fileName } : null;
  },
  enabled: () => process.env.REQUIREMENT_AI_ENABLED !== '0' && process.env.ANTHROPIC_ENABLED === '1'
    && require('./anthropicAnalysis').configErrors(process.env).length === 0,
  getBytes: async ({ studentId, requirementId, requirement }) => {
    const config = cloudinaryConfig();
    if (!config || !requirement.cloudinaryPublicId?.startsWith(`pathway/requirements/${studentId}/${requirementId}-`)
      || !['raw','image'].includes(requirement.cloudinaryResourceType)
      || !Number.isSafeInteger(requirement.uploadedBytes) || requirement.uploadedBytes < 1 || requirement.uploadedBytes > MAX_UPLOAD_BYTES) throw new Error('Verified file unavailable');
    const deliveryType = requirement.cloudinaryDeliveryType === 'authenticated' ? 'authenticated' : 'upload';
    const asset = await fetchCloudinaryAsset({ ...config, resourceType: requirement.cloudinaryResourceType, publicId: requirement.cloudinaryPublicId, deliveryType });
    if (!validateAssetMetadata(asset, { cloudName: config.cloudName, expectedPublicId: requirement.cloudinaryPublicId, expectedVersion: requirement.cloudinaryVersion, kind: 'requirement', expectedDeliveryType: deliveryType })
      || asset.asset_id !== requirement.cloudinaryAssetId || asset.bytes !== requirement.uploadedBytes) throw new Error('File changed');
    const bytes = await fetchCloudinaryAssetDownload({ ...config, assetId: asset.asset_id, fileName: requirement.fileName });
    if (bytes.length !== requirement.uploadedBytes) throw new Error('File size mismatch');
    return bytes;
  },
});
if (process.env.PATHWAY_LOCAL_WORKFLOW !== '1' && !process.env.FIRESTORE_EMULATOR_HOST) {
  const checkPendingRequirements = createRetryTask({
    intervalMs: BACKGROUND_FAST_MS,
    task: () => requirementChecks.run(),
    onError: error => reportUnavailable(console.warn, 'Automatic document checking unavailable', error),
  });
  setInterval(checkPendingRequirements, BACKGROUND_FAST_MS).unref();
  checkPendingRequirements();
}
require('./documentAiReview').installDocumentAiReview({ app, db: adminDb, requireStaff, coordinatorOwnsStudent, allowRate, ai: anthropicAnalysis });
require('./attendanceAiReview').installAttendanceAiReview({ app, db: adminDb, requireStaff, coordinatorSection, allowRate, ai: anthropicAnalysis });
// Student's own attendance risk, using the same rules (and excused dates) the coordinator sees.
app.get('/student/attendance-risk', requireUser, async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  if (!allowRate(req, res, { limit: 60, windowMs: 60 * 60_000, key: request => `student-risk:${request.user.uid}` })) return;
  try {
    const student = req.user.data || {};
    if (student.role !== 'student' || !student.sectionId) return res.json({ riskTier: null, dataStatus: 'Unavailable' });
    const sectionSnap = await adminDb.collection('sections').doc(student.sectionId).get();
    if (!sectionSnap.exists) return res.json({ riskTier: null, dataStatus: 'Unavailable' });
    const section = sectionSnap.data();
    const today = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
    // Same inputs and adjustments as the coordinator's section analytics, so both always agree.
    const { loadAttendanceInputs } = require('./attendanceAiReview');
    const { attendanceAnalytics } = require('./attendanceAnalytics');
    const { inputs } = await loadAttendanceInputs(adminDb.collection('users').doc(req.user.uid), student, section, today);
    const deployed = student.placementStatus === 'approved' && student.preDeploymentStatus === 'approved' && student.clearanceStatus !== 'cleared';
    if (deployed && inputs.schedule && /^\d{4}-\d{2}-\d{2}$/.test(student.startDate || '') && student.startDate > inputs.schedule.startDate) {
      inputs.schedule = { ...inputs.schedule, startDate: student.startDate };
    }
    const metrics = attendanceAnalytics(inputs);
    if (!deployed || metrics.progressStatus === 'Completed') metrics.riskTier = null;
    res.json({ riskTier: metrics.riskTier || null, progressStatus: metrics.progressStatus, dataStatus: metrics.dataStatus,
      attendanceRate: metrics.attendanceRate, missedShifts: metrics.missedShifts, projectedCompletion: metrics.projectedCompletion,
      deadline: section.attendanceSchedule?.deadline || null, reasonCodes: (metrics.reasonCodes || []).map(r => r?.code || r) });
  } catch (error) {
    console.error('student attendance risk:', error.message);
    res.json({ riskTier: null, dataStatus: 'Unavailable' });
  }
});
require('./journalAiReview').installJournalAiReview({ app, db: adminDb, requireStaff, coordinatorOwnsStudent, allowRate, ai: anthropicAnalysis });
require('./companyEmailRouter').installCompanyEmailRouter({ app, db: adminDb, requireStaff, allowRate, ai: anthropicAnalysis, intervalMs: Math.max(BACKGROUND_FAST_MS, 10 * 60_000) });
require('./demoSeed').installDemoSeed({ app, db: adminDb, auth: adminAuth, requireAdmin });
app.post('/refine-logbook', requireUser, async (req, res) => {
  const { notes } = req.body || {};
  if (req.user.role !== 'student') return res.status(403).json({ error: 'Student access required' });
  if (!allowRate(req, res, { limit: 5, windowMs: 60_000, key: request => `refine:${request.user.uid}` })) return;
  if (typeof notes !== 'string' || !notes.trim() || notes.length > 8000) return res.status(400).json({ error: 'Enter logbook notes up to 8,000 characters.' });
  res.set('Cache-Control', 'private, no-store');
  if (req.body?.consent !== true) return res.status(400).json({ error: 'Confirm permission to send these notes to Anthropic for AI assistance.' });
  try { return res.json(await anthropicAnalysis.refine(notes, req.body?.again === true, typeof req.body?.previous === 'string' ? req.body.previous : '')); }
  catch (error) { return res.status(error.status || 503).json({ error: error.message, code: error.code || 'AI_UNAVAILABLE' }); }
});




app.post('/create-coordinator', requireStaff, async (req, res) => {
  if (req.staff.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  const text = (v, max) => typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '';
  const firstName = text(req.body?.firstName, 60), lastName = text(req.body?.lastName, 60), department = text(req.body?.department, 200);
  const email = text(req.body?.email, 254).toLowerCase(), password = typeof req.body?.password === 'string' ? req.body.password : '';
  const sectionIds = Array.isArray(req.body?.sectionIds) ? [...new Set(req.body.sectionIds)].filter(id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(id)).slice(0, 50) : [];
  if (!firstName || !lastName || !email || !department) return res.status(400).json({ error: 'Fill in every field.', field: 'form' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address.', field: 'email' });
  if (password.length < 8 || !/[A-Z]/.test(password) || !/[^A-Za-z0-9]/.test(password)) {
    return res.status(400).json({ error: 'Use 8+ characters with an uppercase letter and a special character.', field: 'password' });
  }
  let user;
  try {
    // Only sections in this department whose coordinator is missing or inactive may be assigned.
    const sectionRefs = [];
    for (const id of sectionIds) {
      const snap = await adminDb.collection('sections').doc(id).get();
      if (!snap.exists || snap.data().department !== department) return res.status(400).json({ error: 'Choose sections from the same department.', field: 'sections' });
      const current = snap.data().coordinatorId ? await adminDb.collection('users').doc(snap.data().coordinatorId).get() : null;
      if (current?.exists && current.data().role === 'coordinator' && current.data().accountApproved !== false) {
        return res.status(409).json({ error: `${snap.data().name || 'A section'} already has a coordinator.`, field: 'sections' });
      }
      sectionRefs.push(snap.ref);
    }
    try { user = await adminAuth.createUser({ email, password, displayName: `${firstName} ${lastName}` }); }
    catch (e) {
      if (e.code === 'auth/email-already-exists') return res.status(409).json({ error: 'An account with this email already exists.', field: 'email' });
      if (e.code === 'auth/invalid-email') return res.status(400).json({ error: 'Enter a valid email address.', field: 'email' });
      throw e;
    }
    const now = new Date().toISOString();
    await adminDb.runTransaction(async tx => {
      tx.set(adminDb.collection('users').doc(user.uid), { uid: user.uid, email, firstName, lastName, role: 'coordinator', department,
        accountApproved: true, mustChangePassword: true, createdAt: now, createdBy: req.staff.uid });
      sectionRefs.forEach(ref => tx.update(ref, { coordinatorId: user.uid }));
      writeAuditInTransaction(tx, { actorId: req.staff.uid, actorRole: req.staff.role, action: 'coordinator.created', targetType: 'users', targetId: user.uid,
        details: { department, email, sections: sectionRefs.length } });
    });
    if (sectionRefs.length) {
      const students = await Promise.all(sectionRefs.map(ref => adminDb.collection('users').where('sectionId', '==', ref.id).get()));
      const docs = students.flatMap(q => q.docs).filter(d => d.data().role === 'student');
      for (let i = 0; i < docs.length; i += 400) { const batch = adminDb.batch(); docs.slice(i, i + 400).forEach(d => batch.update(d.ref, { coordinatorId: user.uid })); await batch.commit(); }
    }
    return res.json({ success: true, uid: user.uid, sections: sectionRefs.length });
  } catch (e) {
    console.error('Create coordinator failed:', e.code || e.message);
    if (user) await adminAuth.deleteUser(user.uid).catch(() => {});
    return res.status(500).json({ error: 'The coordinator could not be created. Try again.' });
  }
});
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST?.trim();
const onListening = () => {
  console.log(`Backend running on ${host ? `${host}:` : ''}${port}`);
};
if (host) app.listen(port, host, onListening);
else app.listen(port, onListening);
