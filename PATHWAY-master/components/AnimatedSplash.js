// components/AnimatedSplash.js
// Startup animation, run on the UI thread with Reanimated so it stays smooth while the app loads.
// 1) A gold path draws itself and curls into the PATHWAY mark; the name and tagline rise in.
// 2) When the app is ready, the mark springs into the logo spot of the first screen
//    (login header, Home or dashboard top bar, onboarding) while a ring opens and the cover fades.
import React, { useEffect, useRef, useState } from 'react';
import { Animated as LegacyAnimated, Easing as LegacyEasing, StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { Easing, interpolate, runOnJS, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../theme';
import { useMotionPreferenceReady, useReducedMotion } from './Motion';
import { AppText as Text } from './AppText';
import PathwayMark from './PathwayMark';

const AnimatedPath = Reanimated.createAnimatedComponent(Path);
// Material 3 "emphasized" curves, the defaults Flutter uses for expressive motion.
const EMPHASIZED = Easing.bezier(0.2, 0, 0, 1);
const EMPHASIZED_DECEL = Easing.bezier(0.05, 0.7, 0.1, 1);
const SPRING = { damping: 18, stiffness: 140, mass: 0.9 };
const PATH_LEN = 900;

export default function AnimatedSplash({ appReady, destination, progress: legacyProgress, targetFrame, onComplete }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const preferenceReady = useMotionPreferenceReady();
  const rootRef = useRef(null);
  const [rootOffset, setRootOffset] = useState(null);
  const [introDone, setIntroDone] = useState(false);
  const started = useRef(false);
  const onCompleteRef = useRef(onComplete); onCompleteRef.current = onComplete;

  const logoSize = Math.min(200, Math.max(160, width * 0.5));
  const startLeft = (width - logoSize) / 2;
  const startTop = (height - logoSize) / 2 - 40;
  const toLogin = destination === 'Login';
  // Non-login screens put a 38px mark in the middle of a 64px top bar.
  const target = toLogin
    ? (targetFrame && rootOffset ? { left: targetFrame.x - rootOffset.x, top: targetFrame.y - rootOffset.y, size: targetFrame.width || 40 } : null)
    : { left: (width - 38) / 2, top: insets.top + 13, size: 38 };

  const draw = useSharedValue(0);      // gold path drawing
  const mark = useSharedValue(0);      // mark appearing on the path
  const words = useSharedValue(0);     // name + tagline
  const fly = useSharedValue(0);       // mark travelling to its target
  const cover = useSharedValue(1);     // light cover over the app
  const ring = useSharedValue(0);      // opening ring

  // Keep the old progress value moving too: the login screen fades its own text in from it.
  const legacyTo = (value, duration) => legacyProgress && LegacyAnimated.timing(legacyProgress, { toValue: value, duration, easing: LegacyEasing.out(LegacyEasing.cubic), useNativeDriver: false }).start();

  const finish = () => { if (!started.current) return; onCompleteRef.current?.(); };

  useEffect(() => {
    if (!preferenceReady) return;
    if (reducedMotion) { draw.value = 1; mark.value = 1; words.value = 1; legacyProgress?.setValue(0.24); setIntroDone(true); return; }
    draw.value = withTiming(1, { duration: 650, easing: EMPHASIZED });
    mark.value = withDelay(420, withSpring(1, SPRING));
    words.value = withDelay(560, withTiming(1, { duration: 420, easing: EMPHASIZED_DECEL }, done => { if (done) runOnJS(setIntroDone)(true); }));
    legacyTo(0.24, 900);
  }, [preferenceReady, reducedMotion]);

  useEffect(() => {
    if (!introDone || !appReady || !target || started.current) return;
    started.current = true;
    if (reducedMotion) { legacyProgress?.setValue(1); onCompleteRef.current?.(); return; }
    words.value = withTiming(0, { duration: 220 });
    draw.value = withTiming(0, { duration: 260 });
    fly.value = withSpring(1, SPRING);
    ring.value = withDelay(120, withTiming(1, { duration: 700, easing: EMPHASIZED_DECEL }));
    cover.value = withDelay(260, withTiming(0, { duration: 560, easing: EMPHASIZED }, done => { if (done) runOnJS(finish)(); }));
    legacyTo(1, 820);
  }, [introDone, appReady, target?.left, target?.top]);

  const markStyle = useAnimatedStyle(() => {
    const s = target ? target.size / logoSize : 0.2;
    const dx = target ? target.left - startLeft - (logoSize - target.size) / 2 : 0;
    const dy = target ? target.top - startTop - (logoSize - target.size) / 2 : 0;
    return {
      opacity: interpolate(mark.value, [0, 1], [0, 1]) * interpolate(fly.value, [0, 0.9, 1], [1, 1, toLogin ? 1 : 0]),
      transform: [
        { translateX: fly.value * dx }, { translateY: fly.value * dy },
        { scale: interpolate(mark.value, [0, 1], [0.7, 1]) * interpolate(fly.value, [0, 1], [1, s]) },
      ],
    };
  });
  const wordsStyle = useAnimatedStyle(() => ({ opacity: words.value, transform: [{ translateY: interpolate(words.value, [0, 1], [14, 0]) }] }));
  const coverStyle = useAnimatedStyle(() => ({ opacity: cover.value }));
  const ringStyle = useAnimatedStyle(() => ({
    opacity: interpolate(ring.value, [0, 0.15, 1], [0, 0.55, 0]),
    transform: [{ scale: interpolate(ring.value, [0, 1], [0.6, Math.max(width, height) / 90]) }],
  }));
  const pathProps = useAnimatedProps(() => ({ strokeDashoffset: PATH_LEN * (1 - draw.value) }));

  // A winding road from the bottom-left that ends under the mark.
  const cx = width / 2, cy = startTop + logoSize * 0.62;
  const road = `M ${-20} ${height + 20} C ${width * 0.15} ${height * 0.75}, ${width * 0.75} ${height * 0.78}, ${width * 0.55} ${height * 0.6} S ${cx - 60} ${cy + 40}, ${cx} ${cy}`;

  return (
    <View ref={rootRef} onLayout={() => rootRef.current?.measureInWindow?.((x, y) => setRootOffset({ x, y }))} pointerEvents="auto" accessibilityViewIsModal accessibilityLabel="PATHWAY starting" style={styles.root}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.primaryDeep} />
      <Reanimated.View pointerEvents="none" style={[styles.cover, coverStyle]}>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <AnimatedPath d={road} stroke={COLORS.brandGold || '#F8AA04'} strokeWidth={4} strokeLinecap="round" fill="none" strokeDasharray={`${PATH_LEN} ${PATH_LEN}`} animatedProps={pathProps} opacity={0.9} />
        </Svg>
        <Reanimated.View style={[styles.words, { top: startTop + logoSize + 18 }, wordsStyle]}>
          <Text style={styles.wordmark}>PATHWAY</Text>
          <Text style={styles.tagline}>Your path from learning to experience</Text>
        </Reanimated.View>
      </Reanimated.View>
      {target && <Reanimated.View pointerEvents="none" style={[styles.ring, { left: target.left + target.size / 2 - 45, top: target.top + target.size / 2 - 45 }, ringStyle]} />}
      <Reanimated.View pointerEvents="none" style={[styles.mark, { left: startLeft, top: startTop, width: logoSize, height: logoSize }, markStyle]}>
        <PathwayMark size="100%" decorative />
      </Reanimated.View>
    </View>
  );
}

export function StartupMarkHold() {
  const { width } = useWindowDimensions();
  const size = Math.min(200, Math.max(160, width * 0.5));
  return <View style={styles.holdRoot}>
    <StatusBar barStyle="dark-content" backgroundColor={COLORS.primaryDeep} />
    <PathwayMark size={size} decorative style={{ marginBottom: 18 }} />
    <Text style={styles.wordmark}>PATHWAY</Text>
    <Text style={styles.tagline}>Your path from learning to experience</Text>
  </View>;
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFillObject, overflow: 'hidden', backgroundColor: 'transparent', zIndex: 100 },
  cover: { ...StyleSheet.absoluteFillObject, backgroundColor: COLORS.primaryDeep },
  mark: { position: 'absolute' },
  ring: { position: 'absolute', width: 90, height: 90, borderRadius: 45, borderWidth: 3, borderColor: '#93C5FD' },
  words: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  wordmark: { color: COLORS.primaryDark, fontSize: 17, fontWeight: '700', letterSpacing: 6, textAlign: 'center' },
  tagline: { color: COLORS.textSecondary, fontSize: 12, lineHeight: 18, fontWeight: '500', letterSpacing: 0.2, textAlign: 'center', paddingHorizontal: 24, marginTop: 8 },
  holdRoot: { flex: 1, backgroundColor: COLORS.primaryDeep, alignItems: 'center', justifyContent: 'center' },
});
