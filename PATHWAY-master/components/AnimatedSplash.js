// components/AnimatedSplash.js
// "From campus to company", about 4s, all on the UI thread (Reanimated).
// Design: one centred stage on a thin horizon. Start (school) and goal (office) are both
// shown first, so the goal is clear. A pale path appears ahead of the student and turns gold
// behind them. Milestone pins change from grey to blue with a check as they are reached.
// The office lights up floor by floor. Then the scene gathers into the student dot,
// which grows into the PATHWAY mark: the student becomes PATHWAY.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated as LegacyAnimated, Easing as LegacyEasing, Pressable, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { Easing, Extrapolation, cancelAnimation, interpolate, interpolateColor, runOnJS, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme';
import { useMotionPreferenceReady, useReducedMotion } from './Motion';
import { AppText as Text } from './AppText';
import PathwayMark from './PathwayMark';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
const C = Extrapolation.CLAMP;
const EMPHASIZED = Easing.bezier(0.2, 0, 0, 1);
const DECEL = Easing.bezier(0.05, 0.7, 0.1, 1);
const WALK = Easing.bezier(0.45, 0, 0.25, 1);
const SPRING = { damping: 16, stiffness: 120, mass: 1 };
const POP = { damping: 11, stiffness: 170 };
const BLUE = '#0B5FD3', GOLD = '#F8AA04', INK = '#0A1631', LINE = '#DCE6F5', MUTED = '#9AA8BC';
const WORD = 'PATHWAY'.split('');
const ICONS = { doc: 'M8 4h6l4 4v12H8z M14 4v4h4', clock: 'M12 5a7 7 0 1 0 0.01 0 M12 8.5v3.5l2.5 1.5', bag: 'M5 9h14v10H5z M9 9V6.5h6V9' };

const bez = (t, a, b, c, d) => { 'worklet'; const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };

function Pin({ t, travel, fold, x, y, kind }) {
  const wrap = useAnimatedStyle(() => {
    const seen = interpolate(Math.min(1, travel.value * 1.2), [t - 0.06, t + 0.04], [0, 1], C);
    return { opacity: seen * (1 - fold.value), transform: [{ scale: interpolate(seen, [0, 1], [0.6, 1]) * (1 - fold.value * 0.4) }] };
  });
  const ring = useAnimatedStyle(() => ({ borderColor: interpolateColor(interpolate(travel.value, [t - 0.02, t + 0.03], [0, 1], C), [0, 1], [LINE, BLUE]) }));
  const blueIcon = useAnimatedStyle(() => ({ opacity: interpolate(travel.value, [t - 0.02, t + 0.03], [0, 1], C) }));
  const check = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(travel.value, [t, t + 0.04, t + 0.08], [0, 1.25, 1], C) }] }));
  const icon = c => <Svg width={15} height={15} viewBox="0 0 24 24"><Path d={ICONS[kind]} stroke={c} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" /></Svg>;
  return <Reanimated.View style={[styles.pin, { left: x - 14, top: y - 14 }, wrap, ring]}>
    {icon(MUTED)}
    <Reanimated.View style={[StyleSheet.absoluteFill, styles.center, blueIcon]}>{icon(BLUE)}</Reanimated.View>
    <Reanimated.View style={[styles.pinCheck, check]}><Svg width={8} height={8} viewBox="0 0 24 24"><Path d="M5 12.5l4.5 4.5L19 7.5" stroke="#FFFFFF" strokeWidth={4} fill="none" strokeLinecap="round" /></Svg></Reanimated.View>
  </Reanimated.View>;
}

function WindowRow({ row, lights }) {
  const k = 4 - row; // bottom floor first
  const st = useAnimatedStyle(() => ({ opacity: interpolate(lights.value, [k * 0.14, k * 0.14 + 0.35], [0, 1], C) }));
  return <Reanimated.View style={[StyleSheet.absoluteFill, st]}>
    <Svg width={60} height={99} viewBox="0 0 56 92">{[0, 1].map(c => <Rect key={c} x={13 + c * 19} y={14 + row * 13} width={11} height={8} rx={1.5} fill={(row + c) % 2 ? GOLD : '#FCD34D'} />)}</Svg>
  </Reanimated.View>;
}

function Ray({ i, burst, cx, cy }) {
  const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
  const st = useAnimatedStyle(() => {
    const d = 58 + burst.value * 34;
    return {
      opacity: interpolate(burst.value, [0, 0.15, 1], [0, 1, 0]),
      transform: [{ translateX: Math.cos(a) * d }, { translateY: Math.sin(a) * d }, { rotate: `${a + Math.PI / 2}rad` }, { scaleY: interpolate(burst.value, [0, 0.3, 1], [0.3, 1, 0.4]) }],
    };
  });
  return <Reanimated.View style={[styles.ray, { left: cx - 1.5, top: cy - 6, backgroundColor: i % 2 ? GOLD : '#93C5FD' }, st]} />;
}

function Letter({ ch, i, words }) {
  const st = useAnimatedStyle(() => {
    const v = interpolate(words.value, [i * 0.09, i * 0.09 + 0.35], [0, 1], C);
    return { opacity: v, transform: [{ translateY: (1 - v) * 8 }] };
  });
  return <Reanimated.Text style={[styles.letter, st]}>{ch}</Reanimated.Text>;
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

  // Stage geometry: one centred composition
  const gy = h * 0.56;                                  // horizon
  const sx = w * 0.18, ox = w * 0.82;                   // school / office doors
  const rise = Math.min(h * 0.17, 150);
  const P = useMemo(() => ({ x: [sx, w * 0.36, w * 0.64, ox], y: [gy, gy - rise * 1.33, gy - rise * 1.33, gy] }), [w, h]);
  const cx = w / 2, cy = gy - rise;                     // arc apex = where the mark is born
  const logoSize = Math.min(168, Math.max(140, w * 0.4));
  const startLeft = cx - logoSize / 2, startTop = cy - logoSize / 2;
  const road = `M ${P.x[0]} ${P.y[0]} C ${P.x[1]} ${P.y[1]}, ${P.x[2]} ${P.y[2]}, ${P.x[3]} ${P.y[3]}`;
  const roadLen = useMemo(() => { let L = 0, px = P.x[0], py = P.y[0]; for (let i = 1; i <= 80; i++) { const t = i / 80; const x = bez(t, ...P.x), y = bez(t, ...P.y); L += Math.hypot(x - px, y - py); px = x; py = y; } return L; }, [P]);
  const pt = t => ({ x: bez(t, ...P.x), y: bez(t, ...P.y) });

  const toLogin = destination === 'Login';
  const target = toLogin
    ? (targetFrame && rootOffset ? { left: targetFrame.x - rootOffset.x, top: targetFrame.y - rootOffset.y, size: targetFrame.width || 40 } : null)
    : { left: (w - 38) / 2, top: insets.top + 13, size: 38 };

  const horizon = useSharedValue(0), school = useSharedValue(0), office = useSharedValue(0), dotIn = useSharedValue(0);
  const travel = useSharedValue(0), lights = useSharedValue(0), fold = useSharedValue(0), gather = useSharedValue(0);
  const logo = useSharedValue(0), burst = useSharedValue(0), words = useSharedValue(0);
  const breathe = useSharedValue(1), fly = useSharedValue(0), ring = useSharedValue(0), cover = useSharedValue(1);

  const legacyTo = (v, d) => legacyProgress && LegacyAnimated.timing(legacyProgress, { toValue: v, duration: d, easing: LegacyEasing.out(LegacyEasing.cubic), useNativeDriver: false }).start();
  const done = () => onCompleteRef.current?.();

  // The story
  useEffect(() => {
    if (!preferenceReady) return undefined;
    if (reducedMotion) { fold.value = 1; gather.value = 1; logo.value = 1; words.value = 1.3; legacyProgress?.setValue(0.24); setStoryDone(true); return undefined; }
    horizon.value = withTiming(1, { duration: 600, easing: EMPHASIZED });
    school.value = withDelay(150, withTiming(1, { duration: 650, easing: DECEL }));
    office.value = withDelay(380, withTiming(1, { duration: 650, easing: DECEL }));
    dotIn.value = withDelay(750, withSpring(1, POP));
    travel.value = withDelay(1000, withTiming(1, { duration: 1500, easing: WALK }));
    lights.value = withDelay(2450, withTiming(1, { duration: 650 }));
    fold.value = withDelay(3000, withTiming(1, { duration: 550, easing: EMPHASIZED }));
    gather.value = withDelay(3000, withTiming(1, { duration: 600, easing: EMPHASIZED }));
    logo.value = withDelay(3450, withSpring(1, SPRING));
    burst.value = withDelay(3520, withTiming(1, { duration: 750, easing: DECEL }));
    words.value = withDelay(3650, withTiming(1.3, { duration: 900, easing: EMPHASIZED }, f => { if (f) runOnJS(setStoryDone)(true); }));
    const t1 = setTimeout(() => legacyTo(0.24, 900), 3400);
    const t2 = setTimeout(() => setSkippable(true), 800);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [preferenceReady, reducedMotion]);

  // Gentle breath while the app finishes loading
  useEffect(() => {
    if (!storyDone || reducedMotion) return;
    if (!(appReady && target)) breathe.value = withRepeat(withSequence(withTiming(1.035, { duration: 800 }), withTiming(1, { duration: 800 })), -1, false);
  }, [storyDone, appReady, !!target]);

  // Hand-off to the first screen
  useEffect(() => {
    if (!storyDone || !appReady || !target || flying.current) return;
    flying.current = true;
    if (reducedMotion) { legacyProgress?.setValue(1); done(); return; }
    cancelAnimation(breathe); breathe.value = withTiming(1, { duration: 150 });
    words.value = withTiming(0, { duration: 240 });
    fly.value = withDelay(220, withSpring(1, SPRING));
    ring.value = withDelay(620, withTiming(1, { duration: 700, easing: DECEL }));
    cover.value = withDelay(450, withTiming(0, { duration: 650, easing: EMPHASIZED }, f => { if (f) runOnJS(done)(); }));
    legacyTo(1, 1100);
  }, [storyDone, appReady, target?.left, target?.top]);

  const skip = () => {
    if (!skippable || storyDone) return;
    [horizon, school, office, dotIn, travel, lights, fold, gather, logo, burst].forEach(v => { cancelAnimation(v); v.value = 1; });
    burst.value = 0; cancelAnimation(words); words.value = 1.3;
    legacyProgress?.setValue(0.24);
    setStoryDone(true);
  };

  // Styles
  const sBox = { x: sx - 34, y: gy - 70 }, oBox = { x: ox - 30, y: gy - 99 };
  const toCentre = (v, x0, y0, f) => { 'worklet'; return [{ translateX: f * (cx - x0) }, { translateY: v + f * (cy - y0) }, { scale: 1 - f * 0.75 }]; };
  const horizonSt = useAnimatedStyle(() => ({ opacity: 1 - fold.value, transform: [{ scaleX: horizon.value * (1 - fold.value * 0.6) }] }));
  const schoolSt = useAnimatedStyle(() => ({ opacity: school.value * (1 - fold.value), transform: toCentre((1 - school.value) * 26, sx, gy - 35, fold.value) }));
  const officeSt = useAnimatedStyle(() => ({ opacity: office.value * (1 - fold.value), transform: toCentre((1 - office.value) * 26, ox, gy - 50, fold.value) }));
  const glowSt = useAnimatedStyle(() => ({ opacity: lights.value * (1 - fold.value), transform: [{ scale: 0.6 + lights.value * 0.4 }] }));
  const roadSt = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, fold.value * 1.5) }));
  const trackProps = useAnimatedProps(() => ({ strokeDashoffset: roadLen * (1 - Math.min(1, travel.value * 1.2)) }));
  const goldProps = useAnimatedProps(() => ({ strokeDashoffset: roadLen * (1 - travel.value) }));
  const dotSt = useAnimatedStyle(() => {
    const t = travel.value, g = gather.value;
    const bx = bez(t, P.x[0], P.x[1], P.x[2], P.x[3]), by = bez(t, P.y[0], P.y[1], P.y[2], P.y[3]);
    return {
      opacity: Math.min(1, dotIn.value) * (1 - Math.min(1, logo.value * 1.6)),
      transform: [{ translateX: bx + (cx - bx) * g - 14 }, { translateY: by + (cy - by) * g - 14 }, { scale: Math.max(0, dotIn.value) * (1 + g * 0.9) }],
    };
  });
  const markSt = useAnimatedStyle(() => {
    const s = target ? target.size / logoSize : 0.2;
    const dx = target ? target.left - startLeft - (logoSize - target.size) / 2 : 0;
    const dy = target ? target.top - startTop - (logoSize - target.size) / 2 : 0;
    return {
      opacity: Math.min(1, logo.value * 1.4) * interpolate(fly.value, [0, 0.85, 1], [1, 1, 0], C),
      transform: [{ translateX: fly.value * dx }, { translateY: fly.value * dy }, { scale: interpolate(logo.value, [0, 1], [0.18, 1]) * breathe.value * interpolate(fly.value, [0, 1], [1, s]) }, { rotate: `${(1 - Math.min(1, logo.value)) * -10}deg` }],
    };
  });
  const tagSt = useAnimatedStyle(() => ({ opacity: interpolate(words.value, [0.8, 1.3], [0, 1], C), transform: [{ translateY: interpolate(words.value, [0.8, 1.3], [6, 0], C) }] }));
  const coverSt = useAnimatedStyle(() => ({ opacity: cover.value }));
  const ringMax = ((target?.size || 38) * 2.4) / 80;
  const ringSt = useAnimatedStyle(() => ({ opacity: interpolate(ring.value, [0, 0.2, 1], [0, 0.55, 0]), transform: [{ scale: interpolate(ring.value, [0, 1], [0.35, ringMax]) }] }));

  const pins = [{ t: 0.28, kind: 'doc' }, { t: 0.5, kind: 'clock' }, { t: 0.72, kind: 'bag' }];

  return (
    <Pressable ref={rootRef} onPress={skip} onLayout={() => rootRef.current?.measureInWindow?.((x, y) => setRootOffset({ x, y }))} accessibilityViewIsModal accessibilityLabel="PATHWAY starting" accessibilityHint="Tap to skip" style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.primaryDeep} />
      <Reanimated.View pointerEvents="none" style={[styles.cover, coverSt]}>
        {/* Goal glow behind the office */}
        <Reanimated.View style={[styles.abs, { left: ox - 120, top: gy - 170, width: 240, height: 240 }, glowSt]}>
          <Svg width={240} height={240}><Defs><RadialGradient id="g" cx="120" cy="120" r="120" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={GOLD} stopOpacity="0.28" /><Stop offset="1" stopColor={GOLD} stopOpacity="0" /></RadialGradient></Defs><Circle cx={120} cy={120} r={120} fill="url(#g)" /></Svg>
        </Reanimated.View>
        {/* Horizon */}
        <Reanimated.View style={[styles.horizon, { top: gy, left: w * 0.06, width: w * 0.88 }, horizonSt]} />
        {/* Path: pale ahead, gold behind the student */}
        <Reanimated.View style={[StyleSheet.absoluteFill, roadSt]}>
          <Svg width={w} height={h}>
            <AnimatedPath d={road} stroke="#E3EBF7" strokeWidth={10} strokeLinecap="round" fill="none" strokeDasharray={`${roadLen} ${roadLen}`} animatedProps={trackProps} />
            <AnimatedPath d={road} stroke={GOLD} strokeWidth={4} strokeLinecap="round" fill="none" strokeDasharray={`${roadLen} ${roadLen}`} animatedProps={goldProps} />
          </Svg>
        </Reanimated.View>
        {/* School */}
        <Reanimated.View style={[styles.abs, { left: sBox.x, top: sBox.y }, schoolSt]}>
          <Svg width={68} height={70} viewBox="0 0 68 70">
            <Path d="M6 30 L34 13 L62 30 Z" fill="#FFFFFF" stroke={BLUE} strokeWidth={2.5} strokeLinejoin="round" />
            <Rect x={10} y={30} width={48} height={39} fill="#FFFFFF" stroke={BLUE} strokeWidth={2.5} strokeLinejoin="round" />
            <Rect x={28} y={49} width={12} height={20} rx={2} fill={BLUE} />
            <Rect x={15} y={38} width={8} height={8} rx={1.5} fill="#C7DBFA" /><Rect x={45} y={38} width={8} height={8} rx={1.5} fill="#C7DBFA" />
            <Path d="M34 13 V2" stroke={BLUE} strokeWidth={2} strokeLinecap="round" /><Path d="M34 2 L45 5 L34 8 Z" fill={GOLD} />
          </Svg>
        </Reanimated.View>
        {/* Office */}
        <Reanimated.View style={[styles.abs, { left: oBox.x, top: oBox.y, width: 60, height: 99 }, officeSt]}>
          <Svg width={60} height={99} viewBox="0 0 56 92">
            <Rect x={4} y={4} width={48} height={87} rx={4} fill="#FFFFFF" stroke={BLUE} strokeWidth={2.5} />
            {[0, 1, 2, 3, 4].map(r => [0, 1].map(c => <Rect key={`${r}${c}`} x={13 + c * 19} y={14 + r * 13} width={11} height={8} rx={1.5} fill="#E6EEFA" />))}
            <Rect x={22} y={77} width={12} height={14} rx={2} fill={BLUE} />
          </Svg>
          {[0, 1, 2, 3, 4].map(r => <WindowRow key={r} row={r} lights={lights} />)}
        </Reanimated.View>
        {/* Milestones */}
        {pins.map(p => { const q = pt(p.t); return <Pin key={p.kind} t={p.t} travel={travel} fold={fold} x={q.x} y={q.y} kind={p.kind} />; })}
        {/* Student */}
        <Reanimated.View style={[styles.dotWrap, dotSt]}><View style={styles.dot} /></Reanimated.View>
        {/* Birth of the mark */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <Ray key={i} i={i} burst={burst} cx={cx} cy={cy} />)}
        <View style={[styles.wordRow, { top: startTop + logoSize + 18 }]}>{WORD.map((ch, i) => <Letter key={i} ch={ch} i={i} words={words} />)}</View>
        <Reanimated.Text style={[styles.tagline, { top: startTop + logoSize + 50 }, tagSt]}>Your path from learning to experience</Reanimated.Text>
        {skippable && !storyDone && <Text style={[styles.skip, { bottom: insets.bottom + 28 }]}>Tap to skip</Text>}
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
  const size = Math.min(168, Math.max(140, width * 0.4));
  return <View style={styles.holdRoot}>
    <StatusBar barStyle="dark-content" backgroundColor={COLORS.primaryDeep} />
    <PathwayMark size={size} decorative style={{ marginBottom: 18 }} />
    <Text style={styles.letter}>PATHWAY</Text>
  </View>;
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, overflow: 'hidden', backgroundColor: 'transparent', zIndex: 100 },
  cover: { ...StyleSheet.absoluteFillObject, backgroundColor: COLORS.primaryDeep },
  abs: { position: 'absolute' },
  center: { alignItems: 'center', justifyContent: 'center' },
  horizon: { position: 'absolute', height: 2, borderRadius: 1, backgroundColor: LINE },
  pin: { position: 'absolute', width: 28, height: 28, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  pinCheck: { position: 'absolute', right: -4, top: -4, width: 13, height: 13, borderRadius: 7, backgroundColor: '#10B981', borderWidth: 1.5, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  dotWrap: { position: 'absolute', left: 0, top: 0, width: 28, height: 28, borderRadius: 14, backgroundColor: 'rgba(11,95,211,0.14)', alignItems: 'center', justifyContent: 'center' },
  dot: { width: 15, height: 15, borderRadius: 8, backgroundColor: BLUE, borderWidth: 2.5, borderColor: '#FFFFFF' },
  ray: { position: 'absolute', width: 3, height: 12, borderRadius: 2 },
  wordRow: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 5 },
  letter: { color: INK, fontSize: 20, fontWeight: '800', letterSpacing: 2 },
  tagline: { position: 'absolute', left: 24, right: 24, textAlign: 'center', color: COLORS.textSecondary, fontSize: 13, fontWeight: '500' },
  skip: { position: 'absolute', alignSelf: 'center', color: COLORS.textMuted, fontSize: 12.5 },
  ring: { position: 'absolute', width: 80, height: 80, borderRadius: 40, borderWidth: 2.5, borderColor: '#93C5FD' },
  holdRoot: { flex: 1, backgroundColor: COLORS.primaryDeep, alignItems: 'center', justifyContent: 'center' },
});
