// components/ApprovalWelcome.js
// "Unlocked": the one-time celebration when pre-deployment is approved.
// The four journey stops fill green one by one, the student pops up cheering with confetti,
// the Approved chip stamps in, the copy and button rise, a single shine crosses the button.
// "Open my dashboard" (or the auto-continue) fades the card into white -> dashboard.
import React, { useEffect, useRef } from 'react';
import { Image, Pressable, ScrollView, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { Easing, Extrapolation, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText as Text } from './AppText';
import { CheckCircleIcon, ArrowRightIcon } from './Icons';
import { useReducedMotion } from './Motion';
import PathwayMark from './PathwayMark';
import { COLORS } from '../theme';
import StudentSurface from './StudentSurface';

const C = Extrapolation.CLAMP;
const DECEL = Easing.bezier(0.05, 0.7, 0.1, 1);
const STOPS = ['Account', 'Documents', 'Company', 'Final'];
const CONFETTI = Array.from({ length: 16 }, (_, i) => {
  const r = Math.sin(i * 12.9898) * 43758.5453, f = r - Math.floor(r);
  const a = -Math.PI / 2 + (i / 15 - 0.5) * 2.6;
  return { vx: Math.cos(a) * (80 + f * 60), vy: Math.sin(a) * (130 + f * 60), spin: (f - 0.5) * 720, c: ['#F8AA04', '#0B5FD3', '#93C5FD', '#FCD34D'][i % 4], w: i % 3 ? 6 : 4, h: i % 3 ? 10 : 4 };
});

function Stop({ i, road, label }) {
  const st = useAnimatedStyle(() => {
    const v = interpolate(road.value, [i * 0.25, i * 0.25 + 0.12], [0, 1], C);
    return { backgroundColor: v > 0.5 ? '#10B981' : '#FFFFFF', borderColor: v > 0.5 ? '#10B981' : '#C9D6E8', transform: [{ scale: interpolate(v, [0, 0.6, 1], [1, 1.25, 1]) }] };
  });
  const tick = useAnimatedStyle(() => ({ opacity: interpolate(road.value, [i * 0.25 + 0.05, i * 0.25 + 0.12], [0, 1], C) }));
  return <View style={styles.stopWrap}>
    <Reanimated.View style={[styles.stop, st]}>
      <Reanimated.View style={tick}><Svg width={10} height={10} viewBox="0 0 24 24"><Path d="M5 12.5l4.5 4.5L19 7.5" stroke="#FFFFFF" strokeWidth={3.6} fill="none" strokeLinecap="round" /></Svg></Reanimated.View>
    </Reanimated.View>
    <Text style={styles.stopLabel}>{label}</Text>
  </View>;
}

function Confetto({ p, party }) {
  const st = useAnimatedStyle(() => {
    const t = party.value * 1.2;
    return { opacity: interpolate(party.value, [0, 0.05, 0.75, 1], [0, 1, 1, 0]), transform: [{ translateX: p.vx * t }, { translateY: p.vy * t + 240 * t * t }, { rotate: `${p.spin * t}deg` }] };
  });
  return <Reanimated.View style={[styles.confetto, { width: p.w, height: p.h, marginLeft: -p.w / 2, backgroundColor: p.c }, st]} />;
}

export default function ApprovalWelcome({ onComplete }) {
  const reducedMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const characterSize = Math.max(100, Math.min(210, width - 120, height * 0.25));
  const complete = useRef(onComplete); complete.current = onComplete;
  const leaving = useRef(false);

  const enter = useSharedValue(0), road = useSharedValue(0), hero = useSharedValue(0), party = useSharedValue(0);
  const chip = useSharedValue(0), copy = useSharedValue(0), button = useSharedValue(0), shine = useSharedValue(0);
  const sparkle = useSharedValue(0), out = useSharedValue(0);

  const leave = () => {
    if (leaving.current) return;
    leaving.current = true;
    const done = () => complete.current?.();
    out.value = withTiming(1, { duration: reducedMotion ? 1 : 320, easing: Easing.bezier(0.3, 0, 0.8, 0.15) }, f => { if (f) runOnJS(done)(); });
  };

  useEffect(() => {
    if (reducedMotion) {
      [enter, road, hero, chip, copy, button].forEach(v => { v.value = withTiming(1, { duration: 200 }); });
    } else {
      enter.value = withTiming(1, { duration: 320, easing: DECEL });
      road.value = withDelay(200, withTiming(1, { duration: 600, easing: Easing.linear }));
      hero.value = withDelay(800, withSpring(1, { damping: 11, stiffness: 150 }));
      party.value = withDelay(820, withTiming(1, { duration: 1300, easing: Easing.linear }));
      chip.value = withDelay(950, withSpring(1, { damping: 10, stiffness: 220 }));
      copy.value = withDelay(1100, withTiming(1, { duration: 380, easing: DECEL }));
      button.value = withDelay(1300, withTiming(1, { duration: 360, easing: DECEL }));
      shine.value = withDelay(1750, withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }));
      sparkle.value = withDelay(1600, withRepeat(withSequence(withTiming(1, { duration: 1000 }), withTiming(0, { duration: 1000 })), -1, false));
    }
    const timer = setTimeout(leave, reducedMotion ? 2400 : 4600);   // auto-continue, as before
    return () => clearTimeout(timer);
  }, [reducedMotion]);

  const cardSt = useAnimatedStyle(() => ({ opacity: enter.value * (1 - out.value), transform: [{ translateY: (1 - enter.value) * 20 }, { scale: 1 + out.value * 0.03 }] }));
  const heroSt = useAnimatedStyle(() => ({ opacity: Math.min(1, hero.value * 2), transform: [{ translateY: (1 - hero.value) * 40 }, { scale: 0.85 + hero.value * 0.15 }] }));
  const sparkSt = useAnimatedStyle(() => ({ opacity: Math.min(1, hero.value) * (0.75 + sparkle.value * 0.25), transform: [{ scale: 1 + sparkle.value * 0.06 }] }));
  const chipSt = useAnimatedStyle(() => ({ opacity: Math.min(1, chip.value * 2), transform: [{ scale: interpolate(chip.value, [0, 1], [1.2, 1]) }, { rotate: `${(1 - chip.value) * -4}deg` }] }));
  const eyebrowSt = useAnimatedStyle(() => ({ opacity: interpolate(chip.value, [0.5, 1], [0, 1], C) }));
  const titleSt = useAnimatedStyle(() => ({ opacity: copy.value, transform: [{ translateY: (1 - copy.value) * 12 }] }));
  const msgSt = useAnimatedStyle(() => { const v = interpolate(copy.value, [0.2, 1], [0, 1], C); return { opacity: v, transform: [{ translateY: (1 - v) * 12 }] }; });
  const buttonSt = useAnimatedStyle(() => ({ opacity: button.value, transform: [{ translateY: (1 - button.value) * 14 }] }));
  const shineSt = useAnimatedStyle(() => ({ opacity: interpolate(shine.value, [0, 0.1, 0.9, 1], [0, 0.55, 0.55, 0]), transform: [{ translateX: interpolate(shine.value, [0, 1], [-80, width]) }, { rotate: '20deg' }] }));
  const whiteSt = useAnimatedStyle(() => ({ opacity: out.value }));

  return <SafeAreaView style={styles.screen}>
    <StatusBar barStyle="dark-content" backgroundColor="#F6F9FE" />
    <View style={styles.brandHeader}><PathwayMark size={42} /><Text style={styles.brand}>PATHWAY</Text></View>
    <ScrollView contentContainerStyle={styles.centerStage} showsVerticalScrollIndicator={false}>
      <Reanimated.View style={[styles.card, cardSt]}>
        <View style={styles.illustration}>
          <StudentSurface tone="welcome" waves />
          <View style={styles.road}>
            <View style={styles.roadLine} />
            {STOPS.map((label, i) => <Stop key={label} i={i} road={road} label={label} />)}
          </View>
          <View style={styles.heroBox}>
            {!reducedMotion && CONFETTI.map((p, i) => <Confetto key={i} p={p} party={party} />)}
            <Reanimated.View style={sparkSt}>
              <Reanimated.View style={heroSt}>
                <Image source={require('../assets/pathway-guide-progress.png')} style={{ width: characterSize, height: characterSize }} resizeMode="contain" accessible={false} />
              </Reanimated.View>
            </Reanimated.View>
          </View>
        </View>
        <Reanimated.View style={[styles.approvedBadge, chipSt]}><CheckCircleIcon size={15} color={COLORS.successDark} /><Text style={styles.badgeText}>Approved</Text></Reanimated.View>
        <Reanimated.Text style={[styles.eyebrow, eyebrowSt]}>PRE-DEPLOYMENT APPROVED</Reanimated.Text>
        <Reanimated.View style={titleSt}><Text variant="heading" accessibilityRole="header" style={styles.title}>You’re ready to begin</Text></Reanimated.View>
        <Reanimated.View style={msgSt}><Text style={styles.message}>Your coordinator approved your pre-deployment submission. Your OJT dashboard is now unlocked.</Text></Reanimated.View>
        <Reanimated.View style={[styles.buttonWrap, buttonSt]}>
          <Pressable accessibilityRole="button" onPress={leave} style={({ pressed }) => [styles.button, pressed && { transform: [{ scale: 0.97 }] }]}>
            <Text style={styles.buttonText}>Open my dashboard</Text><ArrowRightIcon size={18} color="#FFF" />
            <Reanimated.View pointerEvents="none" style={[styles.shine, shineSt]} />
          </Pressable>
        </Reanimated.View>
      </Reanimated.View>
    </ScrollView>
    <Reanimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#FFFFFF' }, whiteSt]} />
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F6F9FE' },
  brandHeader: { paddingTop: 16, paddingHorizontal: 24, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  brand: { fontSize: 12, letterSpacing: 3, fontWeight: '700', color: COLORS.primary },
  centerStage: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 22 },
  card: { width: '100%', maxWidth: 440, padding: 22, alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 26, borderWidth: 1, borderColor: '#E2EAF4', overflow: 'hidden' },
  illustration: { alignSelf: 'stretch', alignItems: 'center', borderRadius: 20, overflow: 'hidden', marginBottom: 18, paddingTop: 16 },
  road: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18 },
  roadLine: { position: 'absolute', left: 30, right: 30, top: 10, height: 3, borderRadius: 2, backgroundColor: '#C9D6E8' },
  stopWrap: { alignItems: 'center', width: 64 },
  stop: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  stopLabel: { fontSize: 10.5, fontWeight: '700', color: '#5B6B82', marginTop: 4 },
  heroBox: { alignItems: 'center', justifyContent: 'flex-end', marginTop: 4 },
  confetto: { position: 'absolute', left: '50%', top: '40%', borderRadius: 1.5 },
  approvedBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, backgroundColor: COLORS.successLight, marginBottom: 14 },
  badgeText: { fontSize: 12, fontWeight: '600', color: COLORS.successDark },
  eyebrow: { fontSize: 10, letterSpacing: 1.2, fontWeight: '700', color: COLORS.successDark, textAlign: 'center', marginBottom: 12 },
  title: { fontSize: 25, lineHeight: 32, fontWeight: '600', color: COLORS.textPrimary, textAlign: 'center' },
  message: { fontSize: 14, lineHeight: 22, color: COLORS.textSecondary, textAlign: 'center', marginTop: 12 },
  buttonWrap: { alignSelf: 'stretch', marginTop: 24 },
  button: { minHeight: 52, backgroundColor: COLORS.primary, borderRadius: 14, padding: 14, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 10, overflow: 'hidden' },
  buttonText: { color: '#FFF', fontSize: 15, fontWeight: '600' },
  shine: { position: 'absolute', top: -20, bottom: -20, left: 0, width: 36, backgroundColor: 'rgba(255,255,255,0.6)' },
});
