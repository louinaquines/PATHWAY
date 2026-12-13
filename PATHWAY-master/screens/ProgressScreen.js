// screens/ProgressScreen.js
import React, { useEffect, useState } from 'react';
import {
  View,
  StyleSheet,
  StatusBar,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { doc, getDoc, getDocs, collection, query, orderBy } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';
import { studentHours } from '../services/studentHours';
import { requestBackend } from '../services/backendApi';
import { COLORS, SHADOWS, RADIUS } from '../theme';
import { AppText as Text } from '../components/AppText';
import { MotionTouchableOpacity } from '../components/Motion';
import GuideFace from '../components/GuideFace';
import { progressSummary } from '../services/screenSummary';
import StudentScreenSkeleton from '../components/StudentScreenSkeleton';
import ScrollView from '../components/RefreshableScrollView';
import StudentSurface from '../components/StudentSurface';
import EvaluationCard from '../components/EvaluationCard';
import HoursTrack from '../components/HoursTrack';
import { AttendanceGrid, ClearanceRings, DocShelf, PlacementLine, Section, WeekStrip } from '../components/ProgressSections';
import {
  ChevronLeftIcon,
  ClockIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  CalendarIcon,
  FileIcon,
  BuildingIcon,
  ProgressIcon,
} from '../components/Icons';

export default function ProgressScreen({ navigation, route }) {
  const [evalRefresh, setEvalRefresh] = useState(0);
  const [openEvaluation, setOpenEvaluation] = useState(route?.params?.openEvaluation === true);
  const [student, setStudent] = useState(null);
  const [attendance, setAttendance] = useState([]);
  const [logbook, setLogbook] = useState([]);
  const [loading, setLoading] = useState(true);
  const [risk, setRisk] = useState(null);
  useEffect(() => {
    let on = true;
    const load = () => requestBackend('/student/attendance-risk', { method: 'GET', timeoutMs: 60000 });
    load().catch(() => new Promise(resolve => setTimeout(resolve, 3000)).then(load))
      .then(result => { if (on) setRisk(result || {}); })
      .catch(() => { if (on) setRisk({}); });
    return () => { on = false; };
  }, []);

  const uid = auth.currentUser.uid;

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    setLoading(true);
    setEvalRefresh(n => n + 1);
    try {
      const [userSnap, attSnap, logSnap] = await Promise.all([
        getDoc(doc(db, 'users', uid)),
        getDocs(query(collection(db, 'users', uid, 'attendance'), orderBy('date', 'desc'))),
        getDocs(query(collection(db, 'users', uid, 'logbook'), orderBy('createdAt', 'desc'))),
      ]);
      setStudent(userSnap.data());
      setAttendance(attSnap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLogbook(logSnap.docs.map(d => ({ id: d.id, ...d.data() })));
    } catch (e) {
      console.error('Fetch progress data error:', e);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <StudentScreenSkeleton variant="progress" />;
  }

  const { rendered: hoursRendered, required: hoursRequired } = studentHours(student);
  const progress = Math.min(hoursRendered / hoursRequired, 1);
  const hoursRemaining = Math.max(hoursRequired - hoursRendered, 0);
  // Same rule-based summary as the dashboard Progress tab, so the face always matches.
  const progressBubble = progressSummary({ metrics: { remaining: hoursRemaining, progress, required: hoursRequired }, risk });

  const reqEntries = Object.values(student?.requirements || {});
  const reqTotal = reqEntries.length;
  const reqApproved = reqEntries.filter(r => r?.status === 'approved').length;
  const totalDays = attendance.length;
  const verifiedDays = attendance.filter(a => a.status === 'verified').length;
  const pendingDays = attendance.filter(a => a.status === 'pending').length;

  const totalEntries = logbook.length;
  const approvedEntries = logbook.filter(l => l.status === 'approved').length;
  const pendingEntries = logbook.filter(l => l.status === 'pending').length;
  const rejectedEntries = logbook.filter(l => l.status === 'rejected').length;

  const reqStatus = student?.requirementsStatus || 'not_submitted';
  const clearanceReady = Boolean(student?.accountApproved && reqStatus === 'approved' && hoursRendered >= hoursRequired);
  const clearanceComplete = student?.clearanceStatus === 'cleared';

  const REQ_STATUS_CONFIG = {
    not_submitted: {
      bg: COLORS.borderLight,
      text: COLORS.textMuted,
      label: 'Not Submitted',
      icon: AlertCircleIcon,
    },
    pending: {
      bg: COLORS.warningLight,
      text: COLORS.warningDark,
      label: 'Under Review',
      icon: ClockIcon,
    },
    approved: {
      bg: COLORS.successLight,
      text: COLORS.successDark,
      label: 'Approved',
      icon: CheckCircleIcon,
    },
  };

  const currentReqConfig = REQ_STATUS_CONFIG[reqStatus] || REQ_STATUS_CONFIG.not_submitted;

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom', 'left', 'right']}>
      <StudentSurface tone="page" />
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.surface} />

      {/* Modern Top Header */}
      <View style={styles.header}>
        <MotionTouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          activeOpacity={0.7}
          accessibilityLabel="Go back"
        >
          <ChevronLeftIcon size={22} color={COLORS.primaryDark} />
        </MotionTouchableOpacity>
        <View style={styles.headerCaption}><ProgressIcon size={18} color={COLORS.primary} /><Text style={styles.headerTitle}>OJT Progress</Text></View>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView onRefresh={fetchAll} skeletonVariant="progress" contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.intro}>
          <StudentSurface waves />
          <View style={styles.introCopy}><Text style={styles.introTitle}>OJT Progress</Text><Text style={styles.introSubtitle}>Check your hours, requirements, and overall training progress.</Text></View>
          <GuideFace mood={progressBubble.mood} style={styles.introGuide} />
        </View>
        <ClearanceRings
          docs={{ value: reqTotal ? reqApproved / reqTotal : 0, done: reqStatus === 'approved', sub: reqTotal ? `${reqApproved} of ${reqTotal}` : 'None yet' }}
          hours={{ value: progress, done: hoursRemaining <= 0, sub: `${Math.round(hoursRendered)} of ${hoursRequired}` }}
          cleared={clearanceComplete}
        />

        <Section title="Total hours" meta={`${Math.round(progress * 100)}% complete`}>
          <HoursTrack rendered={hoursRendered} required={hoursRequired} percent={Math.round(progress * 100)} />
          <Text style={styles.toGo}>{hoursRemaining > 0 ? `${hoursRemaining.toFixed(1)} hrs to go` : 'All required hours done'}</Text>
        </Section>

        <AttendanceGrid attendance={attendance} onPress={() => navigation.navigate('LogToday')} />
        <WeekStrip logbook={logbook} onPress={() => navigation.navigate('Logbook')} />
        <DocShelf requirements={student?.requirements || {}} onPress={() => navigation.navigate('StudentRequirements')} />

        <EvaluationCard refreshKey={evalRefresh} openOnLoad={openEvaluation} onOpened={() => { setOpenEvaluation(false); navigation.setParams?.({ openEvaluation: undefined }); }} />

        <PlacementLine company={student?.company} department={student?.department} status={student?.status || 'Active'} onPress={() => navigation.navigate('PlacementDetails')} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  toGo: { color: COLORS.textSecondary, fontSize: 13.5, fontVariant: ['tabular-nums'] },
  headerCaption: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  intro: { minHeight: 110, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', marginBottom: -12 },
  introCopy: { flex: 1, minWidth: 0, paddingBottom: 12 },
  introTitle: { fontSize: 24, lineHeight: 30, fontWeight: '600', color: '#0A1631' },
  introSubtitle: { fontSize: 12, lineHeight: 17, color: COLORS.textMuted, maxWidth: 230, marginTop: 4 },
  introGuide: { width: 125, height: 118, alignSelf: 'flex-end' },
  clearanceGuide: { position: 'absolute', right: -4, bottom: -1, width: 100, aspectRatio: 1374 / 1145, opacity: 0.95 },
  hoursCaption: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    backgroundColor: COLORS.surface,
    paddingTop: 12,
    paddingBottom: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.secondaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  scroll: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
    padding: 18,
    paddingBottom: 24,
  },
  // Hours card
  hoursCard: {
    overflow: 'hidden',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  hoursTitle: {
    color: COLORS.primaryDark,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 0,
  },
  hoursRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    marginBottom: 16,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  hoursStat: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
  },
  hoursNum: { fontVariant: ['tabular-nums'],
    fontSize: 22,
    fontWeight: '800',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  hoursLabel: {
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 4,
    fontWeight: '600',
  },
  hoursDivider: {
    width: 1,
    height: 34,
    backgroundColor: COLORS.border,
  },
  progressBg: {
    height: 9,
    backgroundColor: COLORS.secondaryLight,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.full,
  },
  progressMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
  },
  progressSub: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  progressPct: {
    fontSize: 12,
    color: COLORS.primaryDark,
    fontWeight: '700',
  },
  // Clearance card
  clearanceCard: {
    overflow: 'hidden',
    borderRadius: RADIUS.lg,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    ...SHADOWS.soft,
  },
  clearanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  clearanceStatus: {
    fontSize: 15,
    fontWeight: '800',
  },
  clearanceSub: {
    color: COLORS.textSecondary,
    fontSize: 12.5,
    lineHeight: 18,
    marginTop: 4,
  },
  // Section cards
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 13,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOWS.card,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitleLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  // Requirements breakdown
  reqBreakdown: {
    marginTop: 12,
  },
  reqItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  reqItemText: {
    flex: 1,
    fontSize: 12.5,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  reqItemStatus: {
    fontSize: 12,
    fontWeight: '700',
  },
  // Stats
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 14,
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    paddingVertical: 12,
    marginTop: 10,
  },
  statBox: {
    alignItems: 'center',
  },
  statNum: {
    fontSize: 20,
    fontWeight: '900',
    color: COLORS.textPrimary,
  },
  statLabel: {
    fontSize: 10.5,
    color: COLORS.textMuted,
    fontWeight: '700',
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  // Log rows
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  logDate: {
    fontSize: 12.5,
    color: COLORS.textPrimary,
    fontWeight: '600',
    flex: 1,
  },
  logHours: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primary,
    marginRight: 10,
  },
  logBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
  },
  logBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  seeMore: {
    fontSize: 12,
    color: COLORS.secondary,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 12,
    paddingVertical: 4,
  },
  // Info rows
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  infoLabel: {
    fontSize: 12.5,
    color: COLORS.textMuted,
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flex: 1,
    textAlign: 'right',
  },
});
