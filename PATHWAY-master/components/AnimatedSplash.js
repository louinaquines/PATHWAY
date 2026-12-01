// components/AnimatedSplash.js
// "From home to work", about 6s, runs on the UI thread (Reanimated).
// 1 Stage: a thin horizon draws; the home (start) and the office (goal) rise.
// 2 Walk: the student walks from home to work, with a step bob, a slight sway and a
//   ground shadow; the gold road fills behind him; milestone signs check off as he passes.
// 3 Goal: the office lights up floor by floor; a gold flash; he becomes the graduate,
//   who cheers (shakes) with confetti.
// 4 Brand: home and work come together at the centre and become the
//   PATHWAY mark; rays, then the name types in.
// 5 Hand-off: the mark flies to the first screen's logo spot, a small ring pulses, the cover fades.
// WALK_FRAMES: replace the single image with sprite frames when the real walk cycle arrives.
import React, { useEffect, useRef, useState } from 'react';
import { Animated as LegacyAnimated, Easing as LegacyEasing, Image, Pressable, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { Easing, Extrapolation, cancelAnimation, interpolate, interpolateColor, runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme';
import { useMotionPreferenceReady, useReducedMotion } from './Motion';
import { AppText as Text } from './AppText';
import PathwayMark from './PathwayMark';
import { useSplashSounds } from './SplashSounds';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Real walk cycle: 23 frames (6 x 4 sheet) cut from a generated clip, frames 182 x 264 px, 8px gaps.
const WALK_SHEET = require('../assets/pathway-guide-walk-sheet.webp');
const WALK = { cols: 6, rows: 4, frames: 23, fw: 182, fh: 264, gap: 8 };
const GRAD_IMG = require('../assets/pathway-guide-graduate.png');  // 467 x 613
const C = Extrapolation.CLAMP;
const EMPHASIZED = Easing.bezier(0.2, 0, 0, 1);
const DECEL = Easing.bezier(0.05, 0.7, 0.1, 1);
const SPRING = { damping: 16, stiffness: 120, mass: 1 };
const POP = { damping: 10, stiffness: 160 };
const BLUE = '#0B5FD3', GOLD = '#F8AA04', INK = '#0A1631', LINE = '#DCE6F5', MUTED = '#9AA8BC';
const WORD = 'PATHWAY'.split('');
const ICONS = { doc: 'M8 4h6l4 4v12H8z M14 4v4h4', clock: 'M12 5a7 7 0 1 0 0.01 0 M12 8.5v3.5l2.5 1.5', bag: 'M5 9h14v10H5z M9 9V6.5h6V9' };
const CONFETTI = Array.from({ length: 16 }, (_, i) => {
  const r = Math.sin(i * 12.9898) * 43758.5453, f = r - Math.floor(r);
  const a = -Math.PI / 2 + (i / 15 - 0.5) * 2.4;
  return { vx: Math.cos(a) * (90 + f * 60), vy: Math.sin(a) * (150 + f * 70), spin: (f - 0.5) * 720, c: [GOLD, BLUE, '#93C5FD', '#FCD34D'][i % 4], w: i % 3 ? 6 : 4, h: i % 3 ? 10 : 4 };
});

function Sign({ walkX, boyIn, fold, x, y, kind }) {
  const wrap = useAnimatedStyle(() => ({ opacity: boyIn.value * interpolate(walkX.value, [x - 110, x - 60], [0, 1], C) * (1 - fold.value), transform: [{ translateY: interpolate(walkX.value, [x - 110, x - 60], [8, 0], C) }] }));
  const card = useAnimatedStyle(() => ({ borderColor: interpolateColor(interpolate(walkX.value, [x - 6, x + 10], [0, 1], C), [0, 1], [LINE, BLUE]) }));
  const blue = useAnimatedStyle(() => ({ opacity: interpolate(walkX.value, [x - 6, x + 10], [0, 1], C) }));
  const check = useAnimatedStyle(() => ({ transform: [{ scale: interpolate(walkX.value, [x, x + 10, x + 20], [0, 1.25, 1], C) }] }));
  const icon = c => <Svg width={14} height={14} viewBox="0 0 24 24"><Path d={ICONS[kind]} stroke={c} strokeWidth={2.2} fill="none" strokeLinejoin="round" strokeLinecap="round" /></Svg>;
  return <Reanimated.View style={[styles.abs, { left: x - 13, top: y - 46, alignItems: 'center' }, wrap]}>
    <Reanimated.View style={[styles.sign, card]}>
      {icon(MUTED)}
      <Reanimated.View style={[StyleSheet.absoluteFill, styles.center, blue]}>{icon(BLUE)}</Reanimated.View>
      <Reanimated.View style={[styles.signCheck, check]}><Svg width={7} height={7} viewBox="0 0 24 24"><Path d="M5 12.5l4.5 4.5L19 7.5" stroke="#FFFFFF" strokeWidth={4} fill="none" strokeLinecap="round" /></Svg></Reanimated.View>
    </Reanimated.View>
    <View style={styles.signPost} />
  </Reanimated.View>;
}

function WindowRow({ row, lights }) {
  const k = 4 - row;
  const st = useAnimatedStyle(() => ({ opacity: interpolate(lights.value, [k * 0.14, k * 0.14 + 0.35], [0, 1], C) }));
  return <Reanimated.View style={[StyleSheet.absoluteFill, st]}>
    <Svg width={78} height={129} viewBox="0 0 56 92">{[0, 1].map(c => <Rect key={c} x={13 + c * 19} y={14 + row * 13} width={11} height={8} rx={1.5} fill={(row + c) % 2 ? GOLD : '#FCD34D'} />)}</Svg>
  </Reanimated.View>;
}

function Confetto({ p, party, x, y, groundDy }) {
  const st = useAnimatedStyle(() => {
    const t = party.value * 1.2;
    return {
      opacity: interpolate(party.value, [0, 0.05, 0.75, 1], [0, 1, 1, 0]),
      transform: [{ translateX: p.vx * t }, { translateY: Math.min(p.vy * t + 260 * t * t, groundDy) }, { rotate: `${p.spin * t}deg` }],
    };
  });
  return <Reanimated.View style={[styles.abs, { left: x - p.w / 2, top: y - p.h / 2, width: p.w, height: p.h, borderRadius: 1.5, backgroundColor: p.c }, st]} />;
}

function Ray({ i, burst, cx, cy }) {
  const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
  const st = useAnimatedStyle(() => {
    const d = 62 + burst.value * 34;
    return { opacity: interpolate(burst.value, [0, 0.15, 1], [0, 1, 0]), transform: [{ translateX: Math.cos(a) * d }, { translateY: Math.sin(a) * d }, { rotate: `${a + Math.PI / 2}rad` }, { scaleY: interpolate(burst.value, [0, 0.3, 1], [0.3, 1, 0.4]) }] };
  });
  return <Reanimated.View style={[styles.ray, { left: cx - 1.5, top: cy - 6, backgroundColor: i % 2 ? GOLD : '#93C5FD' }, st]} />;
}

function Letter({ ch, i, words }) {
  const st = useAnimatedStyle(() => { const v = interpolate(words.value, [i * 0.09, i * 0.09 + 0.35], [0, 1], C); return { opacity: v, transform: [{ translateY: (1 - v) * 8 }] }; });
  return <Reanimated.Text style={[styles.letter, st]}>{ch}</Reanimated.Text>;
}

// "Tap to skip": text only, fades in and gently breathes.
function SkipHint({ bottom }) {
  const o = useSharedValue(0);
  useEffect(() => {
    o.value = withSequence(withTiming(0.7, { duration: 500 }), withRepeat(withSequence(withTiming(0.35, { duration: 1100 }), withTiming(0.7, { duration: 1100 })), -1, false));
    return () => cancelAnimation(o);
  }, []);
  const st = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Reanimated.Text style={[styles.skipText, { bottom }, st]}>TAP TO SKIP</Reanimated.Text>;
}

export default function AnimatedSplash({ appReady, destination, progress: legacyProgress, targetFrame, onComplete }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const preferenceReady = useMotionPreferenceReady();
  const rootRef = useRef(null);
  const [rootOffset, setRootOffset] = useState(null);
  const [storyDone, setStoryDone] = useState(false);
  const flying = useRef(false);
  // Tap to skip covers the opening (buildings, walk, graduate). The fly-together and the logo always play.
  const [canSkip, setCanSkip] = useState(false);
  const skipped = useRef(false);
  const [returning, setReturning] = useState(false);   // false on the very first launch: no skip then
  const onCompleteRef = useRef(onComplete); onCompleteRef.current = onComplete;

  // Stage geometry
  const gy = Math.round(h * 0.62);                 // ground line
  const sx = w * 0.16, ox = w * 0.84;              // school door, office door
  const bh = Math.min(84, h * 0.11), bw = bh * (WALK.fw / WALK.fh);      // walking boy (shorter than the house)
  const gh = Math.min(104, h * 0.135), gw = gh * (467 / 613);            // graduate
  const startX = sx, endX = ox - 66;               // from the front door to just before the office
  const cycles = Math.max(2, Math.round((endX - startX) / (bh * 0.8)));   // one cycle = two steps
  const stride = (endX - startX) / cycles;
  const signs = [0.28, 0.54, 0.8].map((f, i) => ({ x: startX + (endX - startX) * f, kind: ['doc', 'clock', 'bag'][i] }));
  const logoSize = Math.min(160, Math.max(136, w * 0.38));
  const cx = w / 2, cy = Math.round(h * 0.38);
  const startLeft = cx - logoSize / 2, startTop = cy - logoSize / 2;

  const toLogin = destination === 'Login';
  const measured = targetFrame && rootOffset ? { left: targetFrame.x - rootOffset.x, top: targetFrame.y - rootOffset.y, size: targetFrame.width || 40 } : null;
  // Login and Onboarding report their real logo spot; other destinations keep the default header spot.
  const target = toLogin ? measured
    : destination === 'Onboarding' && measured ? measured
    : { left: (w - 38) / 2, top: insets.top + 13, size: 38 };

  const horizon = useSharedValue(0), school = useSharedValue(0), office = useSharedValue(0), boyIn = useSharedValue(0);
  const walkX = useSharedValue(startX), lights = useSharedValue(0), flash = useSharedValue(0), grad = useSharedValue(0), party = useSharedValue(0);
  const fold = useSharedValue(0), cheer = useSharedValue(0), logo = useSharedValue(0), burst = useSharedValue(0), words = useSharedValue(0);
  const breathe = useSharedValue(1), fly = useSharedValue(0), ring = useSharedValue(0), cover = useSharedValue(1);

  // Sounds: fired from the animation values themselves, so they always land on their moment.
  const playSound = useSplashSounds();
  // Sounds (footsteps included) play only on the very first launch after install; later launches are silent.
  const soundOn = useSharedValue(0);
  useEffect(() => {
    AsyncStorage.getItem('pathway:splashSoundsPlayed')
      .then(seen => { if (seen) setReturning(true); if (!seen) { soundOn.value = 1; AsyncStorage.setItem('pathway:splashSoundsPlayed', '1').catch(() => {}); } })
      .catch(() => {});
  }, []);
  const signXs = signs.map(sg => sg.x);
  useAnimatedReaction(() => school.value > 0.02, (now, prev) => { if (now && !prev && soundOn.value) runOnJS(playSound)('rise'); });
  useAnimatedReaction(() => lights.value > 0.02, (now, prev) => { if (now && !prev && soundOn.value) runOnJS(playSound)('shimmer'); });
  useAnimatedReaction(() => grad.value > 0.02, (now, prev) => { if (now && !prev && soundOn.value) runOnJS(playSound)('cheer'); });
  useAnimatedReaction(() => fold.value > 0.02, (now, prev) => { if (now && !prev && soundOn.value) runOnJS(playSound)('whoosh'); });
  useAnimatedReaction(() => logo.value > 0.02, (now, prev) => { if (now && !prev && soundOn.value) runOnJS(playSound)('logo'); });
  useAnimatedReaction(
    // Heel strikes are at frames 2 and 13 of the 23-frame cycle (measured from the clip).
    () => { const fp = ((walkX.value - startX) / stride) * WALK.frames; return walkX.value < endX - 1 && fp >= 2 ? Math.floor((fp - 2) / (WALK.frames / 2)) : -1; },
    (step, prev) => { if (step >= 0 && step !== prev && soundOn.value) runOnJS(playSound)('step'); },
  );
  useAnimatedReaction(
    () => (walkX.value >= signXs[0] ? 1 : 0) + (walkX.value >= signXs[1] ? 1 : 0) + (walkX.value >= signXs[2] ? 1 : 0),
    (n, prev) => { if (prev != null && n > prev && soundOn.value) runOnJS(playSound)(`tick${n}`); },
  );

  const legacyTo = (v, d) => legacyProgress && LegacyAnimated.timing(legacyProgress, { toValue: v, duration: d, easing: LegacyEasing.out(LegacyEasing.cubic), useNativeDriver: false }).start();
  const done = () => onCompleteRef.current?.();
  const finishStory = () => { horizon.value = 1; school.value = 1; office.value = 1; boyIn.value = 1; walkX.value = endX; lights.value = 1; grad.value = 1; fold.value = 1; cheer.value = 1; logo.value = 1; words.value = 1.3; };

  // Buildings fly together, then the logo and the name. `at` is the delay in ms from now.
  const playBrand = at => {
    fold.value = withDelay(at, withTiming(1, { duration: 600, easing: EMPHASIZED }));
    logo.value = withDelay(at + 350, withSpring(1, SPRING));
    burst.value = withDelay(at + 450, withTiming(1, { duration: 750, easing: DECEL }));
    words.value = withDelay(at + 600, withTiming(1.3, { duration: 900, easing: EMPHASIZED }, f => { if (f) runOnJS(setStoryDone)(true); }));
  };
  const skip = () => {
    if (!canSkip || !returning || skipped.current) return;
    skipped.current = true;
    setCanSkip(false);
    soundOn.value = 0;   // no burst of skipped sounds
    [horizon, school, office, boyIn, walkX, lights, flash, grad, party, cheer, fold, logo, burst, words].forEach(cancelAnimation);
    horizon.value = 1; school.value = 1; office.value = 1; boyIn.value = 1; walkX.value = endX;
    lights.value = 1; flash.value = 0; grad.value = 1; party.value = 1; cheer.value = 1;
    fold.value = 0; logo.value = 0; burst.value = 0; words.value = 0;
    playBrand(150);
    legacyTo(0.24, 900);
  };

  useEffect(() => {
    if (!preferenceReady) return undefined;
    if (reducedMotion) { soundOn.value = 0; finishStory(); legacyProgress?.setValue(0.24); setStoryDone(true); return undefined; }
    horizon.value = withTiming(1, { duration: 600, easing: EMPHASIZED });
    school.value = withDelay(150, withTiming(1, { duration: 650, easing: DECEL }));
    office.value = withDelay(380, withTiming(1, { duration: 650, easing: DECEL }));
    boyIn.value = withDelay(800, withTiming(1, { duration: 350 }));
    walkX.value = withDelay(900, withTiming(endX, { duration: 2600, easing: Easing.bezier(0.35, 0, 0.65, 0.65) }));
    lights.value = withDelay(3300, withTiming(1, { duration: 650 }));
    flash.value = withDelay(3550, withSequence(withTiming(1, { duration: 200 }), withTiming(0, { duration: 500 })));
    grad.value = withDelay(3650, withSpring(1, POP));
    party.value = withDelay(3700, withTiming(1, { duration: 1300, easing: Easing.linear }));
    cheer.value = withDelay(3950, withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.sin) }));
    playBrand(5000);
    setCanSkip(true);
    const t0 = setTimeout(() => setCanSkip(false), 4900);
    const t1 = setTimeout(() => { if (!skipped.current) legacyTo(0.24, 900); }, 5300);
    return () => { clearTimeout(t0); clearTimeout(t1); };
  }, [preferenceReady, reducedMotion]);

  useEffect(() => {
    if (!storyDone || reducedMotion) return;
    if (!(appReady && target)) breathe.value = withRepeat(withSequence(withTiming(1.035, { duration: 800 }), withTiming(1, { duration: 800 })), -1, false);
  }, [storyDone, appReady, !!target]);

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


  // Styles
  const sCx = sx, sCy = gy - 45, oCx = ox, oCy = gy - 64;   // building centres
  const horizonSt = useAnimatedStyle(() => ({ opacity: 1 - fold.value, transform: [{ scaleX: horizon.value * (1 - fold.value * 0.5) }] }));
  const schoolSt = useAnimatedStyle(() => {
    const f = fold.value;
    return { opacity: school.value * interpolate(f, [0.6, 1], [1, 0], C), transform: [{ translateX: f * (cx - sCx) }, { translateY: (1 - school.value) * 24 + f * (cy - sCy) }, { scale: 1 - f * 0.55 }, { rotate: `${f * 20}deg` }] };
  });
  const officeSt = useAnimatedStyle(() => {
    const f = fold.value;
    return { opacity: office.value * interpolate(f, [0.6, 1], [1, 0], C), transform: [{ translateX: f * (cx - oCx) }, { translateY: (1 - office.value) * 24 + f * (cy - oCy) }, { scale: 1 - f * 0.6 }, { rotate: `${-f * 20}deg` }] };
  });
  const glowSt = useAnimatedStyle(() => ({ opacity: Math.max(lights.value * 0.8, flash.value) * (1 - fold.value), transform: [{ scale: 0.6 + lights.value * 0.4 + flash.value * 0.25 }] }));
  const trackSt = useAnimatedStyle(() => ({ opacity: boyIn.value * (1 - fold.value) }));
  const goldSt = useAnimatedStyle(() => ({ width: Math.max(0, walkX.value - startX), opacity: 1 - fold.value }));
  // Walk frame picked on the UI thread from the distance walked (no JS re-renders, feet don't slide).
  const ws = bh / WALK.fh;
  const sheetSt = useAnimatedStyle(() => {
    const f = Math.max(0, Math.floor(((walkX.value - startX) / stride) * WALK.frames)) % WALK.frames;
    return { transform: [{ translateX: -(f % WALK.cols) * (WALK.fw + WALK.gap) * ws }, { translateY: -Math.floor(f / WALK.cols) * (WALK.fh + WALK.gap) * ws }] };
  });
  const boySt = useAnimatedStyle(() => {
    return {
      opacity: boyIn.value * interpolate(grad.value, [0, 0.35], [1, 0], C),
      transform: [{ translateX: walkX.value - bw / 2 }, { translateY: (1 - boyIn.value) * 6 }, { scale: 0.85 + boyIn.value * 0.15 }],
    };
  });
  const shadowSt = useAnimatedStyle(() => {
    return { opacity: boyIn.value * 0.16 * (1 - Math.max(fold.value, grad.value)), transform: [{ translateX: walkX.value - 24 }] };
  });
  const gradSt = useAnimatedStyle(() => {
    const k = cheer.value, wave = Math.sin(k * Math.PI * 4) * (1 - k * 0.5) * (k > 0 && k < 1 ? 1 : 0);
    const py = gh / 2;   // pivot at the feet
    return {
      opacity: Math.min(1, grad.value * 2) * (1 - fold.value),
      transform: [{ translateY: py - Math.abs(wave) * 3 + (1 - Math.min(1, grad.value)) * 14 }, { rotate: `${wave * 2.5}deg` }, { scale: interpolate(grad.value, [0, 1], [0.7, 1]) * (1 - fold.value * 0.3) }, { translateY: -py }],
    };
  });
  const markSt = useAnimatedStyle(() => {
    const s = target ? target.size / logoSize : 0.2;
    const dx = target ? target.left - startLeft - (logoSize - target.size) / 2 : 0;
    const dy = target ? target.top - startTop - (logoSize - target.size) / 2 : 0;
    return {
      opacity: Math.min(1, logo.value * 2) * interpolate(fly.value, [0, 0.85, 1], [1, 1, 0], C),
      transform: [
        { translateX: fly.value * dx }, { translateY: fly.value * dy },
        { scale: interpolate(logo.value, [0, 1], [0.25, 1]) * breathe.value * interpolate(fly.value, [0, 1], [1, s]) },
      ],
    };
  });
  const tagSt = useAnimatedStyle(() => ({ opacity: interpolate(words.value, [0.8, 1.3], [0, 1], C), transform: [{ translateY: interpolate(words.value, [0.8, 1.3], [6, 0], C) }] }));
  const coverSt = useAnimatedStyle(() => ({ opacity: cover.value }));
  const ringMax = ((target?.size || 38) * 2.4) / 80;
  const ringSt = useAnimatedStyle(() => ({ opacity: interpolate(ring.value, [0, 0.2, 1], [0, 0.55, 0]), transform: [{ scale: interpolate(ring.value, [0, 1], [0.35, ringMax]) }] }));

  return (
    <View ref={rootRef} onLayout={() => rootRef.current?.measureInWindow?.((x, y) => setRootOffset({ x, y }))} accessibilityViewIsModal accessibilityLabel="PATHWAY starting" style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.primaryDeep} />
      <Reanimated.View pointerEvents="none" style={[styles.cover, coverSt]}>
        {/* Goal glow + arrival flash */}
        <Reanimated.View style={[styles.abs, { left: endX - 130, top: gy - 190, width: 260, height: 260 }, glowSt]}>
          <Svg width={260} height={260}><Defs><RadialGradient id="g" cx="130" cy="130" r="130" gradientUnits="userSpaceOnUse"><Stop offset="0" stopColor={GOLD} stopOpacity="0.3" /><Stop offset="1" stopColor={GOLD} stopOpacity="0" /></RadialGradient></Defs><Circle cx={130} cy={130} r={130} fill="url(#g)" /></Svg>
        </Reanimated.View>
        {/* Ground */}
        <Reanimated.View style={[styles.horizon, { top: gy, left: w * 0.05, width: w * 0.9 }, horizonSt]} />
        {/* Home */}
        <Reanimated.View style={[styles.abs, { left: sx - 44, top: gy - 91 }, schoolSt]}>
          <Svg width={88} height={91} viewBox="0 0 68 70">
            <Path d="M46 20 V9 h7 v17" fill="#FFFFFF" stroke={BLUE} strokeWidth={2.5} strokeLinejoin="round" />
            <Path d="M4 34 L34 9 L64 34" fill="none" stroke={BLUE} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
            <Path d="M11 29 L34 10.5 L57 29 V69 H11 Z" fill="#FFFFFF" stroke={BLUE} strokeWidth={2.5} strokeLinejoin="round" />
            <Rect x={28} y={48} width={12} height={21} rx={2} fill={BLUE} />
            <Circle cx={37} cy={59} r={1.2} fill="#FFFFFF" />
            <Rect x={16} y={38} width={9} height={9} rx={1.5} fill="#FCD34D" /><Rect x={43} y={38} width={9} height={9} rx={1.5} fill="#FCD34D" />
            <Path d="M20.5 38 V47 M16 42.5 H25 M47.5 38 V47 M43 42.5 H52" stroke="#FFFFFF" strokeWidth={1.2} />
            <Circle cx={34} cy={23} r={3.5} fill="#C7DBFA" />
          </Svg>
        </Reanimated.View>
        {/* Office */}
        <Reanimated.View style={[styles.abs, { left: ox - 39, top: gy - 129, width: 78, height: 129 }, officeSt]}>
          <Svg width={78} height={129} viewBox="0 0 56 92">
            <Rect x={4} y={4} width={48} height={87} rx={4} fill="#FFFFFF" stroke={BLUE} strokeWidth={2.5} />
            {[0, 1, 2, 3, 4].map(r => [0, 1].map(c => <Rect key={`${r}${c}`} x={13 + c * 19} y={14 + r * 13} width={11} height={8} rx={1.5} fill="#E6EEFA" />))}
            <Rect x={22} y={77} width={12} height={14} rx={2} fill={BLUE} />
          </Svg>
          {[0, 1, 2, 3, 4].map(r => <WindowRow key={r} row={r} lights={lights} />)}
        </Reanimated.View>
        {/* Road: pale track, gold behind the student */}
        <Reanimated.View style={[styles.track, { left: startX, top: gy + 8, width: endX - startX }, trackSt]} />
        <Reanimated.View style={[styles.gold, { left: startX, top: gy + 8 }, goldSt]} />
        {/* Milestone signs */}
        {signs.map(s => <Sign key={s.kind} walkX={walkX} boyIn={boyIn} fold={fold} x={s.x} y={gy} kind={s.kind} />)}
        {/* Student */}
        <Reanimated.View style={[styles.shadow, { top: gy - 4 }, shadowSt]} />
        <Reanimated.View style={[styles.abs, { left: 0, top: gy - bh + 3, width: bw, height: bh }, boySt]}>
          <View style={{ width: bw, height: bh, overflow: 'hidden' }}>
            <Reanimated.View style={[{ position: 'absolute', left: 0, top: 0, width: WALK.cols * (WALK.fw + WALK.gap) * ws, height: WALK.rows * (WALK.fh + WALK.gap) * ws }, sheetSt]}>
              <Image source={WALK_SHEET} fadeDuration={0} style={{ width: '100%', height: '100%' }} />
            </Reanimated.View>
          </View>
        </Reanimated.View>
        {/* Graduate */}
        <Reanimated.View style={[styles.abs, { left: endX - gw / 2, top: gy - gh + 4, width: gw, height: gh }, gradSt]}>
          <Image source={GRAD_IMG} style={{ width: gw, height: gh }} resizeMode="contain" />
        </Reanimated.View>
        {CONFETTI.map((p, i) => <Confetto key={i} p={p} party={party} x={endX} y={gy - gh * 0.75} groundDy={gh * 0.75 - 4} />)}
        {/* Brand */}
        {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <Ray key={i} i={i} burst={burst} cx={cx} cy={cy} />)}
        <View style={[styles.wordRow, { top: startTop + logoSize + 18 }]}>{WORD.map((ch, i) => <Letter key={i} ch={ch} i={i} words={words} />)}</View>
        <Reanimated.Text style={[styles.tagline, { top: startTop + logoSize + 50 }, tagSt]}>Your path from learning to experience</Reanimated.Text>
      </Reanimated.View>
      {target && <Reanimated.View pointerEvents="none" style={[styles.ring, { left: target.left + target.size / 2 - 40, top: target.top + target.size / 2 - 40 }, ringSt]} />}
      <Reanimated.View pointerEvents="none" style={[styles.abs, { left: startLeft, top: startTop, width: logoSize, height: logoSize }, markSt]}>
        <PathwayMark size="100%" decorative />
      </Reanimated.View>
      {canSkip && returning && <Pressable style={StyleSheet.absoluteFill} onPress={skip} accessibilityRole="button" accessibilityLabel="Skip intro">
        <SkipHint bottom={insets.bottom + 32} />
      </Pressable>}
    </View>
  );
}

export function StartupMarkHold() {
  const { width } = useWindowDimensions();
  const size = Math.min(160, Math.max(136, width * 0.38));
  return <View style={styles.holdRoot}>
    <StatusBar barStyle="dark-content" backgroundColor={COLORS.primaryDeep} />
    <PathwayMark size={size} decorative style={{ marginBottom: 18 }} />
    <Text style={styles.letter}>PATHWAY</Text>
  </View>;
}

const styles = StyleSheet.create({
  skipText: { position: 'absolute', left: 0, right: 0, textAlign: 'center', fontSize: 11.5, fontWeight: '600', color: '#64748B', letterSpacing: 2.4 },
  root: { ...StyleSheet.absoluteFillObject, overflow: 'hidden', backgroundColor: 'transparent', zIndex: 100 },
  cover: { ...StyleSheet.absoluteFillObject, backgroundColor: COLORS.primaryDeep },
  abs: { position: 'absolute' },
  center: { alignItems: 'center', justifyContent: 'center' },
  horizon: { position: 'absolute', height: 2, borderRadius: 1, backgroundColor: LINE },
  track: { position: 'absolute', height: 5, borderRadius: 3, backgroundColor: '#E3EBF7' },
  gold: { position: 'absolute', height: 5, borderRadius: 3, backgroundColor: GOLD },
  shadow: { position: 'absolute', left: 0, width: 48, height: 7, borderRadius: 30, backgroundColor: INK },
  sign: { width: 26, height: 26, borderRadius: 8, backgroundColor: '#FFFFFF', borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  signPost: { width: 2, height: 20, backgroundColor: LINE },
  signCheck: { position: 'absolute', right: -5, top: -5, width: 13, height: 13, borderRadius: 7, backgroundColor: '#10B981', borderWidth: 1.5, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  ray: { position: 'absolute', width: 3, height: 12, borderRadius: 2 },
  wordRow: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', justifyContent: 'center', gap: 5 },
  letter: { color: INK, fontSize: 20, fontWeight: '800', letterSpacing: 2 },
  tagline: { position: 'absolute', left: 24, right: 24, textAlign: 'center', color: COLORS.textSecondary, fontSize: 13, fontWeight: '500' },
  ring: { position: 'absolute', width: 80, height: 80, borderRadius: 40, borderWidth: 2.5, borderColor: '#93C5FD' },
  holdRoot: { flex: 1, backgroundColor: COLORS.primaryDeep, alignItems: 'center', justifyContent: 'center' },
});
