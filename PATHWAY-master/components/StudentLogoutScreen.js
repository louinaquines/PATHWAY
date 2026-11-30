// components/StudentLogoutScreen.js
// "See you": the same hand-off as sign-in, in reverse.
// Blue drops down to fill the screen, the waving student says goodbye in a white card,
// a time-aware goodbye with the first name, a gold line fills while sign-out finishes,
// then the blue settles into the Login screen's header.
import React, { useEffect } from 'react';
import { StatusBar, StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { Easing, Extrapolation, interpolate, runOnJS, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText as Text } from './AppText';
import { useReducedMotion } from './Motion';
import WavingGuide from './WavingGuide';
import { registerLogoutExit, rememberedFirstName } from '../hooks/useStudentLogout';

const BLUE = '#0B5FD3';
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

  // Same look as the sign-in hand-off, played in reverse:
  // blue drops down to fill the screen, white card + white words, gold line fills,
  // then the words lift away and the blue settles into the Login header.
  const grow = useSharedValue(reducedMotion ? 1 : 0), card = useSharedValue(reducedMotion ? 1 : 0);
  const words = useSharedValue(reducedMotion ? 1 : 0), line = useSharedValue(reducedMotion ? 1 : 0), out = useSharedValue(0);

  useEffect(() => {
    if (!reducedMotion) {
      grow.value = withTiming(1, { duration: 320, easing: Easing.bezier(0.2, 0, 0, 1) });
      card.value = withDelay(150, withTiming(1, { duration: 380, easing: DECEL }));
      words.value = withDelay(250, withTiming(1, { duration: 360, easing: DECEL }));
    }
    line.value = withDelay(300, withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }));
    return registerLogoutExit(() => new Promise(resolve => {
      out.value = withTiming(1, { duration: reducedMotion ? 1 : 300, easing: Easing.bezier(0.4, 0, 0.2, 1) }, f => { if (f) runOnJS(resolve)(); });
    }));
  }, []);

  const blueSt = useAnimatedStyle(() => {
    const full = interpolate(grow.value, [0, 1], [0, h], C);
    const r = Math.max(1 - grow.value, out.value) * 28;
    return { height: full * (1 - out.value), borderBottomLeftRadius: r, borderBottomRightRadius: r };   // rolls all the way up, exactly like sign-in
  });
  const cardSt = useAnimatedStyle(() => ({ opacity: card.value * interpolate(out.value, [0, 0.5], [1, 0], C), transform: [{ translateY: (1 - card.value) * 24 - out.value * 40 }] }));
  const wordsSt = useAnimatedStyle(() => ({ opacity: words.value * interpolate(out.value, [0, 0.4], [1, 0], C), transform: [{ translateY: (1 - words.value) * 8 - out.value * 40 }] }));
  const lineSt = useAnimatedStyle(() => ({ width: `${line.value * 100}%` }));

  return (
    <View style={styles.screen} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${goodbye(name)}. Signing you out safely.`}>
      <StatusBar barStyle="light-content" backgroundColor={BLUE} />
      <Reanimated.View pointerEvents="none" style={[styles.blue, blueSt]} />
      <View style={styles.center}>
        <Reanimated.View style={[styles.card, cardSt]}><WavingGuide width={210} /></Reanimated.View>
        <Reanimated.View style={[styles.copy, wordsSt]}>
          <Text variant="heading" style={styles.title} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{goodbye(name)}</Text>
          <Text style={styles.sub}>Signing you out safely</Text>
          <View style={styles.track}><Reanimated.View style={[styles.fill, lineSt]} /></View>
        </Reanimated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },
  blue: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: BLUE },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  card: { width: 236, height: 168, borderRadius: 28, backgroundColor: '#FFFFFF', overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  copy: { alignItems: 'center', marginTop: 24, alignSelf: 'stretch' },
  title: { color: '#FFFFFF', fontSize: 26, lineHeight: 32, fontWeight: '700', textAlign: 'center' },
  sub: { color: 'rgba(255,255,255,0.82)', fontSize: 14.5, lineHeight: 20, marginTop: 6, textAlign: 'center' },
  track: { width: 168, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)', marginTop: 22, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: '#F8AA04' },
});
