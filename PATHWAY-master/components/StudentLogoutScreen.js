// components/StudentLogoutScreen.js
// "See you": the mirror of the sign-in hand-off.
// White screen (same as the dashboard), the waving student says goodbye in a white card,
// a time-aware goodbye with the first name, a gold line that drains while sign-out finishes,
// then the Login screen's blue header drops in from the top as the card drifts away.
import React, { useEffect } from 'react';
import { StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { Easing, Extrapolation, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText as Text } from './AppText';
import { useReducedMotion } from './Motion';
import WavingGuide from './WavingGuide';
import { registerLogoutExit, rememberedFirstName } from '../hooks/useStudentLogout';

const BLUE = '#0B5FD3', INK = '#0A1631';
const DECEL = Easing.bezier(0.05, 0.7, 0.1, 1);
const C = Extrapolation.CLAMP;

function goodbye(name) {
  const hour = (new Date().getUTCHours() + 8) % 24;   // Philippine time
  const word = hour >= 18 || hour < 5 ? 'Good night' : 'See you later';
  return name ? `${word}, ${name}` : word;
}

export default function StudentLogoutScreen() {
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { height: h } = useWindowDimensions();
  const headerH = Math.min(360, Math.max(280, h * 0.4)) + insets.top;   // the Login header's height
  const name = rememberedFirstName();

  const enter = useSharedValue(reducedMotion ? 1 : 0), words = useSharedValue(reducedMotion ? 1 : 0);
  const line = useSharedValue(1), out = useSharedValue(0);

  useEffect(() => {
    if (!reducedMotion) {
      enter.value = withTiming(1, { duration: 320, easing: DECEL });
      words.value = withDelay(200, withTiming(1, { duration: 340, easing: DECEL }));
    }
    line.value = withDelay(300, withTiming(0, { duration: 900, easing: Easing.inOut(Easing.quad) }));
    return registerLogoutExit(() => new Promise(resolve => {
      // Blue fills the whole screen from the top, then settles back to the Login header's height.
      out.value = withSequence(
        withTiming(1, { duration: reducedMotion ? 1 : 340, easing: Easing.bezier(0.4, 0, 0.2, 1) }),
        withTiming(2, { duration: reducedMotion ? 1 : 300, easing: Easing.bezier(0.2, 0, 0, 1) }, f => { if (f) runOnJS(resolve)(); }),
      );
    }));
  }, []);

  const cardSt = useAnimatedStyle(() => ({ opacity: enter.value * interpolate(out.value, [0, 0.6], [1, 0], C), transform: [{ translateY: (1 - enter.value) * 24 + out.value * 50 }] }));
  const wordsSt = useAnimatedStyle(() => ({ opacity: words.value * interpolate(out.value, [0, 0.5], [1, 0], C), transform: [{ translateY: (1 - words.value) * 8 + out.value * 50 }] }));
  const lineSt = useAnimatedStyle(() => ({ width: `${line.value * 100}%` }));
  const blueSt = useAnimatedStyle(() => {
    const height = out.value <= 1 ? out.value * h : h + (headerH - h) * (out.value - 1);
    const radius = out.value <= 1 ? 28 * (1 - out.value) : 28 * (out.value - 1);
    return { height, borderBottomLeftRadius: radius, borderBottomRightRadius: radius };
  });

  return (
    <View style={styles.screen} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${goodbye(name)}. Signing you out safely.`}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <View style={styles.center}>
        <Reanimated.View style={[styles.card, cardSt]}><WavingGuide width={210} /></Reanimated.View>
        <Reanimated.View style={[styles.copy, wordsSt]}>
          <Text variant="heading" style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{goodbye(name)}</Text>
          <Text style={styles.sub}>Signing you out safely</Text>
          <View style={styles.track}><Reanimated.View style={[styles.fill, lineSt]} /></View>
        </Reanimated.View>
      </View>
      <Reanimated.View pointerEvents="none" style={[styles.blue, blueSt]} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  card: { width: 236, height: 168, borderRadius: 28, backgroundColor: '#F3F7FD', overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  copy: { alignItems: 'center', marginTop: 24, alignSelf: 'stretch' },
  title: { color: INK, fontSize: 26, lineHeight: 32, fontWeight: '700', textAlign: 'center' },
  sub: { color: '#5B6B82', fontSize: 14.5, lineHeight: 20, marginTop: 6, textAlign: 'center' },
  track: { width: 168, height: 4, borderRadius: 2, backgroundColor: '#E3EAF4', marginTop: 22, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: '#F8AA04' },
  blue: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: BLUE, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 },
});
