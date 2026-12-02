// components/PreDeploymentDrawer.js
// "Journey rail" sidebar for students before deployment.
// Identity at the top, a 4-part progress bar, Dashboard, the four steps as a vertical
// timeline with live status, a help row, and a quiet sign-out.
// Live status comes from the dashboard (setDrawerStatus); other screens fall back to reachedStep.
import React, { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import { Platform, Pressable, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { Easing, Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { auth, db } from '../firebaseConfig';
import Modal from './BackdropModal';
import { AppText as Text } from './AppText';
import PathwayMark from './PathwayMark';
import { useReducedMotion } from './Motion';
import { BuildingIcon, ChatBubbleIcon, CheckCircleIcon, ChevronRightIcon, ClockIcon, FileIcon, HomeIcon, LockIcon, LogOutIcon } from './Icons';
import { COLORS } from '../theme';

const BLUE = '#0B5FD3', INK = '#0A1631', MUTED = '#6B7A90', LINE = '#E3EAF4', GREEN = '#10B981', AMBER = '#B45309';

const STEPS = [
  { route: 'Requirements', title: 'Documents', Icon: FileIcon, todo: 'Upload your required forms' },
  { route: 'Company', title: 'Company placement', Icon: BuildingIcon, todo: 'Choose your company' },
  { route: 'Review', title: 'Final review', Icon: ClockIcon, todo: 'Submit for final review' },
  { route: 'Approval', title: 'Approval', Icon: CheckCircleIcon, todo: "See your coordinator's decision" },
];

// Live per-step status, set by the dashboard whenever its summary loads.
// Shape: [{ state: 'done'|'current'|'review'|'fix'|'locked', note?: string }] x 4
let lastStatus = null;
export function setDrawerStatus(status) { lastStatus = status; }
export function getDrawerStatus() { return lastStatus; }

function statusFor(reachedStep, activeRoute) {
  if (lastStatus) return lastStatus;
  return STEPS.map((s, i) => {
    const n = i + 1;
    if (n < reachedStep) return { state: 'done' };
    if (n === reachedStep || s.route === activeRoute) return { state: 'current' };
    return { state: 'locked' };
  });
}

function Pulse({ reducedMotion }) {
  const v = useSharedValue(0);
  useEffect(() => { if (!reducedMotion) v.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1, false); }, [reducedMotion]);
  const st = useAnimatedStyle(() => ({ opacity: interpolate(v.value, [0, 1], [0.45, 0]), transform: [{ scale: 1 + v.value * 0.9 }] }));
  return <Reanimated.View pointerEvents="none" style={[styles.pulse, st]} />;
}

// Rows appear with the drawer itself (no stagger): simple and smooth.
function Row({ children }) { return <View>{children}</View>; }

export default function PreDeploymentDrawer({ visible, activeRoute, onClose, onNavigate, onSignOut, onMessage, reachedStep = 1 }) {
  const insets = useSafeAreaInsets();
  // Inside the modal the safe-area inset can read 0 on Android; fall back to the status bar height.
  const topInset = Math.max(insets.top, Platform.OS === 'android' ? StatusBar.currentHeight || 0 : 0);
  const { width } = useWindowDimensions();
  const reducedMotion = useReducedMotion();
  const drawerWidth = Math.min(340, width * 0.84);
  const [who, setWho] = useState(null);

  useEffect(() => {
    if (!visible || who) return undefined;
    let on = true;
    (async () => {
      try {
        const uid = auth.currentUser?.uid; if (!uid) return;
        const user = (await getDoc(doc(db, 'users', uid))).data() || {};
        let section = user.sectionName || '';
        if (!section && user.sectionId) section = (await getDoc(doc(db, 'sections', user.sectionId)).catch(() => null))?.data()?.name || '';
        const first = user.firstName || '', last = user.lastName || '';
        const name = [first, last].filter(Boolean).join(' ') || user.username || 'Student';
        const initials = ((first[0] || name[0] || 'S') + (last[0] || '')).toUpperCase();
        if (on) setWho({ name, section, initials, id: user.idNumber || user.studentId || '' });
      } catch { /* identity card is optional */ }
    })();
    return () => { on = false; };
  }, [visible, who]);

  // One smooth slide: decelerate in, accelerate out.
  const slide = useSharedValue(0), show = null;
  useEffect(() => {
    if (reducedMotion) { slide.value = visible ? 1 : 0; return; }
    slide.value = visible
      ? withTiming(1, { duration: 280, easing: Easing.bezier(0.05, 0.7, 0.1, 1) })
      : withTiming(0, { duration: 190, easing: Easing.bezier(0.3, 0, 0.8, 0.15) });   // ends just before the modal unmounts (200ms)
  }, [visible, reducedMotion]);
  const drawerSt = useAnimatedStyle(() => ({ transform: [{ translateX: (slide.value - 1) * drawerWidth }] }));

  const status = statusFor(reachedStep, activeRoute);
  const doneCount = status.filter(s => s.state === 'done').length;
  const currentIndex = Math.max(0, status.findIndex(s => s.state !== 'done'));
  const allDone = doneCount === 4;
  const firstLocked = status.findIndex(s => s.state === 'locked');

  const go = route => { onClose?.(); if (route !== activeRoute) onNavigate?.(route, { reachedStep: Math.max(reachedStep, currentIndex + 1) }); };

  const onDashboard = activeRoute === 'StudentDashboard';
  let rowIndex = 0;

  return (
    <Modal visible={visible} transparent animationType="fade" panelAnimation="none" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close menu" />
        <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
        <Reanimated.View style={[styles.drawer, { width: drawerWidth, paddingTop: topInset + 14, paddingBottom: Math.max(14, insets.bottom + 8) }, drawerSt]}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 12 }}>
            {/* Identity */}
            <Row index={rowIndex++} show={show}>
              <View style={styles.brandRow}>
                <PathwayMark size={30} decorative />
                <Text style={styles.brandName}>PATHWAY</Text>
                <Text style={styles.brandCaption}>Student workspace</Text>
              </View>
              <View style={styles.idCard} accessible accessibilityLabel={who ? `${who.name}${who.section ? `, ${who.section}` : ''}` : 'Student'}>
                <View style={styles.avatar}><Text style={styles.avatarText}>{who?.initials || ''}</Text></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.idName} numberOfLines={1}>{who?.name || ' '}</Text>
                  <Text style={styles.idMeta} numberOfLines={1}>{[who?.section, who?.id].filter(Boolean).join(' · ') || 'Student'}</Text>
                </View>
              </View>
            </Row>

            {/* Progress */}
            <Row index={rowIndex++} show={show}>
              <View style={styles.progress} accessible accessibilityLabel={allDone ? 'All steps complete' : `Step ${currentIndex + 1} of 4, ${STEPS[currentIndex].title}`}>
                <Text style={styles.progressText}>{allDone ? 'All steps complete' : <>Step {currentIndex + 1} of 4 <Text style={styles.progressDim}>· {STEPS[currentIndex].title}</Text></>}</Text>
                <View style={styles.segments}>
                  {status.map((s, i) => <View key={i} style={[styles.segment, s.state === 'done' ? styles.segDone : i === currentIndex ? styles.segNow : null]} />)}
                </View>
              </View>
            </Row>

            {/* Dashboard */}
            <Row index={rowIndex++} show={show}>
              <Pressable onPress={() => go('StudentDashboard')} accessibilityRole="button" accessibilityState={{ selected: onDashboard }} accessibilityLabel="Dashboard"
                style={({ pressed }) => [styles.nav, onDashboard && styles.navActive, pressed && !onDashboard && styles.navPressed]}>
                <HomeIcon size={19} color={onDashboard ? BLUE : MUTED} />
                <Text style={[styles.navText, onDashboard && styles.navTextActive]}>Dashboard</Text>
                {!onDashboard && <ChevronRightIcon size={16} color={MUTED} />}
              </Pressable>
            </Row>

            <Row index={rowIndex++} show={show}><Text style={styles.section}>Application steps</Text></Row>

            {/* Steps as a timeline */}
            <View>
              {STEPS.map((step, i) => {
                const s = status[i] || { state: 'locked' };
                const locked = s.state === 'locked';
                const here = step.route === activeRoute;
                const note = s.note
                  || (s.state === 'done' ? 'Done'
                    : s.state === 'review' ? 'In review'
                    : s.state === 'fix' ? 'Needs changes'
                    : locked ? (i === firstLocked ? `Unlocks after ${STEPS[i - 1]?.title || 'the previous step'}` : 'Locked')
                    : step.todo);
                const last = i === STEPS.length - 1;
                return (
                  <Row key={step.route} index={rowIndex++} show={show}>
                    <Pressable disabled={locked} onPress={() => go(step.route)} accessibilityRole="button"
                      accessibilityState={{ disabled: locked, selected: here }}
                      accessibilityLabel={`${step.title}, ${locked ? `locked, finish ${STEPS[i - 1]?.title || 'the previous step'} first` : note}`}
                      style={({ pressed }) => [styles.step, here && styles.navActive, pressed && !locked && !here && styles.navPressed]}>
                      <View style={styles.rail}>
                        {!last && <View style={[styles.railLine, s.state === 'done' && styles.railLineDone]} />}
                        <View style={[styles.dot,
                          s.state === 'done' && styles.dotDone,
                          (s.state === 'current' || s.state === 'review' || s.state === 'fix') && styles.dotNow,
                          locked && styles.dotLocked]}>
                          {s.state === 'done' ? <CheckMark /> : locked ? <LockIcon size={11} color="#A3AFC0" /> : <View style={[styles.dotCore, s.state === 'fix' && { backgroundColor: '#DC2626' }]} />}
                          {(s.state === 'current' || s.state === 'review') && <Pulse reducedMotion={reducedMotion} />}
                        </View>
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[styles.stepTitle, locked && styles.stepTitleLocked, here && styles.navTextActive]} numberOfLines={1}>{step.title}</Text>
                        {s.state === 'review' || s.state === 'fix'
                          ? <View style={[styles.chip, s.state === 'fix' ? styles.chipFix : styles.chipReview]}><Text style={[styles.chipText, { color: s.state === 'fix' ? '#B91C1C' : AMBER }]}>{note}</Text></View>
                          : <Text style={[styles.stepNote, s.state === 'done' && { color: '#0C8A5F' }, locked && styles.stepNoteLocked]} numberOfLines={1}>{note}</Text>}
                      </View>
                      {!locked && !here && <ChevronRightIcon size={16} color={MUTED} />}
                    </Pressable>
                  </Row>
                );
              })}
            </View>

            {/* Help */}
            {onMessage && <Row index={rowIndex++} show={show}>
              <Pressable onPress={() => { onClose?.(); onMessage(); }} accessibilityRole="button" accessibilityLabel="Message your coordinator"
                style={({ pressed }) => [styles.help, pressed && styles.navPressed]}>
                <View style={styles.helpIcon}><ChatBubbleIcon size={17} color={BLUE} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.helpTitle}>Need help?</Text>
                  <Text style={styles.helpSub}>Message your coordinator</Text>
                </View>
                <ChevronRightIcon size={16} color={MUTED} />
              </Pressable>
            </Row>}
          </ScrollView>

          {/* Quiet sign-out */}
          <Pressable onPress={onSignOut} accessibilityRole="button" accessibilityLabel="Sign out"
            style={({ pressed }) => [styles.signOut, pressed && styles.signOutPressed]}>
            {({ pressed }) => <>
              <LogOutIcon size={18} color={pressed ? '#DC2626' : MUTED} />
              <Text style={[styles.signOutText, pressed && { color: '#DC2626' }]}>Sign out</Text>
            </>}
          </Pressable>
        </Reanimated.View>
        </View>
      </View>
    </Modal>
  );
}

function CheckMark() {
  return <Svg width={11} height={11} viewBox="0 0 24 24"><Path d="M5 12.5l4.5 4.5L19 7.5" stroke="#FFFFFF" strokeWidth={3.6} fill="none" strokeLinecap="round" /></Svg>;
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(10,22,49,0.4)' },
  drawer: { position: 'absolute', left: 0, top: 0, bottom: 0, backgroundColor: '#FFFFFF', borderTopRightRadius: 28, borderBottomRightRadius: 28, paddingHorizontal: 16, ...Platform.select({ web: { boxShadow: '8px 0 32px rgba(10,22,49,0.16)' }, default: { elevation: 16 } }) },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4, marginBottom: 14 },
  brandName: { fontSize: 15, fontWeight: '800', letterSpacing: 2, color: BLUE },
  brandCaption: { fontSize: 12, color: MUTED, marginLeft: 'auto' },
  idCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, backgroundColor: '#F3F7FD' },
  avatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: BLUE, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800', letterSpacing: 0.5 },
  idName: { fontSize: 16, fontWeight: '700', color: INK },
  idMeta: { fontSize: 12.5, color: MUTED, marginTop: 2 },
  progress: { paddingHorizontal: 4, marginTop: 16, marginBottom: 12 },
  progressText: { fontSize: 13, fontWeight: '700', color: INK },
  progressDim: { fontWeight: '500', color: MUTED },
  segments: { flexDirection: 'row', gap: 4, marginTop: 8 },
  segment: { flex: 1, height: 5, borderRadius: 3, backgroundColor: LINE },
  segDone: { backgroundColor: GREEN },
  segNow: { backgroundColor: BLUE },
  nav: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 12, borderRadius: 14 },
  navActive: { backgroundColor: '#EAF2FF' },
  navPressed: { backgroundColor: '#F3F6FA' },
  navText: { flex: 1, fontSize: 15, fontWeight: '600', color: INK },
  navTextActive: { color: BLUE },
  section: { fontSize: 11.5, fontWeight: '800', letterSpacing: 1.2, color: MUTED, textTransform: 'uppercase', marginTop: 18, marginBottom: 6, paddingHorizontal: 12 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, minHeight: 58 },
  rail: { width: 22, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  railLine: { position: 'absolute', top: '50%', bottom: -30, width: 2, backgroundColor: LINE },
  railLineDone: { backgroundColor: '#A7E3CB' },
  dot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 2, borderColor: LINE },
  dotDone: { backgroundColor: GREEN, borderColor: GREEN },
  dotNow: { borderColor: BLUE },
  dotLocked: { backgroundColor: '#F3F6FA', borderColor: LINE },
  dotCore: { width: 8, height: 8, borderRadius: 4, backgroundColor: BLUE },
  pulse: { position: 'absolute', width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: BLUE },
  stepTitle: { fontSize: 15, fontWeight: '600', color: INK },
  stepTitleLocked: { color: '#9AA6B6' },
  stepNote: { fontSize: 12.5, color: MUTED, marginTop: 2 },
  stepNoteLocked: { color: '#AEB8C6' },
  chip: { alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  chipReview: { backgroundColor: '#FFF4DB' },
  chipFix: { backgroundColor: '#FDECEC' },
  chipText: { fontSize: 11.5, fontWeight: '700' },
  help: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: LINE },
  helpIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#EAF2FF', alignItems: 'center', justifyContent: 'center' },
  helpTitle: { fontSize: 14, fontWeight: '700', color: INK },
  helpSub: { fontSize: 12.5, color: MUTED, marginTop: 1 },
  signOut: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 12, borderRadius: 14, marginTop: 4 },
  signOutPressed: { backgroundColor: '#FDECEC' },
  signOutText: { fontSize: 14.5, fontWeight: '600', color: MUTED },
});
