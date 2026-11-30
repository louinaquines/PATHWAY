// screens/RequirementsScreen.js
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Image,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
  Platform,
  BackHandler,
  useWindowDimensions,
  Linking,
  TextInput,
  Animated,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { auth, db } from '../firebaseConfig';
import { BACKEND_URL, requestBackend } from '../services/backendApi';
import { showStudentSuccess } from '../services/studentSuccess';
import { uploadCloudinaryFile } from '../services/cloudinaryUpload';
import { studentAlert as Alert } from '../services/studentAlert';
import { doc, getDoc, getDocs, collection, onSnapshot } from 'firebase/firestore';
import { COLORS, SHADOWS } from '../theme';
import { AppText as Text } from '../components/AppText';
import { MotionTouchableOpacity } from '../components/Motion';
import StudentScreenSkeleton from '../components/StudentScreenSkeleton';
import ScrollView from '../components/RefreshableScrollView';
import StudentLogoutScreen from '../components/StudentLogoutScreen';
import StudentSurface from '../components/StudentSurface';
import useStudentLogout from '../hooks/useStudentLogout';
import PreDeploymentDrawer from '../components/PreDeploymentDrawer';
import PreDeploymentTopBar from '../components/PreDeploymentTopBar';
import PreDeploymentStepper from '../components/PreDeploymentStepper';
import PreDeploymentNotificationsSheet from '../components/PreDeploymentNotificationsSheet';
import {
  FileIcon,
  UploadCloudIcon,
  TrashIcon,
  RefreshIcon,
  CheckCircleIcon,
  BuildingIcon,
  AlertCircleIcon,
  ChevronIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '../components/Icons';

// Default standard pre-deployment checklist as shown in Storyboard Figure 39
const DEFAULT_PREDEPLOYMENT_DOCS = [
  {
    id: 'application_form',
    label: 'Application Form',
    category: 'Pre-OJT',
    required: true,
    fileTypeHint: 'PDF or Word (Max 5MB)',
  },
  {
    id: 'updated_resume',
    label: 'Updated Resume',
    category: 'Pre-OJT',
    required: true,
    fileTypeHint: 'PDF or Word (Max 5MB)',
  },
  {
    id: 'medical_certificate',
    label: 'Medical Certificate',
    category: 'Pre-OJT',
    required: true,
    fileTypeHint: 'PDF or Image (Max 5MB)',
  },
  {
    id: 'endorsement_letter',
    label: 'Endorsement Letter',
    category: 'Pre-OJT',
    required: true,
    fileTypeHint: 'PDF or Word (Max 5MB)',
  },
  {
    id: 'signed_moa',
    label: 'Signed MOA',
    category: 'Pre-OJT',
    required: true,
    fileTypeHint: 'PDF Document (Max 5MB)',
  },
];

// Sort a requirement into an OJT phase: coordinator category first, then the document name.
const PHASES = [
  { key: 'pre', label: 'Pre-OJT', title: 'Pre-OJT documents' },
  { key: 'ongoing', label: 'Ongoing OJT', title: 'Ongoing OJT documents' },
  { key: 'after', label: 'After OJT', title: 'After OJT documents' },
];
export function phaseOf(item) {
  const c = String(item?.category || '').toLowerCase();
  if (/post|after|completion|final|exit/.test(c)) return 'after';
  if (/during|ongoing|on-going|weekly|monthly|daily/.test(c)) return 'ongoing';
  if (/pre|deploy/.test(c)) return 'pre';
  const n = String(item?.label || '').toLowerCase();
  if (/completion|evaluation|narrative|final report|terminal|exit/.test(n)) return 'after';
  if (/\bdtr\b|daily time|weekly|monthly|journal|accomplishment/.test(n)) return 'ongoing';
  return 'pre';
}

export default function RequirementsScreen({ navigation, route }) {
  const reachedStep = Math.max(1, Math.min(4, Number(route?.params?.reachedStep) || 1));
  const readOnlyStep = route?.params?.readOnlyStep === true;
  const isDocumentHub = route?.name === 'StudentRequirements';
  const { width } = useWindowDimensions();
  const isNarrowScreen = width < 360;
  const isWideScreen = width >= 600;
  const contentPadding = isNarrowScreen ? 14 : isWideScreen ? 32 : 20;
  const [requirements, setRequirements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploadingId, setUploadingId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const { loggingOut, logout } = useStudentLogout(navigation);
  const [showMenuDrawer, setShowMenuDrawer] = useState(false);
  const [expandedRequirementId, setExpandedRequirementId] = useState(null);
  const [phase, setPhase] = useState(null);   // document hub tab: 'pre' | 'ongoing' | 'after'
  const [requirementsEligible, setRequirementsEligible] = useState(false);
  const [driveLink, setDriveLink] = useState('');
  const [driveSaved, setDriveSaved] = useState(false);
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveError, setDriveError] = useState('');
  const saveDriveLink = async () => {
    const url = driveLink.trim();
    if (!/^https:\/\/drive\.google\.com\/(drive\/(u\/\d+\/)?folders\/|open\?id=)[A-Za-z0-9_-]+/.test(url)) { setDriveError('Paste a Google Drive folder link (drive.google.com/drive/folders/…).'); return; }
    setDriveBusy(true); setDriveError('');
    try { await requestBackend('/student/drive-folder', { method: 'PUT', payload: { url } }); setDriveSaved(true); playLinkSuccess('Drive folder saved'); }
    catch (e) { setDriveError(e.message || 'Could not save the link. Try again.'); }
    finally { setDriveBusy(false); }
  };
  const [canEditRequirements, setCanEditRequirements] = useState(false);
  const [trackingApproved, setTrackingApproved] = useState(false);
  // After internship tracking is approved, only ongoing documents (DTR, logbook, reports) stay uploadable.
  const ONGOING_IDS = ['dtr', 'logbook', 'narrative', 'eval_sheet', 'coc'];
  const canEditItem = item => canEditRequirements && (!trackingApproved || ONGOING_IDS.includes(item.id));
  const [activeStep, setActiveStep] = useState(1);

  const currentUser = auth?.currentUser;
  const uid = currentUser?.uid;
  const liveRequirements = useRef(null);

  useEffect(() => {
    liveRequirements.current = null;
    if (!uid || loggingOut) return;
    return onSnapshot(doc(db, 'users', uid), snapshot => {
      if (auth.currentUser?.uid !== uid) return;
      const profile = snapshot.data() || {};
      setDriveLink(profile.driveFolderUrl || ''); setDriveSaved(!!profile.driveFolderUrl);
      liveRequirements.current = profile.requirements || {};
      setCanEditRequirements(profile.accountApproved === true && profile.clearanceStatus !== 'cleared'); setTrackingApproved(profile.preDeploymentStatus === 'approved');
      setRequirementsEligible(profile.requirementsStatus === 'approved');
      setRequirements(previous => previous.map(item => ({ ...item,
        ...(profile.requirements?.[item.id] || { status: 'not_submitted', fileUrl: null, fileName: null, fileSize: null, submittedAt: null }),
        autoReview: profile.requirements?.[item.id]?.autoReview || null,
      })));
    }, () => console.warn('Document status updates could not connect.'));
  }, [uid, loggingOut]);

  const handleLogout = logout;

  useEffect(() => {
    fetchRequirements();
    return navigation.addListener('focus', fetchRequirements);
  }, [navigation, uid]);

  useEffect(() => {
    const handleHardwareBack = () => {
      if (showMenuDrawer) {
        setShowMenuDrawer(false);
        return true;
      }

      if (showNotifications) {
        setShowNotifications(false);
        return true;
      }

      return false;
    };

    const subscription = BackHandler.addEventListener('hardwareBackPress', handleHardwareBack);
    return () => subscription.remove();
  }, [showMenuDrawer, showNotifications]);

  const [linkSubmitting, setLinkSubmitting] = useState(null);
  const playLinkSuccess = (title) => showStudentSuccess(title, title === 'Drive folder saved' ? 'Your coordinator can now view your folder.' : 'Your coordinator will review it.');
  const handleLinkSubmitted = async (docItem) => {
    setLinkSubmitting(docItem.id);
    try {
      await requestBackend(`/requirements/${encodeURIComponent(docItem.id)}/link-submitted`, { method: 'POST' });
      playLinkSuccess('Marked as submitted');
      await fetchRequirements();
    } catch (e) { Alert.alert('Could not mark as submitted', e.message || 'Try again.'); }
    finally { setLinkSubmitting(null); }
  };
  const fetchRequirements = async () => {
    setLoading(true);
    setCanEditRequirements(false);
    try {
      if (!uid) {
        setupDefaultState();
        return;
      }

      const userSnap = await getDoc(doc(db, 'users', uid));
      const userData = userSnap.data() || {};
      setCanEditRequirements(userData.accountApproved === true && userData.clearanceStatus !== 'cleared'); setTrackingApproved(userData.preDeploymentStatus === 'approved');
      setRequirementsEligible(userData.requirementsStatus === 'approved');
      const saved = liveRequirements.current || userData.requirements || {};

      let sectionReqs = [];
      const sectionId = userData.sectionId;
      if (sectionId) {
        try {
          const reqSnap = await getDocs(collection(db, 'sections', sectionId, 'requirements'));
          sectionReqs = reqSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        } catch (err) {
          console.warn('Section fetch fallback:', err);
        }
      }

      const baseList = sectionReqs.length > 0 ? sectionReqs : DEFAULT_PREDEPLOYMENT_DOCS;
      
      const merged = baseList.map((r) => {
        const userSaved = saved[r.id] || {};

        return {
          id: r.id,
          label: r.label || r.id.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
          category: r.category || '',
          required: r.required !== false,
          fileTypeHint: r.fileTypeHint || 'PDF or Word (Max 5MB)',
          submissionLink: r.submissionLink || '',
          status: userSaved.status || 'not_submitted',
          autoReview: userSaved.autoReview || null,
          fileUrl: userSaved.fileUrl || null,
          fileName: userSaved.fileName || null,
          fileSize: userSaved.fileSize || null,
          submittedAt: userSaved.submittedAt || null,
          cloudinaryDeliveryType: userSaved.cloudinaryDeliveryType || null,
          viaLink: Boolean(userSaved.viaLink),
        };
      });

      setRequirements(merged);
    } catch (e) {
      console.error('Fetch error:', e);
      setupDefaultState();
    } finally {
      setLoading(false);
    }
  };

  const setupDefaultState = () => {
    const merged = DEFAULT_PREDEPLOYMENT_DOCS.map((r) => ({
        ...r,
        status: 'not_submitted',
        fileName: null,
        fileSize: null,
        submittedAt: null,
      }));
    setRequirements(merged);
  };

  const handleDownloadProtectedRequirement = async (docItem) => {
    setDownloadingId(docItem.id);
    let temporaryFileUri = null;
    try {
      const user = auth.currentUser;
      if (!user) throw new Error('Please sign in again.');
      const safeFileName = String(docItem.fileName || 'signed-endorsement-letter')
        .replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 160) || 'signed-endorsement-letter';
      const downloadUrl = `${BACKEND_URL}/requirements/${encodeURIComponent(docItem.id)}/download`;
      const authorization = { Authorization: `Bearer ${await user.getIdToken()}` };

      if (Platform.OS === 'web') {
        const response = await fetch(downloadUrl, { headers: authorization });
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          throw new Error(result.error || 'The protected file could not be downloaded.');
        }
        const objectUrl = URL.createObjectURL(await response.blob());
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = safeFileName;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 30_000);
        return;
      }

      let androidDirectoryUri = null;
      if (Platform.OS === 'android') {
        const directoryPermission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
        if (!directoryPermission.granted || !directoryPermission.directoryUri) {
          Alert.alert('Save canceled', 'Choose a folder to save your signed copy.');
          return;
        }
        androidDirectoryUri = directoryPermission.directoryUri;
      }

      if (!FileSystem.cacheDirectory) throw new Error('Device storage is unavailable.');
      temporaryFileUri = `${FileSystem.cacheDirectory}pathway-protected-${Date.now()}-${safeFileName}`;
      const download = await FileSystem.downloadAsync(downloadUrl, temporaryFileUri, { headers: authorization, cache: false });
      if (download.status < 200 || download.status >= 300) {
        const errorText = await FileSystem.readAsStringAsync(download.uri).catch(() => '');
        let errorMessage = 'The protected file could not be downloaded.';
        try { errorMessage = JSON.parse(errorText).error || errorMessage; } catch (_) { /* response was not JSON */ }
        throw new Error(errorMessage);
      }

      const datedFileName = `PATHWAY-${new Date().toISOString().replace(/[:.]/g, '-')}-${safeFileName}`;
      if (Platform.OS === 'ios') {
        if (!FileSystem.documentDirectory) throw new Error('The Files location is unavailable.');
        const pathwayDirectory = `${FileSystem.documentDirectory}PATHWAY/`;
        const directoryInfo = await FileSystem.getInfoAsync(pathwayDirectory);
        if (!directoryInfo.exists) await FileSystem.makeDirectoryAsync(pathwayDirectory, { intermediates: true });
        await FileSystem.moveAsync({ from: download.uri, to: `${pathwayDirectory}${datedFileName}` });
        temporaryFileUri = null;
        Alert.alert('Saved to Files', `Your signed copy is in the PATHWAY app's Documents folder, visible in Files under On My iPhone.`);
      } else if (Platform.OS === 'android') {
        const extensionIndex = safeFileName.lastIndexOf('.');
        const extension = extensionIndex > 0 ? safeFileName.slice(extensionIndex + 1).toLowerCase() : '';
        const mimeTypes = {
          pdf: 'application/pdf',
          doc: 'application/msword',
          docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
        };
        const fullOutputName = datedFileName;
        const outputExtensionIndex = fullOutputName.lastIndexOf('.');
        const outputBaseName = outputExtensionIndex > 0 ? fullOutputName.slice(0, outputExtensionIndex) : fullOutputName;
        const outputUri = await FileSystem.StorageAccessFramework.createFileAsync(
          androidDirectoryUri, outputBaseName, mimeTypes[extension] || 'application/octet-stream',
        );
        await FileSystem.copyAsync({ from: download.uri, to: outputUri });
        Alert.alert('Saved', 'Your signed copy was saved to the folder you selected.');
      } else {
        throw new Error('Saving protected documents is not supported on this device.');
      }
    } catch (error) {
      Alert.alert('Download Error', error.message || 'The protected file could not be downloaded.');
    } finally {
      if (temporaryFileUri) await FileSystem.deleteAsync(temporaryFileUri, { idempotent: true }).catch(() => {});
      setDownloadingId(null);
    }
  };

  const handleOpenRequirement = async (docItem) => {
    if (downloadingId) return;
    if (Platform.OS === 'android') {
      setDownloadingId(docItem.id);
      let temporaryFileUri = null;
      try {
        const user = auth.currentUser;
        if (!user) throw new Error('Please sign in again.');
        if (!FileSystem.cacheDirectory) throw new Error('Device storage is unavailable.');
        const safeFileName = String(docItem.fileName || 'document.pdf')
          .replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 160) || 'document.pdf';
        const extension = safeFileName.split('.').pop().toLowerCase();
        const mimeTypes = {
          pdf: 'application/pdf', doc: 'application/msword',
          docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp',
        };
        temporaryFileUri = `${FileSystem.cacheDirectory}pathway-view-${Date.now()}-${safeFileName}`;
        const download = await FileSystem.downloadAsync(
          `${BACKEND_URL}/requirements/${encodeURIComponent(docItem.id)}/download`,
          temporaryFileUri,
          { headers: { Authorization: `Bearer ${await user.getIdToken()}` }, cache: false },
        );
        if (download.status < 200 || download.status >= 300) {
          throw new Error('This document could not be retrieved. Please try again or contact your coordinator.');
        }
        const contentUri = await FileSystem.getContentUriAsync(download.uri);
        try {
          // Grant only temporary read access; await return before removing the cached copy.
          await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
            data: contentUri, type: mimeTypes[extension] || 'application/octet-stream', flags: 1,
          });
        } catch (_) {
          throw new Error('No compatible file viewer could open this document. Install a PDF or document viewer and try again.');
        }
      } catch (error) {
        Alert.alert('Unable to open file', error.message || 'Please try again.');
      } finally {
        if (temporaryFileUri) await FileSystem.deleteAsync(temporaryFileUri, { idempotent: true }).catch(() => {});
        setDownloadingId(null);
      }
      return;
    }
    if (docItem.cloudinaryDeliveryType === 'authenticated') {
      // Keep private assets behind the existing authenticated delivery flow.
      return handleDownloadProtectedRequirement(docItem);
    }
    try {
      const url = docItem.fileUrl;
      if (typeof url !== 'string' || !/^https:\/\//i.test(url)) {
        throw new Error('This document has no available file link.');
      }
      await Linking.openURL(url);
    } catch (error) {
      Alert.alert('Unable to open file', error.message || 'Please try again.');
    }
  };

  const handlePickAndUpload = async (docItem) => {
    if (readOnlyStep) return;
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/*', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets?.[0]) return;

      const file = result.assets[0];
      if (file.size && file.size > 5 * 1024 * 1024) {
        Alert.alert('File too large', 'Choose a document smaller than 5 MB.');
        return;
      }
      const aiReviewConsent = /\.(pdf|png|jpe?g)$/i.test(file.name || '') && await new Promise(resolve => {
        Alert.alert('Optional automatic AI checks',
          'Allow this file and your profile name/student ID to be sent to Anthropic for document checklist checks? The file may contain personal or sensitive information. AI cannot verify authenticity or approve it. Your coordinator makes the decision. You can upload without AI.',
          [{ text: 'Without AI', style: 'cancel', onPress: () => resolve(false) },
            { text: 'Allow AI checks', onPress: () => resolve(true) }]);
      });
      setUploadingId(docItem.id);
      if (!uid) throw new Error('Please sign in again.');
      const authorization = await requestBackend(`/requirements/${encodeURIComponent(docItem.id)}/upload-signature`);
      const uploaded = await uploadCloudinaryFile(file, authorization);
      const saved = await requestBackend(`/requirements/${encodeURIComponent(docItem.id)}`, {
        method: 'PUT', payload: { status: 'submitted', ...uploaded, fileName: file.name, aiReviewConsent, aiReviewConsentVersion: '1' },
      });

      const liveResult = liveRequirements.current?.[docItem.id];
      const autoReview = liveResult?.submittedAt === saved.submittedAt ? liveResult.autoReview : saved.autoReview;
      setRequirements(previous => previous.map(r =>
        r.id === docItem.id
          ? { ...r, status: 'submitted', fileUrl: saved.fileUrl, fileName: saved.fileName, fileSize: saved.fileSize, submittedAt: saved.submittedAt, autoReview,
            cloudinaryDeliveryType: docItem.id === 'endorsement_letter' ? 'authenticated' : null }
          : r
      ));

      setUploadingId(null);
      playLinkSuccess('Document uploaded');

    } catch (e) {
      setUploadingId(null);
      Alert.alert('Upload Error', e.message || 'The file could not be uploaded. Please try again.');
    }
  };

  const handleDelete = (docItem) => {
    if (readOnlyStep) return;
    Alert.alert(
      'Remove Document',
      `Are you sure you want to remove "${docItem.fileName || docItem.label}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              if (!uid) throw new Error('Please sign in again.');
              await requestBackend(`/requirements/${encodeURIComponent(docItem.id)}`, {
                method: 'PUT', payload: { status: 'not_submitted' },
              });
            } catch (error) {
              Alert.alert('Unable to remove document', error.message || 'Please try again.');
              return;
            }

            const updated = requirements.map(r =>
              r.id === docItem.id
                ? {
                    ...r,
                    status: 'not_submitted',
                    fileUrl: null,
                    fileName: null,
                    fileSize: null,
                    submittedAt: null,
                    cloudinaryDeliveryType: null,
                  }
                : r
            );
            setRequirements(updated);

          },
        },
      ]
    );
  };

  const visibleRequirements = isDocumentHub ? requirements : requirements.filter(item => !item.category || /pre|deploy/i.test(item.category));
  const byPhase = { pre: [], ongoing: [], after: [] };
  requirements.forEach(item => byPhase[phaseOf(item)].push(item));
  const defaultPhase = byPhase.ongoing.length ? 'ongoing' : byPhase.pre.length ? 'pre' : 'after';
  const activePhase = phase || defaultPhase;
  const listItems = isDocumentHub ? byPhase[activePhase] : visibleRequirements;
  const phaseInfo = key => {
    const req = byPhase[key].filter(i => i.required !== false);
    const left = req.filter(i => !['submitted', 'approved'].includes(i.status)).length;
    const allApproved = req.length > 0 && req.every(i => i.status === 'approved');
    return { left, allApproved, empty: byPhase[key].length === 0 };
  };
  const needsAttention = isDocumentHub ? requirements.filter(i => ['rejected', 'needs_revision'].includes(i.status)) : [];
  const requiredRequirements = (isDocumentHub ? listItems : visibleRequirements).filter(item => item.required !== false);
  const preRequired = visibleRequirements.filter(item => item.required !== false);
  const canContinueToAssignment = preRequired.length > 0 && preRequired.every(item => ['submitted', 'approved'].includes(item.status));
  const requiredCount = requiredRequirements.length;
  const approvedCount = requiredRequirements.filter(item => item.status === 'approved').length;
  const inReviewCount = requiredRequirements.filter(item => item.status === 'submitted').length;
  const receivedCount = approvedCount + inReviewCount;
  const progressPercent = requiredCount ? Math.round((receivedCount / requiredCount) * 100) : 0;

  if (loggingOut) {
    return <StudentLogoutScreen />;
  }

  if (loading) {
    return <StudentScreenSkeleton variant={isDocumentHub ? 'documents' : 'requirements'} />;
  }

  return (
    <View style={styles.container}>
      <StudentSurface tone="page" />
      <StatusBar barStyle="dark-content" backgroundColor="#FFF" />

      {isDocumentHub ? (
        <SafeAreaView edges={['top', 'left', 'right']} style={{ backgroundColor: COLORS.surface }}>
        <View style={styles.documentHubTopBar}>
          <TouchableOpacity style={styles.iconButton} onPress={() => navigation.goBack()} accessibilityRole="button" accessibilityLabel="Back to dashboard">
            <ChevronLeftIcon size={22} color={COLORS.primary} />
          </TouchableOpacity>
          <Text style={styles.documentsTitle}>Requirements</Text>
          <View style={{ width: 42 }} />
        </View>
        </SafeAreaView>
      ) : <PreDeploymentTopBar
        onMenuPress={() => setShowMenuDrawer(true)}
        onNotificationsPress={() => setShowNotifications(true)}
      />}

      <ScrollView
        onRefresh={uploadingId ? undefined : fetchRequirements}
        skeletonVariant={isDocumentHub ? 'documents' : 'requirements'}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: contentPadding,
            maxWidth: isWideScreen ? 680 : undefined,
            width: '100%',
            alignSelf: 'center',
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Page introduction */}
        <View style={[styles.headerSection, isNarrowScreen && styles.headerSectionNarrow, styles.documentHubIntro, !isDocumentHub && styles.submissionIntro]}>
          <StudentSurface waves /><Image source={require('../assets/pathway-guide-books.png')} style={styles.documentHubGuide} resizeMode="contain" accessible={false} />
          <View style={styles.headerMetaRow}>
            <Text style={styles.subPipelineLabel}>{isDocumentHub ? 'YOUR RECORDS' : 'PRE-DEPLOYMENT'}</Text>
          </View>
          <Text style={[styles.screenHeading, isNarrowScreen && styles.screenHeadingNarrow, styles.documentHubHeading]}>{isDocumentHub ? 'Your requirements' : 'Document submission'}</Text>
          <Text style={styles.headerDescription}>{isDocumentHub ? 'Documents for every stage of your OJT.' : 'Upload your required documents.'}</Text>
        </View>

        {!isDocumentHub && <PreDeploymentStepper
          activeStep={1}
          reachedStep={reachedStep}
          onStepPress={step => {
            if (step === 1) setActiveStep(1);
            if (step === 2) navigation.navigate('Company', { readOnlyStep: 2 < reachedStep, reachedStep });
            if (step === 3) navigation.navigate('Review', { readOnlyStep: 3 < reachedStep, reachedStep });
            if (step === 4) navigation.navigate('Approval', { readOnlyStep: 4 < reachedStep, reachedStep });
          }}
        />}
        {readOnlyStep && <Text style={{ color: '#526174', fontSize: 14, marginBottom: 16 }}>Completed step — view only. Return to your current step to continue.</Text>}

        {activeStep === 1 && isDocumentHub && <>
          {needsAttention.length > 0 && (
            <TouchableOpacity activeOpacity={0.85} style={styles.attention} onPress={() => { const d = needsAttention[0]; setPhase(phaseOf(d)); setExpandedRequirementId(d.id); }} accessibilityRole="button">
              <View style={styles.attentionDot} />
              <View style={{ flex: 1 }}>
                <Text style={styles.attentionTitle}>{needsAttention.length === 1 ? '1 document needs changes' : `${needsAttention.length} documents need changes`}</Text>
                <Text style={styles.attentionSub} numberOfLines={1}>{needsAttention.map(d => d.label).join(' · ')}</Text>
              </View>
              <ChevronRightIcon size={16} color={COLORS.dangerDark} />
            </TouchableOpacity>
          )}
          <View style={styles.segment} accessibilityRole="tablist">
            {PHASES.map(ph => {
              const info = phaseInfo(ph.key), on = activePhase === ph.key;
              return (
                <TouchableOpacity key={ph.key} activeOpacity={0.85} onPress={() => { setPhase(ph.key); setExpandedRequirementId(null); }} accessibilityRole="tab" accessibilityState={{ selected: on }}
                  accessibilityLabel={`${ph.label}${info.empty ? ', no documents' : info.allApproved ? ', all approved' : info.left ? `, ${info.left} to submit` : ''}`}
                  style={[styles.segmentTab, on && styles.segmentTabOn]}>
                  <Text style={[styles.segmentText, on && styles.segmentTextOn]} numberOfLines={1}>{ph.label}</Text>
                  {!info.empty && (info.allApproved
                    ? <CheckCircleIcon size={13} color={COLORS.successDark} />
                    : info.left ? <View style={[styles.segmentCount, on && styles.segmentCountOn]}><Text style={[styles.segmentCountText, on && { color: COLORS.primary }]}>{info.left}</Text></View> : null)}
                </TouchableOpacity>
              );
            })}
          </View>
        </>}

        {activeStep === 1 && <>
          <View style={[styles.checklistCard, isDocumentHub && styles.documentHubChecklist, { overflow: 'hidden' }]}>
            <StudentSurface />
            <View style={styles.checklistTopRow}>
              <View style={styles.checklistIcon}>
                <FileIcon size={18} color={COLORS.primary} />
              </View>
              <View style={styles.checklistCopy}>
                <Text style={styles.checklistTitle}>{isDocumentHub ? PHASES.find(x => x.key === activePhase).title : 'Required documents'}</Text>
                <Text style={styles.checklistSubtitle}>{receivedCount} of {requiredCount} received</Text>
              </View>
              {requiredCount > 0 && approvedCount === requiredCount
                ? <View style={styles.completePill}><CheckCircleIcon size={14} color={COLORS.successDark} /><Text style={styles.completePillText}>Complete</Text></View>
                : <View style={styles.progressValuePill}><Text style={styles.checklistPercent}>{progressPercent}%</Text></View>}
            </View>
            <View
              style={styles.progressTrack}
              accessibilityRole="progressbar"
              accessibilityLabel="Required documents received"
              accessibilityValue={{ min: 0, max: 100, now: progressPercent }}
            >
              <View style={[styles.progressFill, { width: `${progressPercent}%` }, requiredCount > 0 && approvedCount === requiredCount && { backgroundColor: '#10B981' }]} />
            </View>
          <Text style={styles.checklistFootnote}>
              {requiredCount === 0
                ? (isDocumentHub ? 'No documents in this phase.' : 'No requirements assigned.')
                : isDocumentHub && activePhase === 'after' && receivedCount === 0
                  ? 'Submit these near the end of your OJT.'
                : approvedCount === requiredCount
                  ? 'All required documents approved.'
                : receivedCount === requiredCount
                  ? 'Your documents are under review.'
                  : `${approvedCount} approved${inReviewCount ? ` · ${inReviewCount} in review` : ''} · ${Math.max(requiredCount - receivedCount, 0)} to submit`}
            </Text>
          </View>

        <View style={styles.documentsHeading}>
            <View>
              <Text style={styles.documentsTitle}>Your documents</Text>
              <Text style={styles.documentsSubtitle}>Select a document to upload or check its status.</Text>
            </View>
            <Text style={styles.documentsCount}>{listItems.length} items</Text>
          </View>
        </>}

        {activeStep === 1 && <>
        {/* ── Document List Cards (Figure 39) ── */}
        <View style={styles.docsList}>
          {listItems.map((docItem) => {
            const isUploading = uploadingId === docItem.id;
            const isApproved = docItem.status === 'approved';
            const isRejected = docItem.status === 'rejected' || docItem.status === 'needs_revision';
            const isSubmitted = docItem.status === 'submitted' || isApproved || isRejected;
            const isNotSubmitted = !isSubmitted;
            const isExpanded = expandedRequirementId === docItem.id;
            const headerDescription = isRejected
              ? 'An updated file is needed'
              : isApproved
                ? (docItem.fileName || 'Approved by your coordinator')
                : isSubmitted
                  ? (docItem.fileName || 'Waiting for coordinator review')
                  : docItem.fileTypeHint;

            return (
              <TouchableOpacity
                key={docItem.id}
                style={[styles.docCard, isNarrowScreen && styles.docCardNarrow, isExpanded && styles.docCardExpanded]}
                onPress={() => setExpandedRequirementId(current => current === docItem.id ? null : docItem.id)}
                activeOpacity={0.92}
                accessibilityRole="button"
                accessibilityState={{ expanded: isExpanded }}
                accessibilityLabel={`${docItem.label}. ${isApproved ? 'Approved' : isRejected ? 'Action needed' : isSubmitted ? 'In review' : 'Required'}. ${isExpanded ? 'Tap to collapse.' : 'Tap to expand.'}`}
              >
                {/* Card Title & Status Badge Header */}
                
                <View style={[styles.docHeaderRow, isExpanded && styles.docHeaderExpanded]}>
                  <View style={[
                    styles.docStatusIcon,
                    isApproved && styles.docStatusIconApproved,
                    isRejected && styles.docStatusIconIssue,
                    docItem.status === 'submitted' && styles.docStatusIconReview,
                  ]}>
                    {isApproved
                      ? <CheckCircleIcon size={18} color={COLORS.successDark} />
                      : isRejected
                        ? <AlertCircleIcon size={18} color={COLORS.dangerDark} />
                        : <FileIcon size={18} color={COLORS.primary} />}
                  </View>

                  <View style={styles.docHeaderCopy}>
                    <Text style={styles.docTitle} numberOfLines={2}>{docItem.label}</Text>
                    {(() => {
                      const st = isApproved ? ['#10B981', COLORS.successDark, 'Approved']
                        : isRejected ? ['#DC2626', COLORS.dangerDark, 'Needs changes']
                        : docItem.status === 'submitted' ? ['#F59E0B', '#B45309', ['queued', 'checking'].includes(docItem.autoReview?.status) ? 'AI checking' : 'In review']
                        : ['#A3AFC0', COLORS.textMuted, docItem.required === false ? 'Optional' : 'Not submitted'];
                      return <View style={styles.docStatusLine}><View style={[styles.docStatusDot, { backgroundColor: st[0] }]} /><Text style={[styles.docStatusWord, { color: st[1] }]}>{st[2]}</Text></View>;
                    })()}
                    <Text style={styles.docSubtitle} numberOfLines={1}>{headerDescription}</Text>
                  </View>

                  {isNotSubmitted && !isExpanded && (
                    <View style={styles.uploadPill}><Text style={styles.uploadPillText}>Upload</Text></View>
                  )}

                  {false && isApproved && (
                    <View style={styles.verifiedBadge}>
                      <CheckCircleIcon size={13} color={COLORS.successDark} />
                      <Text style={styles.verifiedBadgeText}>Approved</Text>
                    </View>
                  )}

                  {false && docItem.status === 'submitted' && (
                    <View style={styles.pendingBadge}>
                      <Text style={styles.pendingBadgeIcon}>•</Text>
                      <Text style={styles.pendingBadgeText}>{['queued', 'checking'].includes(docItem.autoReview?.status) ? 'AI checking' : 'In review'}</Text>
                    </View>
                  )}

                  {false && isRejected && (
                    <View style={styles.issueBadge}>
                      <AlertCircleIcon size={12} color={COLORS.danger} />
                      <Text style={styles.issueBadgeText}>{docItem.status === 'needs_revision' ? 'Needs update' : 'Resubmit'}</Text>
                    </View>
                  )}

                  {false && isNotSubmitted && (
                    <View style={styles.requiredBadge}>
                      <Text style={styles.requiredBadgeDot}>!</Text>
                      <Text style={styles.requiredBadgeText}>{docItem.required === false ? 'Optional' : 'Required'}</Text>
                    </View>
                  )}

                  {!(isNotSubmitted && !isExpanded) && <ChevronIcon size={16} color={COLORS.textMuted} expanded={isExpanded} />}
                </View>

                {isExpanded && docItem.status === 'submitted' && (
                  <View style={styles.aiStudentBox}>
                    <Text style={styles.aiStudentTitle}>Under review</Text>
                    <Text style={styles.aiStudentSub}>Your coordinator will review this document. You'll be notified once it's approved or if changes are needed.</Text>
                  </View>
                )}

                {expandedRequirementId === docItem.id && isUploading && (
                  <View style={styles.uploadingBox}>
                    <ActivityIndicator size="small" color={COLORS.secondary} />
                    <Text style={styles.uploadingText}>Uploading...</Text>
                  </View>
                )}

                {/* ── State 2: Uploaded and awaiting coordinator review ── */}
                {expandedRequirementId === docItem.id && !isUploading && isSubmitted && (
                  <>
                    <View style={[styles.uploadedFileRow, isRejected && styles.uploadedFileRowIssue]}>
                      <TouchableOpacity
                        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
                        onPress={event => { event.stopPropagation(); if (docItem.viaLink) { Linking.openURL(docItem.submissionLink).catch(() => {}); } else { handleOpenRequirement(docItem); } }}
                        disabled={Boolean(downloadingId)}
                        accessibilityRole="button"
                        accessibilityLabel={`Open ${docItem.fileName || docItem.label}`}
                        activeOpacity={0.75}
                      >
                      <View style={styles.fileIconContainer}>
                        <FileIcon size={22} color={COLORS.primary} />
                      </View>
                      <View style={styles.fileDetails}>
                        <Text style={styles.fileNameText} numberOfLines={1}>
                          {docItem.viaLink ? 'Submitted through link' : (docItem.fileName || docItem.label)}
                        </Text>
                        <Text style={styles.fileMetaText}>
                          {[docItem.fileSize, docItem.submittedAt && `${docItem.viaLink ? 'Marked submitted' : 'Uploaded'} ${new Date(docItem.submittedAt).toLocaleDateString('en-PH')}`].filter(Boolean).join(' · ') || 'File received'}
                        </Text>
                      </View>
                      </TouchableOpacity>
                      {canEditItem(docItem) && docItem.status !== 'approved' && <TouchableOpacity
                        style={styles.trashAction}
                        disabled={readOnlyStep} onPress={event => { event.stopPropagation(); handleDelete(docItem); }}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        activeOpacity={0.7}
                      >
                        <TrashIcon size={18} color="#94A3B8" />
                      </TouchableOpacity>}
                    </View>
                    {docItem.cloudinaryDeliveryType === 'authenticated' && Platform.OS === 'web' && (
                      <TouchableOpacity
                        style={[styles.resubmitButton, downloadingId === docItem.id && styles.downloadButtonDisabled]}
                        onPress={() => handleDownloadProtectedRequirement(docItem)}
                        disabled={downloadingId === docItem.id}
                        activeOpacity={0.75}
                        accessibilityRole="button"
                        accessibilityLabel={`Download your protected ${docItem.label}`}
                      >
                        <FileIcon size={15} color={COLORS.secondary} />
                        <Text style={styles.resubmitButtonText}>
                          {downloadingId === docItem.id ? 'Preparing download…' : 'Download my signed copy'}
                        </Text>
                      </TouchableOpacity>
                    )}
                    {docItem.cloudinaryDeliveryType === 'authenticated' && Platform.OS !== 'web' && (
                      <TouchableOpacity
                        style={[styles.resubmitButton, downloadingId === docItem.id && styles.downloadButtonDisabled]}
                        onPress={() => handleDownloadProtectedRequirement(docItem)}
                        disabled={downloadingId === docItem.id}
                        activeOpacity={0.75}
                        accessibilityRole="button"
                        accessibilityLabel={`Save your protected ${docItem.label} to this device`}
                      >
                        <FileIcon size={15} color={COLORS.secondary} />
                        <Text style={styles.resubmitButtonText}>
                          {downloadingId === docItem.id ? 'Saving signed copy…' : 'Save signed copy to device'}
                        </Text>
                      </TouchableOpacity>
                    )}
                    {isRejected && canEditItem(docItem) && (
                      <TouchableOpacity
                        style={styles.resubmitButton}
                        disabled={readOnlyStep} onPress={() => (docItem.submissionLink ? Linking.openURL(docItem.submissionLink) : handlePickAndUpload(docItem))}
                        activeOpacity={0.75}
                      >
                        <RefreshIcon size={16} color={COLORS.secondary} />
                        <Text style={styles.resubmitButtonText}>{docItem.submissionLink ? 'Open link to resubmit' : 'Upload Replacement'}</Text>
                      </TouchableOpacity>
                    )}
                  </>
                )}

                {/* ── State 3: Awaiting Upload ── */}
                {expandedRequirementId === docItem.id && !isUploading && isNotSubmitted && canEditItem(docItem) && (
                  <>
                    {docItem.submissionLink ? (
                      <View style={styles.linkBox}>
                        <Text style={styles.linkTitle}>Submit through your coordinator's link</Text>
                        <Text style={styles.linkHint}>1. Open the link and upload your file there.{'\n'}2. Come back and tap "I've submitted it".</Text>
                        <TouchableOpacity style={styles.linkPrimary} onPress={() => Linking.openURL(docItem.submissionLink).catch(() => Alert.alert('Could not open link'))} activeOpacity={0.8}>
                          <Text style={styles.linkPrimaryText}>Open submission link</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.linkSecondary, (readOnlyStep || linkSubmitting === docItem.id) && { opacity: 0.5 }]} disabled={readOnlyStep || linkSubmitting === docItem.id} onPress={() => handleLinkSubmitted(docItem)} activeOpacity={0.8}>
                          <Text style={styles.linkSecondaryText}>{linkSubmitting === docItem.id ? 'Saving…' : "I've submitted it"}</Text>
                        </TouchableOpacity>
                      </View>
                    ) : (
                    <TouchableOpacity
                      style={styles.dropzoneContainer}
                      onPress={() => handlePickAndUpload(docItem)}
                      activeOpacity={0.75}
                    >
                      <UploadCloudIcon size={32} color={COLORS.secondary} />
                      <Text style={styles.dropzoneMainText}>
                        Submit a file
                      </Text>
                      <Text style={styles.dropzoneHintText}>
                        Tap to choose a document • {docItem.fileTypeHint}
                      </Text>
                    </TouchableOpacity>
                    )}

                    <View style={styles.awaitingBadge}>
                      <Text style={styles.awaitingBadgeIcon}>•</Text>
                      <Text style={styles.awaitingBadgeText}>Not submitted</Text>
                    </View>
                  </>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Footer Navigation / Submit Button ── */}
        {!isDocumentHub && <View style={styles.footerSection}>
          <View style={styles.nextCard}>
            <View style={styles.nextIcon}><BuildingIcon size={20} color={canContinueToAssignment ? COLORS.primary : COLORS.textMuted} /></View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.nextEyebrow}>NEXT STEP</Text>
              <Text style={styles.nextTitle}>Company placement</Text>
              <Text style={styles.nextBody}>{canContinueToAssignment ? 'Wait for your coordinator to assign a company, or send an optional placement request.' : 'Submit all required documents to unlock this step.'}</Text>
            </View>
          </View>
          <MotionTouchableOpacity
            style={[styles.continueButton, isNarrowScreen && styles.continueButtonNarrow]}
            onPress={() => {
              if (!canContinueToAssignment) {
                const missing = requiredRequirements.filter(item => !['submitted', 'approved'].includes(item.status)).map(item => item.label || item.name || item.title).filter(Boolean);
                Alert.alert('Complete the required documents first', `You can continue to company assignment once every required document is submitted.${missing.length ? `\n\nStill needed (${missing.length}): ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? `, and ${missing.length - 4} more` : ''}.` : ''}`, [{ text: 'Got it' }]);
                return;
              }
              navigation.navigate('Company', readOnlyStep ? { readOnlyStep: 2 < reachedStep, reachedStep } : { readOnlyStep: false }); }}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel="Continue to company assignment"
          >
            <Text style={[styles.continueButtonText, isNarrowScreen && styles.continueButtonTextNarrow]}>Continue to company assignment</Text>
          </MotionTouchableOpacity>
        </View>}
        </>}

        {activeStep === 3 && <View style={styles.comingSoonCard}><AlertCircleIcon size={30} color={COLORS.secondary} /><Text style={styles.comingSoonTitle}>Review step coming soon</Text><Text style={styles.comingSoonText}>The review interface will be added after the company placement workflow is complete.</Text></View>}
        {activeStep === 4 && <View style={styles.comingSoonCard}><CheckCircleIcon size={30} color={COLORS.secondary} /><Text style={styles.comingSoonTitle}>Approval step coming soon</Text><Text style={styles.comingSoonText}>The approval interface is not available yet. Your coordinator will continue reviewing your submitted records.</Text></View>}
      </ScrollView>

      <PreDeploymentNotificationsSheet
        visible={showNotifications}
        onClose={() => setShowNotifications(false)}
      />

      <PreDeploymentDrawer
        onMessage={() => navigation.navigate('Notifications', { initialTab: 'messages', openCoordinatorChat: true })}
        reachedStep={reachedStep}
        visible={showMenuDrawer}
        activeRoute="Requirements"
        onClose={() => setShowMenuDrawer(false)}
        onNavigate={(route, params) => navigation.replace(route, params)}
        onSignOut={handleLogout}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  aiStudentBox: { marginTop: 8, padding: 12, borderRadius: 12, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0' },
  aiStudentTitle: { fontSize: 13, fontWeight: '700', color: '#0F172A' },
  aiStudentSub: { marginTop: 6, fontSize: 12.5, color: '#475569' },
  aiStudentIssue: { marginTop: 4, fontSize: 12.5, lineHeight: 18, color: '#92400E' },
  aiStudentHint: { marginTop: 8, fontSize: 11.5, color: '#64748B' },
  documentHubIntro: { minHeight: 135, justifyContent: 'center', paddingRight: 128, marginBottom: 12, overflow: 'hidden', borderRadius: 22 },
  submissionIntro: { borderRadius: 22, paddingLeft: 18, paddingVertical: 18, minHeight: 160, marginBottom: 16 },
  documentHubGuide: { position: 'absolute', width: 156, height: 130, right: -4, bottom: -1 },
  documentHubHeading: { fontSize: 24, lineHeight: 30, fontWeight: '600' },
  documentHubChecklist: { marginTop: -10 },
  documentHubTopBar: {
    height: 64,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFF',
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },

  /* Top Navigation Bar */
  topBar: {
    height: Platform.OS === 'ios' ? 94 : 68,
    paddingTop: Platform.OS === 'ios' ? 44 : 8,
    paddingHorizontal: 18,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    zIndex: 2,
  },
  topBarNarrow: {
    paddingHorizontal: 14,
  },
  topBarLead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primarySubtle,
    borderWidth: 1,
    borderColor: '#E6EEF9',
    zIndex: 1,
  },
  brandLockup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: COLORS.primary,
    letterSpacing: 2.2,
  },
  brandTitleNarrow: {
    fontSize: 15,
    letterSpacing: 1.7,
  },

  scrollContent: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 100,
  },

  /* Header Section */
  headerSection: {
    marginBottom: 16,
  },
  headerSectionNarrow: {
    marginBottom: 14,
  },
  headerMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  subPipelineLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.secondary,
    letterSpacing: 1.05,
  },
  stageBadge: {
    backgroundColor: '#EAF2FF',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  stageBadgeText: {
    color: COLORS.primaryDark,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  screenHeading: {
    fontSize: 25,
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: -0.5,
  },
  screenHeadingNarrow: {
    fontSize: 22,
  },
  headerDescription: {
    fontSize: 13,
    lineHeight: 18,
    color: COLORS.textMuted,
    marginTop: 4,
  },

  /* ── Four-Step Stepper (Figure 39) ── */
  stepperContainer: {
    marginBottom: 16,
    position: 'relative',
    paddingHorizontal: 10,
    paddingTop: 12,
    paddingBottom: 10,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    backgroundColor: COLORS.surface,
    ...SHADOWS.soft,
  },
  stepTrack: {
    position: 'absolute',
    top: 27,
    left: '12%',
    right: '12%',
    height: 2,
    backgroundColor: '#E5EAF2',
    borderRadius: 2,
  },
  stepTrackLine: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 2,
  },
  stepperRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  stepItem: {
    alignItems: 'center',
    width: 76,
  },
  stepCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
    backgroundColor: '#FFFFFF',
  },
  stepCircleActive: {
    borderWidth: 0,
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  stepNumberActive: {
    fontSize: 14,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  stepLabelActive: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.primary,
    textAlign: 'center',
  },
  stepCircleInactive: {
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: '#FFFFFF',
  },
  stepNumberInactive: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
  },
  stepLabelInactive: {
    fontSize: 10,
    fontWeight: '600',
    color: COLORS.textMuted,
    textAlign: 'center',
  },
  stepLabelNarrow: {
    fontSize: 10,
  },

  optionalSection: { marginTop: 28 },
  optionalBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: '#F1F5F9', marginRight: 6 },
  optionalBadgeText: { color: '#64748B', fontSize: 12, fontWeight: '700' },
  driveBody: { gap: 8, marginTop: 14 },
  driveLabel: { color: '#172B44', fontSize: 14, fontWeight: '600' },
  driveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  driveInput: { flex: 1, minHeight: 44, borderWidth: 1, borderColor: '#D8DEE8', borderRadius: 12, paddingHorizontal: 12, fontSize: 14, color: '#172B44', backgroundColor: '#fff' },
  driveSaveBtn: { height: 44, paddingHorizontal: 18, borderRadius: 12, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  driveSaveText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  driveSavedRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#ECFDF3' },
  driveSavedText: { flex: 1, color: '#166534', fontSize: 13 },
  driveLinkBtn: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
  driveError: { color: '#B42318', fontSize: 12.5 },
  driveHint: { color: '#64748B', fontSize: 12.5 },
  checklistCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: 18,
    padding: 16,
    marginBottom: 22,
    ...SHADOWS.soft,
  },
  checklistTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  checklistIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checklistCopy: {
    flex: 1,
    minWidth: 0,
  },
  checklistTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '700',
  },
  checklistSubtitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  checklistPercent: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: '800',
  },
  progressValuePill: {
    minWidth: 48,
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 6,
    backgroundColor: COLORS.primarySubtle,
    borderRadius: 999,
  },
  progressTrack: {
    height: 8,
    backgroundColor: COLORS.surfaceMuted,
    borderRadius: 5,
    overflow: 'hidden',
    marginTop: 13,
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: 5,
  },
  checklistFootnote: {
    color: COLORS.textMuted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 8,
  },
  documentsHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 12,
  },
  documentsTitle: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontWeight: '800',
  },
  documentsSubtitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  documentsCount: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
    paddingBottom: 2,
  },

  /* ── Document List Cards ── */
  docsList: {
    gap: 10,
  },
  comingSoonCard: {
    backgroundColor: '#FFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', padding: 28,
    alignItems: 'center', marginTop: 8, ...SHADOWS.card,
  },
  comingSoonTitle: { color: COLORS.textPrimary, fontSize: 18, fontWeight: '800', marginTop: 12, textAlign: 'center' },
  comingSoonText: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 8 },
  docCard: {
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: COLORS.surface,
    borderRadius: 15,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.soft,
  },
  docCardExpanded: {
    borderColor: '#C8DDFB',
  },
  docCardNarrow: {
    padding: 12,
    borderRadius: 14,
  },
  docHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  docHeaderExpanded: {
    marginBottom: 14,
  },
  docStatusIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  docStatusIconApproved: {
    backgroundColor: COLORS.successSubtle,
  },
  docStatusIconIssue: {
    backgroundColor: COLORS.dangerSubtle,
  },
  docStatusIconReview: {
    backgroundColor: COLORS.warningSubtle,
  },
  attention: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: '#FDECEC', marginBottom: 12 },
  attentionDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#DC2626' },
  attentionTitle: { fontSize: 14, fontWeight: '700', color: '#991B1B' },
  attentionSub: { fontSize: 12.5, color: '#B91C1C', marginTop: 1 },
  segment: { flexDirection: 'row', padding: 4, borderRadius: 16, backgroundColor: '#EAF0F8', marginBottom: 12, gap: 4 },
  segmentTab: { flex: 1, minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12, paddingHorizontal: 6 },
  segmentTabOn: { backgroundColor: '#FFFFFF' },
  segmentText: { fontSize: 13, fontWeight: '700', color: '#5B6B82' },
  segmentTextOn: { color: COLORS.primary },
  segmentCount: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, backgroundColor: '#D6E2F2', alignItems: 'center', justifyContent: 'center' },
  segmentCountOn: { backgroundColor: '#E3EEFF' },
  segmentCountText: { fontSize: 11, fontWeight: '800', color: '#5B6B82' },
  completePill: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: '#D1FAE5' },
  completePillText: { fontSize: 12.5, fontWeight: '800', color: COLORS.successDark },
  nextCard: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, padding: 14, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3EAF4', marginBottom: 12 },
  nextIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: '#EAF2FF', alignItems: 'center', justifyContent: 'center' },
  nextEyebrow: { fontSize: 10.5, fontWeight: '800', letterSpacing: 1, color: COLORS.primary },
  nextTitle: { fontSize: 15.5, fontWeight: '700', color: '#0A1631', marginTop: 2 },
  nextBody: { fontSize: 13, lineHeight: 19, color: '#526174', marginTop: 3 },
  docStatusLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  docStatusDot: { width: 7, height: 7, borderRadius: 4 },
  docStatusWord: { fontSize: 12.5, fontWeight: '700' },
  uploadPill: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: COLORS.primary },
  uploadPillText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  docHeaderCopy: {
    flex: 1,
    minWidth: 0,
  },
  docTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
  },
  docSubtitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 3,
  },

  /* Badges */
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.successSubtle,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 3,
    flexShrink: 0,
  },
  verifiedBadgeIcon: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.successDark,
  },
  verifiedBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.successDark,
  },

  pendingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warningSubtle,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 3,
    flexShrink: 0,
  },
  pendingBadgeIcon: {
    fontSize: 16,
    lineHeight: 12,
    fontWeight: '900',
    color: '#A16207',
  },
  pendingBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.warningDark,
  },

  issueBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.dangerSubtle,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 3,
    flexShrink: 0,
  },
  issueBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.dangerDark,
  },

  requiredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primarySubtle,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 20,
    gap: 3,
    flexShrink: 0,
  },
  requiredBadgeDot: {
    fontSize: 12,
    fontWeight: '900',
    color: COLORS.primary,
  },
  requiredBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.primary,
  },

  /* Uploading State */
  uploadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 24,
    backgroundColor: '#F0F9FF',
    borderRadius: 12,
    gap: 10,
  },
  uploadingText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.secondary,
  },
  /* Uploaded File Row */
  uploadedFileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#EDF2F7',
    marginBottom: 10,
  },
  uploadedFileRowIssue: {
    backgroundColor: '#FFF5F5',
    borderColor: '#FECACA',
  },
  fileIconContainer: {
    width: 42,
    height: 42,
    borderRadius: 8,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  fileDetails: {
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  fileNameText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 2,
  },
  fileMetaText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  trashAction: {
    padding: 8,
  },
  refreshAction: {
    padding: 8,
  },

  resubmitButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    gap: 6,
  },
  resubmitButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.secondary,
  },
  downloadButtonDisabled: {
    opacity: 0.55,
  },

  /* Dropzone Container */
  successOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(21,33,58,0.25)', alignItems: 'center', justifyContent: 'center' },
  successCard: { width: 260, paddingVertical: 28, paddingHorizontal: 20, borderRadius: 20, backgroundColor: '#fff', alignItems: 'center' },
  successCharacter: { width: 130, height: 130 },
  successBadge: { marginTop: -18, width: 30, height: 30, borderRadius: 15, backgroundColor: '#1f7a4d', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#fff' },
  successCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: '#1f7a4d', alignItems: 'center', justifyContent: 'center' },
  successTitle: { marginTop: 14, fontSize: 17, fontWeight: '700', color: '#15213a' },
  successText: { marginTop: 4, fontSize: 13, color: '#465066', textAlign: 'center' },
  linkBox: { marginTop: 14, padding: 16, borderRadius: 14, backgroundColor: '#f5f8fe', borderWidth: 1, borderColor: '#dce7fb' },
  linkTitle: { fontSize: 15, fontWeight: '700', color: '#15213a' },
  linkHint: { marginTop: 6, fontSize: 13, lineHeight: 20, color: '#465066' },
  linkPrimary: { marginTop: 14, height: 46, borderRadius: 12, backgroundColor: '#0b5fd3', alignItems: 'center', justifyContent: 'center' },
  linkPrimaryText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  linkSecondary: { marginTop: 10, height: 46, borderRadius: 12, backgroundColor: '#fff', borderWidth: 1, borderColor: '#c9dafa', alignItems: 'center', justifyContent: 'center' },
  linkSecondaryText: { color: '#0b5fd3', fontSize: 15, fontWeight: '700' },
  dropzoneContainer: {
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    borderStyle: 'dashed',
    borderRadius: 14,
    backgroundColor: '#FAFCFF',
    paddingVertical: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  dropzoneMainText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: 8,
  },
  dropzoneHintText: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },

  /* Awaiting Upload status */
  awaitingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 4,
  },
  awaitingBadgeIcon: {
    fontSize: 11,
  },
  awaitingBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },

  /* Footer & Continue */
  footerSection: {
    marginTop: 24,
    marginBottom: 20,
  },
  continueButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.card,
  },
  continueButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  continueButtonNarrow: {
    paddingVertical: 14,
  },
  continueButtonTextNarrow: {
    fontSize: 14,
  },

});
