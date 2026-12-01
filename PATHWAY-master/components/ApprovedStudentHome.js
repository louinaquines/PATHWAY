import React, { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { postBackend, requestBackend } from '../services/backendApi';
import { Image, StyleSheet, View } from 'react-native';
import HomeSurface from './StudentSurface';
import TickProgress from './TickProgress';
import { AppText as Text } from './AppText';
import ScrollView from './RefreshableScrollView';
import { MotionTouchableOpacity, ScreenEntrance } from './Motion';
import { BuildingIcon, CalendarIcon, CheckCircleIcon, CheckIcon, ChevronRightIcon, ClockIcon, LogbookIcon, ProgressIcon } from './Icons';
import { VerifiedRing, PendingClock } from './HomeStatIcons';
import { Tape, TornEdge } from './Stationery';
import StickerSheet from './StickerSheet';
import GhostIcon from './GhostIcon';
import usePlacementEligibility from '../services/usePlacementEligibility';
import { COLORS } from '../theme';

const guide = require('../assets/pathway-guide-poses.png');
import WavingGuide from './WavingGuide';
import { useGreeting } from '../services/phGreeting';

// Shown once the required hours are done: the exit interview and reflection needed for clearance.
function FinishOjtCard({ go }) {
  const [info, setInfo] = useState(null);
  // Re-check whenever Home comes back into view (after submitting, or after hours change).
  useFocusEffect(useCallback(() => {
    let live = true;
    postBackend('/student/completion', {}).then(r => { if (live) setInfo(r); }).catch(() => {});
    return () => { live = false; };
  }, []));
  // The server decides when it unlocks (its hours field), so the card matches the portal.
  if (!info?.unlocked) return null;
  const exitDone = !!info?.exitInterview?.submittedAt;
  const rStatus = info?.reflection?.status || 'none';
  const allDone = exitDone && rStatus === 'accepted';
  const line = !info ? 'Exit interview and reflection'
    : allDone ? 'All done. Waiting for clearance.'
    : rStatus === 'revision' ? 'Your reflection needs a few changes'
    : `${(exitDone ? 1 : 0) + (rStatus === 'accepted' ? 1 : 0)} of 2 done${rStatus === 'submitted' ? ' · reflection in review' : ''}`;
  return <MotionTouchableOpacity onPress={() => go('OjtCompletion')} accessibilityRole="button" accessibilityLabel={`Finish your OJT. ${line}`} style={finishStyles.card}>
    <View style={[finishStyles.icon, allDone && { backgroundColor: '#E6F7EF' }]}>{allDone ? <CheckCircleIcon size={22} color="#0B6B47" /> : <LogbookIcon size={22} color={COLORS.primary} />}</View>
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text style={finishStyles.title}>Finish your OJT</Text>
      <Text style={[finishStyles.line, rStatus === 'revision' && { color: '#B42318' }]} numberOfLines={1}>{line}</Text>
    </View>
    <ChevronRightIcon size={19} color={COLORS.primary} />
  </MotionTouchableOpacity>;
}
const finishStyles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#CFE0FA', marginBottom: 18 },
  icon: { width: 46, height: 46, borderRadius: 14, backgroundColor: '#EAF2FF', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '800', color: '#0A1631' },
  line: { fontSize: 13, color: '#526174', marginTop: 2 },
});

export default function ApprovedStudentHome({ student, metrics, recent, width, go, lastTimeIn }) {
  const placement = usePlacementEligibility();
  const greeting = useGreeting();
  // Attendance rate from the same rule-based check the coordinator sees (respects excused dates).
  const [rate, setRate] = useState(undefined);
  useEffect(() => {
    let on = true;
    const load = () => requestBackend('/student/attendance-risk', { method: 'GET', timeoutMs: 60000 });
    load().catch(() => new Promise(resolve => setTimeout(resolve, 3000)).then(load))
      .then(result => { if (on) setRate(Number.isFinite(result?.attendanceRate) ? result.attendanceRate : null); })
      .catch(() => { if (on) setRate(null); });
    return () => { on = false; };
  }, []);
  const rateText = rate === undefined ? '…' : rate === null ? '—' : `${rate}%`;
  const progress = Number.isFinite(metrics.progress) ? Math.max(0, Math.min(metrics.progress, 1)) : 0;
  const percent = Math.round(progress * 100);
  const compact = width < 370;
  // Tablets: two columns (hours on the left, company and activity on the right).
  const wideLayout = width >= 760;
  const initials = ((student?.firstName?.[0] || '') + (student?.lastName?.[0] || '')).toUpperCase() || 'ST';
  const guideSize = compact ? 100 : 120;

  return (
    <ScrollView showsVerticalScrollIndicator={false} style={styles.page} contentContainerStyle={styles.scroll}>
      <HomeSurface tone="page" />
      <View style={[styles.body, wideLayout && styles.bodyWide]}>
        <View style={[styles.column, wideLayout && styles.columnWide]}>
        <ScreenEntrance style={[styles.welcome, compact && styles.welcomeCompact]}>
          <HomeSurface tone="welcome" />
          <StickerSheet />
          <View style={[styles.welcomeCopy, { paddingRight: compact ? 140 : 160 }]}>
            <Text variant="heading" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7} style={[styles.greeting, compact && styles.greetingCompact]}>{greeting}</Text>
            <Text variant="heading" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={[styles.greeting, compact && styles.greetingCompact]}>{student?.firstName || 'Student'}</Text>
            <Text numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.85} style={styles.department}>{student?.department || student?.course || 'OJT Student'}</Text>
          </View>
          {/* Home uses the PATHWAY guide; the student's own photo stays on the Profile screen. */}
          <WavingGuide width={compact ? 206 : 234} style={styles.wavingGuide} />
        </ScreenEntrance>

        <ScreenEntrance style={[styles.card, styles.hero]}>
          <GhostIcon Icon={ClockIcon} size={190} />
          <View style={styles.heroTop}>
            <Text style={styles.blueLabel}>Total hours</Text>
          </View>
          <View style={styles.hoursRow}>
            <Text style={styles.hours} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{metrics.rendered.toFixed(1)}<Text style={styles.hoursTotal}>  /  {metrics.required} hrs</Text></Text>
            <View style={styles.percentPill}><Text style={styles.percentPillText}>{percent}%</Text></View>
          </View>
          <View style={styles.tickWrap}>
            <TickProgress height={22} progress={progress} percent={percent} accessibilityLabel="OJT hours completed" />
          </View>
          <View style={styles.heroBottomRow}>
            <Text style={styles.remaining}>{metrics.remaining.toFixed(1)} hours to go</Text>
            <MotionTouchableOpacity onPress={() => go('Progress')} accessibilityRole="button" accessibilityLabel="View OJT progress" style={styles.heroInlineAction}>
              <Text style={styles.heroActionLabel}>View progress</Text>
              <ChevronRightIcon size={18} color={COLORS.primary} />
            </MotionTouchableOpacity>
          </View>
        </ScreenEntrance>

        <ScreenEntrance style={styles.stats}>
          <MotionTouchableOpacity onPress={() => go('LogToday')} accessibilityRole="button" accessibilityLabel={`Attendance rate ${rate == null ? 'not available yet' : `${rate}%`}. View attendance.`} style={[styles.card, styles.stat, styles.verified]}>
            <View style={styles.statLayout}>
              <VerifiedRing percent={rate || 0} size={38} />
              <View style={styles.statCopy}><Text style={styles.statValue}>{rateText}</Text><Text style={styles.statLabel} numberOfLines={1}>Attendance</Text></View>
            </View>
            <View pointerEvents="none" style={[styles.statArrow, styles.verifiedArrow]}><ChevronRightIcon size={15} color={COLORS.primary} /></View>
            <TornEdge />
          </MotionTouchableOpacity>
          <MotionTouchableOpacity onPress={() => go('Logbook')} accessibilityRole="button" accessibilityLabel={`${metrics.submittedLogs || 0} submitted logbook entries. View logbook.`} style={[styles.card, styles.stat, styles.pending]}>
            <View style={styles.statLayout}>
              <PendingClock waiting={metrics.pendingLogs} size={38} />
              <View style={styles.statCopy}><Text style={styles.statValue}>{metrics.submittedLogs || 0}</Text><Text style={styles.statLabel} numberOfLines={1}>Submitted logs</Text></View>
            </View>
            <View pointerEvents="none" style={[styles.statArrow, styles.pendingArrow]}><ChevronRightIcon size={15} color={COLORS.primary} /></View>
            <TornEdge />
          </MotionTouchableOpacity>
        </ScreenEntrance>

        </View>
        <View style={[styles.column, wideLayout && styles.columnWide]}>
        <FinishOjtCard go={go} />
        <View style={styles.sectionTitle}><Text style={styles.sectionHeading}>My company</Text><BuildingIcon size={19} color={COLORS.primary} /></View>
        <MotionTouchableOpacity disabled={!placement.assigned} onPress={() => go('PlacementDetails')} accessibilityRole="button" accessibilityLabel={`My company: ${placement.companyName || 'not assigned yet'}. View company placement.`} style={[styles.card, styles.placement]}>
          <View style={styles.placementCopy}>
            <Text style={styles.company}>{placement.companyName || 'Company not assigned yet'}</Text>
            <Text style={styles.detail}>{placement.assigned ? (student?.supervisorName ? `Supervisor · ${student.supervisorName}` : 'Approved placement.') : 'No approved placement.'}</Text>
          </View>
          {placement.assigned
            ? <View accessible accessibilityLabel="Confirmed" style={styles.confirmedCheck}><CheckIcon size={16} color="#FFFFFF" /></View>
            : <View style={[styles.status, { backgroundColor: COLORS.warningLight }]}><Text style={[styles.statusText, { color: COLORS.warningDark }]}>Pending</Text></View>}
        </MotionTouchableOpacity>

        <ScreenEntrance>
          <MotionTouchableOpacity onPress={() => go('WorkplaceSupport')} accessibilityRole="button" accessibilityLabel="Get workplace support. Send a private concern to your coordinator." style={[styles.card, styles.support]}>
            <Tape />
            {/* The first pose is wider than a third of the sheet; retain its speech bubble. */}
            <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: guideSize * 1.08, height: guideSize, overflow: 'hidden', alignSelf: 'flex-end' }}>
              {/* Remove the sprite's transparent bottom margin so the torso meets the card edge. */}
              <Image source={guide} accessible={false} style={{ width: guideSize * 3, height: guideSize, transform: [{ translateY: guideSize * 34 / 724 }] }} resizeMode="stretch" />
            </View>
            <View style={styles.supportCopy}><Text style={styles.supportTitle}>Get workplace support</Text><Text style={styles.supportDetail}>Send a private concern to your coordinator.</Text></View>
            <View pointerEvents="none" accessible={false} style={styles.supportArrow}><ChevronRightIcon size={25} color={COLORS.primary} /></View>
          </MotionTouchableOpacity>
        </ScreenEntrance>

        <View style={styles.activityHeading}>
          <View style={styles.sectionTitle}><Text style={styles.sectionHeading}>Recent activity</Text><CalendarIcon size={18} color={COLORS.primary} /></View>
          <MotionTouchableOpacity onPress={() => go('ActivityHistory')} accessibilityRole="button" style={styles.link}><Text style={styles.linkText}>View all</Text><ChevronRightIcon size={16} color={COLORS.primary} /></MotionTouchableOpacity>
        </View>
        <View style={styles.activityList}>
          {recent.length ? recent.map(item => (
            <View key={item.id} style={[styles.card, styles.activity]}>
              <View style={[styles.activityIcon, { backgroundColor: `${item.color}12` }]}><item.Icon size={20} color={item.color} /></View>
              <View style={styles.activityCopy}><Text style={styles.activityText}>{item.text}</Text><Text style={styles.activityDate}>{item.date}</Text></View>
            </View>
          )) : <View style={[styles.card, styles.activity]}><LogbookIcon size={24} color={COLORS.primary} /><View style={styles.activityCopy}><Text style={styles.activityText}>No recent activity</Text><Text style={styles.activityDate}>Your attendance, journals and updates will appear here.</Text></View></View>}
        </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { backgroundColor: '#F9FBFF' },
  surfaceArtwork: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' },
  scroll: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 130 },
  body: { width: '100%', maxWidth: 620, alignSelf: 'center', gap: 18 },
  bodyWide: { maxWidth: 1100, flexDirection: 'row', alignItems: 'flex-start', gap: 22 },
  column: { gap: 18 },
  columnWide: { flex: 1, minWidth: 0 },
  // Fixed height: two-line greeting (Welcome, / first name) + department; never grows with the name.
  welcome: { flexDirection: 'row', alignItems: 'center', height: 148, paddingHorizontal: 18, borderRadius: 22, backgroundColor: '#EDF5FF', overflow: 'hidden' },
  welcomeCompact: { height: 132 },
  welcomeCopy: { flex: 1, minWidth: 0, gap: 2 },
  eyebrow: { fontSize: 11, fontWeight: '600', letterSpacing: 1.4, color: COLORS.textMuted },
  greeting: { fontSize: 27, lineHeight: 34, fontWeight: '700', color: '#0A1631', letterSpacing: -0.4, flexShrink: 1 },
  greetingCompact: { fontSize: 24, lineHeight: 31 },
  department: { fontSize: 14, lineHeight: 19, color: COLORS.textMuted, marginRight: 28, marginTop: 2 },
  wavingGuide: { position: 'absolute', right: -22, bottom: 0 },
  avatar: { width: 66, height: 66, flexShrink: 0, borderRadius: 33, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  initials: { fontSize: 20, fontWeight: '700', color: COLORS.primary },
  card: { backgroundColor: COLORS.surface, borderWidth: 1, borderColor: '#E9EEF7', borderRadius: 22, shadowColor: '#56729E', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.07, shadowRadius: 12, elevation: 2 },
  hero: { padding: 14, overflow: 'hidden' },
  timeCard: { paddingTop: 24 },
  timeStamp: { right: 70, top: 44 },
  heroIcon: { width: 32, height: 32, borderRadius: 10 },
  heroTop: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  blueIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: '#EDF5FF', alignItems: 'center', justifyContent: 'center' },
  blueLabel: { fontSize: 13, fontWeight: '700', color: COLORS.primaryDark },
  percentBadge: { backgroundColor: '#EDF5FF', borderRadius: 20, paddingHorizontal: 10, paddingVertical: 6 },
  percent: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  hours: { fontVariant: ['tabular-nums'], flexShrink: 1, fontSize: 34, lineHeight: 38, fontWeight: '700', color: '#0A1631' },
  hoursTotal: { fontSize: 17, color: '#465066', fontWeight: '500' },
  hoursRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginTop: 8 },
  percentPill: { backgroundColor: '#EEF2F8', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
  percentPillText: { fontSize: 15, fontWeight: '700', color: '#0A1631' },
  tickWrap: { marginTop: 8, marginBottom: 0 },
  track: { height: 8, borderRadius: 6, backgroundColor: '#E7EDF7', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 8, backgroundColor: '#0874E8' },
  heroFooter: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: -7, transform: [{ translateY: 6 }] },
  heroBottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  heroInlineAction: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44 },
  heroProgressCopy: { flex: 1, minWidth: 0, gap: 9 },
  heroAction: { alignItems: 'center', gap: 4, minHeight: 44, paddingVertical: 2 },
  heroActionLabel: { fontSize: 11, fontWeight: '600', color: COLORS.primary },
  heroActionCircle: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F9FBFF', shadowColor: '#6A88B7', shadowOffset: { width: 0, height: 3 }, shadowRadius: 6, shadowOpacity: 0.12, elevation: 2 },
  remaining: { fontSize: 13, color: COLORS.textSecondary },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 2 },
  linkText: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
  stats: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, minWidth: 0, paddingVertical: 11, paddingLeft: 11, paddingRight: 26, overflow: 'hidden', borderRadius: 18 },
  verified: { backgroundColor: COLORS.surface, borderColor: '#E9EEF7', paddingBottom: 15 },
  pending: { backgroundColor: COLORS.surface, borderColor: '#E9EEF7', paddingBottom: 15 },
  statLayout: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  verifiedIcon: { backgroundColor: '#D5F6E6' },
  pendingIcon: { backgroundColor: '#FFE6CE' },
  statCopy: { flex: 1, minWidth: 0, gap: 1 },
  statArrow: { position: 'absolute', right: 8, top: '50%', marginTop: -10, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  verifiedArrow: { backgroundColor: '#EAF2FF' },
  pendingArrow: { backgroundColor: '#EAF2FF' },
  statDecoration: { position: 'absolute', right: 6, bottom: 4, opacity: 0.14 },
  statLabel: { fontSize: 11.5, lineHeight: 15, fontWeight: '500', color: COLORS.textSecondary },
  statValue: { fontVariant: ['tabular-nums'], fontSize: 22, lineHeight: 26, fontWeight: '700', color: '#0A1631' },
  statHint: { fontSize: 10, lineHeight: 14, color: COLORS.textSecondary },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 7 },
  sectionHeading: { fontSize: 17, lineHeight: 24, fontWeight: '700', color: '#0A1631', flexShrink: 1 },
  confirmedCheck: { width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.success, alignItems: 'center', justifyContent: 'center' },
  placement: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', padding: 15, gap: 10, marginTop: -8 },
  placementCopy: { flex: 1, minWidth: 130, gap: 5 },
  company: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: COLORS.textPrimary },
  detail: { fontSize: 12, lineHeight: 18, color: COLORS.textMuted },
  status: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 12 },
  statusText: { fontSize: 11, fontWeight: '600' },
  support: { backgroundColor: COLORS.surface, borderColor: '#E9EEF7', borderRadius: 6, borderBottomRightRadius: 22, transform: [{ rotate: '-0.8deg' }], flexDirection: 'row', alignItems: 'center', gap: 10, overflow: 'visible', paddingRight: 14, paddingTop: 10, marginTop: 6 },
  supportCopy: { flex: 1, minWidth: 0, gap: 7, paddingVertical: 16 },
  supportArrow: { width: 44, height: 44, flexShrink: 0, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F9FBFF', shadowColor: '#6A88B7', shadowOffset: { width: 0, height: 3 }, shadowRadius: 7, shadowOpacity: 0.14, elevation: 2 },
  supportTitle: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: COLORS.primary },
  supportDetail: { fontSize: 12, lineHeight: 18, color: COLORS.textSecondary },
  activityHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 5, marginBottom: -10 },
  activityList: { gap: 9 },
  activity: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 18 },
  activityIcon: { width: 39, height: 39, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  activityCopy: { flex: 1, minWidth: 0, gap: 4 },
  activityText: { color: COLORS.textPrimary, fontSize: 13, lineHeight: 19 },
  activityDate: { color: COLORS.textMuted, fontSize: 11, lineHeight: 17 },
});
