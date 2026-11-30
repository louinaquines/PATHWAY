// components/OnboardingLoading.js
// "Packing your bag": shown for ~2.9s after onboarding, then hands off to Login.
// The student stands ready while three setup items check off and a gold line fills;
// then he walks off to the right and the stage slides away into Login.
// Runs on the UI thread (Reanimated). Reduced motion: items already checked, simple fade.
import React, { useEffect, useState } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { Easing, Extrapolation, cancelAnimation, interpolate, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { AppText as Text } from './AppText';
import { useReducedMotion } from './Motion';
import StudentSurface from './StudentSurface';
import { markOnboardingCompleted } from '../services/onboardingStorage';

const WALK_SHEET = require('../assets/pathway-guide-walk-sheet.webp');
const WALK = { cols: 6, rows: 4, frames: 23, fw: 182, fh: 264, gap: 8 };
const C = Extrapolation.CLAMP;
const EMPHASIZED = Easing.bezier(0.2, 0, 0, 1);
const ITEMS = [
  { label: 'Your profile', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M5 20c0-3.3 3.1-5.5 7-5.5s7 2.2 7 5.5' },
  { label: 'Documents checklist', icon: 'M8 4h6l4 4v12H8z M14 4v4h4 M10.5 13h5 M10.5 16.5h5' },
  { label: 'Daily logbook', icon: 'M6 4h11a1 1 0 0 1 1 1v15H7a1 1 0 0 1-1-1z M9 8h6 M9 11.5h6' },
];

function Item({ i, label, icon, checks }) {
  const row = useAnimatedStyle(() => {
    const v = interpolate(checks.value, [i, i + 0.5], [0, 1], C);
    return { opacity: v, transform: [{ translateY: (1 - v) * 10 }] };
  });
  const tick = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(checks.value, [i + 0.45, i + 0.7, i + 0.85], [0, 1.25, 1], C) }] }));
  return <Reanimated.View style={[styles.item, row]}>
    <View style={styles.itemIcon}><Svg width={16} height={16} viewBox="0 0 24 24"><Path d={icon} stroke="#0B5FD3" strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg></View>
    <Text style={styles.itemText}>{label}</Text>
    <Reanimated.View style={[styles.check, tick]}><Svg width={10} height={10} viewBox="0 0 24 24"><Path d="M5 12.5l4.5 4.5L19 7.5" stroke="#FFFFFF" strokeWidth={3.6} fill="none" strokeLinecap="round" /></Svg></Reanimated.View>
  </Reanimated.View>;
}

export default function OnboardingLoading({ navigation }) {
  const reducedMotion = useReducedMotion();
  const { width: w, height: h } = useWindowDimensions();
  const [ready, setReady] = useState(false);
  const bh = Math.min(170, h * 0.22), bw = bh * (WALK.fw / WALK.fh), ws = bh / WALK.fh;

  const enter = useSharedValue(0), checks = useSharedValue(0), bar = useSharedValue(0);
  const step = useSharedValue(0), walk = useSharedValue(0), leave = useSharedValue(0);

  useEffect(() => {
    let active = true;
    const go = () => { if (active) navigation.reset({ index: 0, routes: [{ name: 'Login' }] }); };
    const save = markOnboardingCompleted().catch(() => {}); // a local first-run flag must never block sign-in
    const finish = () => { save.then(go); };
    if (reducedMotion) {
      enter.value = 1; checks.value = 3; bar.value = 1; setReady(true);
      const t = setTimeout(() => save.then(go), 2200);
      return () => { active = false; clearTimeout(t); };
    }
    enter.value = withTiming(1, { duration: 400, easing: EMPHASIZED });
    checks.value = withDelay(400, withTiming(3, { duration: 1700, easing: Easing.linear }));
    bar.value = withDelay(400, withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.cubic) }));
    const t1 = setTimeout(() => active && setReady(true), 2200);
    // Walks in place while getting ready (one cycle ~0.96s), then walks off to the right.
    step.value = withRepeat(withTiming(1, { duration: 960, easing: Easing.linear }), -1, false);
    walk.value = withDelay(2250, withTiming(1, { duration: 850, easing: Easing.bezier(0.4, 0, 1, 1) }));
    leave.value = withDelay(2850, withTiming(1, { duration: 420, easing: EMPHASIZED }));
    const t2 = setTimeout(finish, 2950);   // Login starts mounting during the fade: no blank gap
    return () => { active = false; clearTimeout(t1); clearTimeout(t2); cancelAnimation(step); };
  }, [navigation, reducedMotion]);

  const stageSt = useAnimatedStyle(() => ({ opacity: enter.value * (1 - leave.value), transform: [{ translateY: (1 - enter.value) * 14 }, { translateX: -leave.value * w * 0.12 }] }));
  const boySt = useAnimatedStyle(() => ({ opacity: interpolate(walk.value, [0.75, 1], [1, 0], C), transform: [{ translateX: walk.value * (w * 0.7) }] }));
  const sheetSt = useAnimatedStyle(() => {
    const f = Math.floor(step.value * WALK.frames) % WALK.frames;
    return { transform: [{ translateX: -(f % WALK.cols) * (WALK.fw + WALK.gap) * ws }, { translateY: -Math.floor(f / WALK.cols) * (WALK.fh + WALK.gap) * ws }] };
  });
  const barSt = useAnimatedStyle(() => ({ width: `${bar.value * 100}%` }));

  return <View style={styles.screen} accessibilityLiveRegion="polite" accessibilityLabel={ready ? "You're all set" : 'Setting up your OJT space'}>
    <StudentSurface tone="page" />
    <Reanimated.View style={[styles.stage, stageSt]}>
      <Reanimated.View style={[{ width: bw, height: bh, overflow: 'hidden' }, boySt]}>
        <Reanimated.View style={[{ position: 'absolute', left: 0, top: 0, width: WALK.cols * (WALK.fw + WALK.gap) * ws, height: WALK.rows * (WALK.fh + WALK.gap) * ws }, sheetSt]}>
          <Image source={WALK_SHEET} fadeDuration={0} style={{ width: '100%', height: '100%' }} accessible={false} />
        </Reanimated.View>
      </Reanimated.View>
      <View style={styles.ground} />

      <Text variant="heading" style={styles.title}>{ready ? "You're all set" : 'Setting up your OJT space'}</Text>
      <Text style={styles.sub}>{ready ? 'Taking you to sign in.' : 'This only takes a moment.'}</Text>

      <View style={styles.list}>{ITEMS.map((it, i) => <Item key={it.label} i={i} label={it.label} icon={it.icon} checks={checks} />)}</View>

      <View style={styles.track}><Reanimated.View style={[styles.fill, barSt]} /></View>
    </Reanimated.View>
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F8FB', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  stage: { width: '100%', maxWidth: 360, paddingHorizontal: 28, alignItems: 'center' },
  ground: { width: 140, height: 6, borderRadius: 6, backgroundColor: 'rgba(10,22,49,0.08)', marginTop: -3, marginBottom: 26 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700', color: '#0A1631', textAlign: 'center' },
  sub: { fontSize: 14, lineHeight: 20, color: '#5B6B82', marginTop: 4, textAlign: 'center' },
  list: { alignSelf: 'stretch', marginTop: 22, gap: 10 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E3EAF4', paddingVertical: 11, paddingHorizontal: 12 },
  itemIcon: { width: 30, height: 30, borderRadius: 9, backgroundColor: '#E8F1FF', alignItems: 'center', justifyContent: 'center' },
  itemText: { flex: 1, fontSize: 14.5, fontWeight: '600', color: '#0A1631' },
  check: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#10B981', alignItems: 'center', justifyContent: 'center' },
  track: { alignSelf: 'stretch', height: 4, borderRadius: 2, backgroundColor: '#E3EAF4', marginTop: 22, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: '#F8AA04' },
});
