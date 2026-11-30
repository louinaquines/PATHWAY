// components/DashboardLoading.js
// "Welcome back": the 1.5s hand-off after sign-in.
// The blue Login header grows to fill the screen, the waving student rises in a white card,
// a PH-time greeting with the first name fades up, a gold line fills for the real wait,
// then everything settles away into the dashboard's light background.
import React, { useEffect } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Reanimated, { Easing, Extrapolation, interpolate, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText as Text } from './AppText';
import { useReducedMotion } from './Motion';
import PathwayMark from './PathwayMark';
import WavingGuide from './WavingGuide';
import { phGreeting } from '../services/phGreeting';

const BLUE = '#0B5FD3';
const DECEL = Easing.bezier(0.05, 0.7, 0.1, 1);
const C = Extrapolation.CLAMP;

const WORKSPACE = {
  CoordinatorDashboard: 'Opening the coordinator workspace',
  SupervisorDashboard: 'Opening the supervisor workspace',
  AdminDashboard: 'Opening the admin workspace',
};

export default function DashboardLoading({ firstName, destination = 'StudentDashboard', duration = 1500 }) {
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { height: h } = useWindowDimensions();
  const student = !WORKSPACE[destination];
  const headerH = Math.min(360, Math.max(280, h * 0.4)) + insets.top;   // same height as the Login header

  const grow = useSharedValue(reducedMotion ? 1 : 0), card = useSharedValue(reducedMotion ? 1 : 0);
  const words = useSharedValue(reducedMotion ? 1 : 0), line = useSharedValue(reducedMotion ? 1 : 0), out = useSharedValue(0);

  useEffect(() => {
    const exitAt = duration - 300;
    if (reducedMotion) { out.value = withDelay(exitAt, withTiming(1, { duration: 1 })); return; }
    grow.value = withTiming(1, { duration: 320, easing: Easing.bezier(0.2, 0, 0, 1) });
    card.value = withDelay(150, withTiming(1, { duration: 380, easing: DECEL }));
    words.value = withDelay(250, withTiming(1, { duration: 360, easing: DECEL }));
    line.value = withDelay(300, withTiming(1, { duration: exitAt - 300, easing: Easing.inOut(Easing.quad) }));
    out.value = withDelay(exitAt, withTiming(1, { duration: 300, easing: Easing.bezier(0.4, 0, 0.2, 1) }));
  }, []);

  const blueSt = useAnimatedStyle(() => {
    const r = Math.max(1 - grow.value, out.value) * 28;
    return { height: interpolate(grow.value, [0, 1], [headerH, h], C) * (1 - out.value), borderBottomLeftRadius: r, borderBottomRightRadius: r };
  });
  const cardSt = useAnimatedStyle(() => ({ opacity: card.value * interpolate(out.value, [0, 0.5], [1, 0], C), transform: [{ translateY: (1 - card.value) * 24 - out.value * 40 }] }));
  const wordsSt = useAnimatedStyle(() => ({ opacity: words.value * interpolate(out.value, [0, 0.4], [1, 0], C), transform: [{ translateY: (1 - words.value) * 8 - out.value * 40 }] }));
  const lineSt = useAnimatedStyle(() => ({ width: `${line.value * 100}%` }));

  const hello = `${phGreeting().replace(',', '')}${firstName ? `, ${firstName}` : ''}`;

  return (
    <View style={styles.screen} accessible accessibilityLiveRegion="polite" accessibilityLabel={`${hello}. ${student ? 'Opening your dashboard' : WORKSPACE[destination]}`}>
      <Reanimated.View style={[styles.blue, blueSt]} />
      <View style={styles.center}>
        <Reanimated.View style={[styles.card, cardSt]}>
          {student
            ? <View style={styles.guideWrap}><WavingGuide width={210} /></View>
            : <View style={styles.markWrap}><PathwayMark size={84} decorative /></View>}
        </Reanimated.View>
        <Reanimated.View style={[styles.copy, wordsSt]}>
          <Text variant="heading" style={styles.hello} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{hello}</Text>
          <Text style={styles.sub}>{student ? 'Opening your dashboard' : WORKSPACE[destination]}</Text>
          <View style={styles.track}><Reanimated.View style={[styles.fill, lineSt]} /></View>
        </Reanimated.View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#FFFFFF' },   // revealed as the blue rolls up: matches the white dashboard screens
  blue: { position: 'absolute', left: 0, right: 0, top: 0, backgroundColor: BLUE },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  card: { width: 236, height: 168, borderRadius: 28, backgroundColor: '#FFFFFF', overflow: 'hidden', alignItems: 'center', justifyContent: 'flex-end' },
  guideWrap: { marginBottom: 0 },
  markWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  copy: { alignItems: 'center', marginTop: 24, alignSelf: 'stretch' },
  hello: { color: '#FFFFFF', fontSize: 26, lineHeight: 32, fontWeight: '700', textAlign: 'center' },
  sub: { color: 'rgba(255,255,255,0.82)', fontSize: 14.5, lineHeight: 20, marginTop: 6, textAlign: 'center' },
  track: { width: 168, height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)', marginTop: 22, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: '#F8AA04' },
});
