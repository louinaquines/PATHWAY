// components/AnimatedSplash.js
// "From campus to company": a short startup story, run on the UI thread with Reanimated.
// 1 School rises, the student (dot) steps out. 2 A gold road draws to the company while
// milestones pop (documents, hours, placement) and the office lights up. 3 The scene folds
// away, the PATHWAY mark springs in with a few sparks and the name types in.
// 4 The mark flies to the first screen's logo spot while a ring opens and the cover fades.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated as LegacyAnimated, Easing as LegacyEasing, Pressable, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { Easing, cancelAnimation, interpolate, Extrapolation, runOnJS, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme';
import { useMotionPreferenceReady, useReducedMotion } from './Motion';
import { AppText as Text } from './AppText';
import PathwayMark from './PathwayMark';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const EMPHASIZED = Easing.bezier(0.2, 0, 0, 1);
const DECEL = Easing.bezier(0.05, 0.7, 0.1, 1);
const SPRING = { damping: 16, stiffness: 120, mass: 1 };
const SOFT = { damping: 12, stiffness: 160 };
const BLUE = '#0B5FD3', GOLD = '#F8AA04', INK = '#0A1631';
const WORD = 'PATHWAY'.split('');

const bez = (t, a, b, c, d) => { 'worklet'; const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };

function Letter({ ch, i, words }) {
  const st = useAnimatedStyle(() => {
    const v = interpolate(words.value, [i * 0.1, i * 0.1 + 0.35], [0, 1], Extrapolation.CLAMP);
    return { opacity: v, transform: [{ translateY: (1 - v) * 10 }] };
  });
  return <Reanimated.Text style={[styles.letter, st]}>{ch}</Reanimated.Text>;
}

function Milestone({ at, travel, x, y, kind }) {
  const st = useAnimatedStyle(() => {
    const v = interpolate(travel.value, [at - 0.04, at + 0.06], [0, 1], Extrapolation.CLAMP);
    return { opacity: v, transform: [{ scale: interpolate(v, [0, 0.7, 1], [0.3, 1.15, 1]) }] };
  });
  const icon = { doc: 'M8 4h6l4 4v12H8z M14 4v4h4', clock: 'M12 5a7 7 0 1 0 0.01 0 M12 8v4l3 2', bag: 'M5 9h14v10H5z M9 9V6h6v3' }[kind];
  return <Reanimated.View style={[styles.milestone, { left: x - 17, top: y - 44 }, st]}>
    <Svg width={20} height={20} viewBox="0 0 24 24"><Path d={icon} stroke={BLUE} strokeWidth={2} fill="none" strokeLinejoin="round" strokeLinecap="round" /></Svg>
    <View style={styles.milestoneCheck}><Svg width={9} height={9} viewBox="0 0 24 24"><Path d="M5 12.5l4.5 4.5L19 7.5" stroke="#FFFFFF" strokeWidth={4} fill="none" strokeLinecap="round" /></Svg></View>
  </Reanimated.View>;
}

function Spark({ i, burst, cx, cy }) {
  const a = (i / 6) * Math.PI * 2 + 0.3;
  const st = useAnimatedStyle(() => ({
    opacity: interpolate(burst.value, [0, 0.2, 1], [0, 1, 0]),
    transform: [{ translateX: Math.cos(a) * 70 * burst.value }, { translateY: Math.sin(a) * 70 * burst.value }, { scale: interpolate(burst.value, [0, 1], [1, 0.4]) }],
  }));
  return <Reanimated.View style={[styles.spark, { left: cx - 4, top: cy - 4, backgroundColor: i % 2 ? GOLD : '#93C5FD' }, st]} />;
}

export default function AnimatedSplash({ appReady, destination, progress: legacyProgress, targetFrame, onComplete }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const preferenceReady = useMotionPreferenceReady();
  const rootRef = useRef(null);
  const [rootOffset, setRootOffset] = useState(null);
  const [storyDone, setStoryDone] = useState(false);
  const [skippable, setSkippable] = useState(false);
  const flying = useRef(false);
  const onCompleteRef = useRef(onComplete); onCompleteRef.current = onComplete;

  const logoSize = Math.min(180, Math.max(150, w * 0.44));
  const startLeft = (w - logoSize) / 2, startTop = h * 0.36 - logoSize / 2;
  const toLogin = destination === 'Login';
  const target = toLogin
    ? (targetFrame && rootOffset ? { left: targetFrame.x - rootOffset.x, top: targetFrame.y - rootOffset.y, size: targetFrame.width || 40 } : null)
    : { left: (w - 38) / 2, top: insets.top + 13, size: 38 };

  // Road from the school door (left) to the office door (right).
  const P = useMemo(() => ({ x: [w * 0.2, w * 0.32, w * 0.66, w * 0.8], y: [h * 0.66, h * 0.44, h * 0.86, h * 0.6] }), [w, h]);
  const road = `M ${P.x[0]} ${P.y[0]} C ${P.x[1]} ${P.y[1]}, ${P.x[2]} ${P.y[2]}, ${P.x[3]} ${P.y[3]}`;
  const roadLen = useMemo(() => { let L = 0, px = P.x[0], py = P.y[0]; for (let i = 1; i <= 60; i++) { const t = i / 60; const x = bez(t, ...P.x), y = bez(t, ...P.y); L += Math.hypot(x - px, y - py); px = x; py = y; } return L; }, [P]);
  const at = t => ({ x: bez(t, ...P.x), y: bez(t, ...P.y) });

  const scene1 = useSharedValue(0), travel = useSharedValue(0), lights = useSharedValue(0);
  const fold = useSharedValue(0), logo = useSharedValue(0), burst = useSharedValue(0), words = useSharedValue(0);
  const breathe = useSharedValue(1), fly = useSharedValue(0), ring = useSharedValue(0), cover = useSharedValue(1);

  const legacyTo = (v, d) => legacyProgress && LegacyAnimated.timing(legacyProgress, { toValue: v, duration: d, easing: LegacyEasing.out(LegacyEasing.cubic), useNativeDriver: false }).start();
  const done = () => onCompleteRef.current?.();

  // Scenes 1-3
  useEffect(() => {
    if (!preferenceReady) return undefined;
    if (reducedMotion) { fold.value = 1; logo.value = 1; words.value = 1; legacyProgress?.setValue(0.24); setStoryDone(true); return undefined; }
    scene1.value = withTiming(1, { duration: 800, easing: DECEL });
    travel.value = withDelay(800, withTiming(1, { duration: 1300, easing: Easing.inOut(Easing.cubic) }));
    lights.value = withDelay(1950, withTiming(1, { duration: 450 }));
    fold.value = withDelay(2300, withTiming(1, { duration: 600, easing: EMPHASIZED }));
    logo.value = withDelay(2450, withSpring(1, SOFT));
    burst.value = withDelay(2550, withTiming(1, { duration: 700, easing: DECEL }));
    words.value = withDelay(2650, withTiming(1.3, { duration: 900, easing: EMPHASIZED }, f => { if (f) runOnJS(setStoryDone)(true); }));
    legacyTo(0.24, 900);
    const t = setTimeout(() => setSkippable(true), 1000);
    return () => clearTimeout(t);
  }, [preferenceReady, reducedMotion]);

  // Hold with a gentle breath if the app isn't ready yet
  useEffect(() => {
    if (!storyDone || reducedMotion) return;
    if (!(appReady && target)) breathe.value = withRepeat(withSequence(withTiming(1.04, { duration: 700 }), withTiming(1, { duration: 700 })), -1, false);
  }, [storyDone, appReady, !!target]);

  // Scene 4
  useEffect(() => {
    if (!storyDone || !appReady || !target || flying.current) return;
    flying.current = true;
    if (reducedMotion) { legacyProgress?.setValue(1); done(); return; }
    cancelAnimation(breathe); breathe.value = withTiming(1, { duration: 150 });
    words.value = withTiming(0, { duration: 260 });
    fly.value = withDelay(250, withSpring(1, SPRING));
    ring.value = withDelay(380, withTiming(1, { duration: 850, easing: DECEL }));
    cover.value = withDelay(520, withTiming(0, { duration: 650, easing: EMPHASIZED }, f => { if (f) runOnJS(done)(); }));
    legacyTo(1, 1100);
  }, [storyDone, appReady, target?.left, target?.top]);

  const skip = () => {
    if (!skippable || storyDone) return;
    [scene1, travel, lights, fold, logo, burst].forEach(v => { cancelAnimation(v); v.value = 1; });
    cancelAnimation(words); words.value = 1.3;
    setStoryDone(true);
  };

  // Styles
  const schoolSt = useAnimatedStyle(() => ({ opacity: interpolate(scene1.value, [0, 1], [0, 1]) * (1 - fold.value), transform: [{ translateY: (1 - scene1.value) * 40 - fold.value * 30 }, { translateX: -fold.value * 40 }] }));
  const officeSt = useAnimatedStyle(() => ({ opacity: interpolate(travel.value, [0.5, 0.9], [0, 1], Extrapolation.CLAMP) * (1 - fold.value), transform: [{ translateY: interpolate(travel.value, [0.5, 0.9], [30, 0], Extrapolation.CLAMP) - fold.value * 30 }, { translateX: fold.value * 40 }] }));
  const windowsSt = useAnimatedStyle(() => ({ opacity: lights.value }));
  const sunSt = useAnimatedStyle(() => ({ opacity: scene1.value * 0.9 * (1 - fold.value * 0.6) }));
  const roadProps = useAnimatedProps(() => ({ strokeDashoffset: roadLen * (1 - travel.value) }));
  const roadSt = useAnimatedStyle(() => ({ opacity: 1 - fold.value, transform: [{ scale: 1 - fold.value * 0.25 }] }));
  const dotSt = useAnimatedStyle(() => {
    const t = travel.value;
    return {
      opacity: interpolate(scene1.value, [0.5, 1], [0, 1], Extrapolation.CLAMP) * (1 - fold.value),
      transform: [{ translateX: bez(t, P.x[0], P.x[1], P.x[2], P.x[3]) - 9 }, { translateY: bez(t, P.y[0], P.y[1], P.y[2], P.y[3]) - 9 }, { scale: interpolate(scene1.value, [0.5, 0.8, 1], [0, 1.3, 1], Extrapolation.CLAMP) }],
    };
  });
  const markSt = useAnimatedStyle(() => {
    const s = target ? target.size / logoSize : 0.2;
    const dx = target ? target.left - startLeft - (logoSize - target.size) / 2 : 0;
    const dy = target ? target.top - startTop - (logoSize - target.size) / 2 : 0;
    return {
      opacity: Math.min(1, logo.value) * interpolate(fly.value, [0, 0.9, 1], [1, 1, toLogin ? 1 : 0]),
      transform: [{ translateX: fly.value * dx }, { translateY: fly.value * dy }, { scale: interpolate(logo.value, [0, 1], [0.4, 1]) * breathe.value * interpolate(fly.value, [0, 1], [1, s]) }, { rotate: `${(1 - Math.min(1, logo.value)) * -12}deg` }],
    };
  });
  const coverSt = useAnimatedStyle(() => ({ opacity: cover.value }));
  const ringSt = useAnimatedStyle(() => ({ opacity: interpolate(ring.value, [0, 0.15, 1], [0, 0.6, 0]), transform: [{ scale: interpolate(ring.value, [0, 1], [0.5, Math.max(w, h) / 80]) }] }));
  const tagSt = useAnimatedStyle(() => ({ opacity: interpolate(words.value, [0.8, 1.3], [0, 1], Extrapolation.CLAMP) }));

  const school = { x: P.x[0] - 34, y: P.y[0] - 70 }, office = { x: P.x[3] - 26, y: P.y[3] - 92 };
  const stones = [{ t: 0.3, kind: 'doc' }, { t: 0.55, kind: 'clock' }, { t: 0.8, kind: 'bag' }];

  return (
    <Pressable ref={rootRef} onPress={skip} onLayout={() => rootRef.current?.measureInWindow?.((x, y) => setRootOffset({ x, y }))} accessibilityViewIsModal accessibilityLabel="PATHWAY starting" accessibilityHint="Tap to skip" style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.primaryDeep} />
      <Reanimated.View pointerEvents="none" style={[styles.cover, coverSt]}>
        {/* Sunrise glow */}
        <Reanimated.View style={[styles.sun, { top: h * 0.72, left: -w * 0.2, width: w * 1.4, height: w * 1.4, borderRadius: w * 0.7 }, sunSt]} />
        {/* Road */}
        <Reanimated.View style={[StyleSheet.absoluteFill, roadSt]}>
          <Svg width={w} height={h}>
            <Path d={road} stroke="#E6EEFA" strokeWidth={14} strokeLinecap="round" fill="none" />
            <AnimatedPath d={road} stroke={GOLD} strokeWidth={5} strokeLinecap="round" fill="none" strokeDasharray={`${roadLen} ${roadLen}`} animatedProps={roadProps} />
          </Svg>
        </Reanimated.View>
        {/* School */}
        <Reanimated.View style={[styles.abs, { left: school.x, top: school.y }, schoolSt]}>
          <Svg width={68} height={70} viewBox="0 0 68 70">
            <Path d="M6 30 L34 12 L62 30 Z" fill="#FFFFFF" stroke={BLUE} strokeWidth={2.5} strokeLinejoin="round" />
            <Rect x={10} y={30} width={48} height={36} fill="#FFFFFF" stroke={BLUE} strokeWidth={2.5} />
            <Rect x={28} y={46} width={12} height={20} rx={2} fill={BLUE} />
            <Rect x={15} y={38} width={8} height={8} rx={1.5} fill="#C7DBFA" /><Rect x={45} y={38} width={8} height={8} rx={1.5} fill="#C7DBFA" />
            <Path d="M34 12 V2" stroke={BLUE} strokeWidth={2} strokeLinecap="round" /><Path d="M34 2 L46 5 L34 8 Z" fill={GOLD} />
          </Svg>
        </Reanimated.View>
        {/* Office */}
        <Reanimated.View style={[styles.abs, { left: office.x, top: office.y }, officeSt]}>
          <Svg width={56} height={92} viewBox="0 0 56 92">
            <Rect x={4} y={4} width={48} height={84} rx={4} fill="#FFFFFF" stroke={BLUE} strokeWidth={2.5} />
            {[0, 1, 2, 3, 4].map(r => [0, 1].map(c => <Rect key={`${r}${c}`} x={13 + c * 19} y={14 + r * 13} width={11} height={8} rx={1.5} fill="#E6EEFA" />))}
            <Rect x={22} y={74} width={12} height={14} rx={2} fill={BLUE} />
          </Svg>
          <Reanimated.View style={[StyleSheet.absoluteFill, windowsSt]}>
            <Svg width={56} height={92} viewBox="0 0 56 92">{[0, 1, 2, 3, 4].map(r => [0, 1].map(c => <Rect key={`${r}${c}`} x={13 + c * 19} y={14 + r * 13} width={11} height={8} rx={1.5} fill={(r + c) % 3 ? '#FCD34D' : GOLD} />))}</Svg>
          </Reanimated.View>
        </Reanimated.View>
        {/* Milestones */}
        {stones.map(s => { const p = at(s.t); return <Milestone key={s.kind} at={s.t} travel={travel} x={p.x} y={p.y} kind={s.kind} />; })}
        {/* Student */}
        <Reanimated.View style={[styles.dot, dotSt]} />
        {/* Sparks + name */}
        {[0, 1, 2, 3, 4, 5].map(i => <Spark key={i} i={i} burst={burst} cx={w / 2} cy={startTop + logoSize / 2} />)}
        <View style={[styles.wordRow, { top: startTop + logoSize + 20 }]}>{WORD.map((ch, i) => <Letter key={i} ch={ch} i={i} words={words} />)}</View>
        <Reanimated.Text style={[styles.tagline, { top: startTop + logoSize + 52 }, tagSt]}>Your path from learning to experience</Reanimated.Text>
        {skippable && !storyDone && <Text style={styles.skip}>Tap to skip</Text>}
      </Reanimated.View>
      {target && <Reanimated.View pointerEvents="none" style={[styles.ring, { left: target.left + target.size / 2 - 40, top: target.top + target.size / 2 - 40 }, ringSt]} />}
      <Reanimated.View pointerEvents="none" style={[styles.abs, { left: startLeft, top: startTop, width: logoSize, height: logoSize }, markSt]}>
        <PathwayMark size="100%" decorative />
      </Reanimated.View>
    </Pressable>
  );
}

export function StartupMarkHold() {
  const { width } = useWindowDimensions();
  const size = Math.min(180, Math.max(150, width * 0.44));
  return <View style={styles.holdRoot}>
    <StatusBar barStyle="dark-content" backgroundColor={COLORS.primaryDeep} />
    <PathwayMark size={size} decorative style={{ marginBottom: 18 }} />
    <Text style={[styles.letter, { letterSpacing: 6 }]}>PATHWAY</Text>
  </View>;
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, overflow: 'hidden', backgroundColor: 'transparent', zIndex: 100 },
  cover: { ...StyleSheet.absoluteFillObject, backgroundColor: COLORS.primaryDeep },
  abs: { position: 'absolute' },
  sun: { position: 'absolute', backgroundColor: '#FFF3D1' },
  dot: { position: 'absolute', left: 0, top: 0, width: 18, height: 18, borderRadius: 9, backgroundColor: BLUE, borderWidth: 3, borderColor: '#FFFFFF' },
  milestone: { position: 'absolute', width: 34, height: 34, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1.5, borderColor: '#C7DBFA', alignItems: 'center', justifyContent: 'center' },
  milestoneCheck: { position: 'absolute', right: -5, top: -5, width: 15, height: 15, borderRadius: 8, backgroundColor: '#10B981', alignItems: 'center', justifyContent: 'center' },
  spark: { position: 'absolute', width: 8, height: 8, borderRadius: 4 },
  wordRow: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 4 },
  letter: { color: INK, fontSize: 20, fontWeight: '800', letterSpacing: 2 },
  tagline: { position: 'absolute', left: 24, right: 24, textAlign: 'center', color: COLORS.textSecondary, fontSize: 13, fontWeight: '500' },
  skip: { position: 'absolute', bottom: 40, alignSelf: 'center', color: COLORS.textMuted, fontSize: 12.5 },
  ring: { position: 'absolute', width: 80, height: 80, borderRadius: 40, borderWidth: 3, borderColor: '#93C5FD' },
  holdRoot: { flex: 1, backgroundColor: COLORS.primaryDeep, alignItems: 'center', justifyContent: 'center' },
});
