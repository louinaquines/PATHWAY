import React, { useEffect, useId, useMemo, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Stop, Rect, Path } from 'react-native-svg';
const styles = { surfaceArtwork: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' } };

// Vector washes stay sharp on native and web without baking text/data into a screenshot.
export default function StudentSurface({ tone = 'blue', waves = false, ambient = false }) {
  const id = `home-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const colors = tone === 'welcome' ? ['#EAF4FF', '#D8E9FF']
    : tone === 'mint' ? ['#FFFFFF', '#EAFBF3']
    : tone === 'gold' ? ['#FFFEFA', '#FFF8E9']
    : tone === 'peach' ? ['#FFFFFF', '#FFF2E4']
    : tone === 'page' ? ['#FFFFFF', '#F5F8FF'] : ['#FFFFFF', '#F1F6FF'];
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.surfaceArtwork}>
    <Svg width="100%" height="100%" viewBox="0 0 600 260" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={`${id}-wash`} x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0" stopColor={colors[0]} /><Stop offset="1" stopColor={colors[1]} /></LinearGradient>
        <RadialGradient id={`${id}-glow`} cx="15%" cy="25%" rx="80%" ry="90%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.7" /><Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></RadialGradient>
        <LinearGradient id={`${id}-wave`} x1="0%" y1="0%" x2="100%" y2="70%"><Stop offset="0" stopColor="#DFEBFF" stopOpacity="0" /><Stop offset="1" stopColor="#DBE9FF" stopOpacity="0.55" /></LinearGradient>
        {ambient && <RadialGradient id={`${id}-ambient`} cx="82%" cy="48%" rx="66%" ry="49%"><Stop offset="0" stopColor="#CFE4FF" stopOpacity="0.65" /><Stop offset="0.55" stopColor="#E8F2FF" stopOpacity="0.35" /><Stop offset="1" stopColor="#E8F2FF" stopOpacity="0" /></RadialGradient>}
      </Defs>
      {ambient ? <Rect width="600" height="260" fill={`url(#${id}-ambient)`} /> : <>
        <Rect width="600" height="260" fill={`url(#${id}-wash)`} />
        <Rect width="600" height="260" fill={`url(#${id}-glow)`} />
      </>}
    </Svg>
    {waves && <Contours seed={id} tone={tone} />}
    {!waves && !ambient && tone !== 'page' && <DotPaper tone={tone} />}
  </View>;
}

const INK = { mint: '#9FE0C3', gold: '#F3D58A', peach: '#F8C79E' };
const hash = text => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// A. Map contour lines rising from the bottom-right corner; each card gets its own fixed pattern.
function Contours({ seed, tone }) {
  const highlight = tone === 'welcome';
  const drift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!highlight) return undefined;
    let loop;
    AccessibilityInfo.isReduceMotionEnabled?.().then(reduce => {
      if (reduce) return;
      loop = Animated.loop(Animated.sequence([
        Animated.timing(drift, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(drift, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]));
      loop.start();
    }).catch(() => {});
    return () => loop?.stop();
  }, [highlight]);
  const lines = useMemo(() => {
    const h = hash(seed), cx = 300 - (h % 40), cy = 200 - ((h >> 5) % 30);
    return Array.from({ length: 7 }, (_, i) => {
      const r = 26 + i * 22, wob = 4 + ((h >> (i + 2)) % 7), n = 9;
      const pts = Array.from({ length: n + 1 }, (_, k) => {
        const a = Math.PI + (k / n) * (Math.PI / 2) - 0.25, rr = r + Math.sin(k * 1.7 + i + (h % 5)) * wob;
        return [cx + Math.cos(a) * rr * 1.25, cy + Math.sin(a) * rr];
      });
      return pts.reduce((d, [x, y], k) => (k ? `${d} L ${x.toFixed(1)} ${y.toFixed(1)}` : `M ${x.toFixed(1)} ${y.toFixed(1)}`), '');
    });
  }, [seed]);
  const stroke = INK[tone] || '#B9D3F7';
  return <Animated.View style={[styles.surfaceArtwork, { transform: [{ translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }) }, { translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }] }]}>
    <Svg width="100%" height="100%" viewBox="0 0 300 200" preserveAspectRatio="xMaxYMax slice">
      {lines.map((d, i) => <Path key={i} d={d} fill="none" stroke={stroke} strokeWidth={1.1} strokeOpacity={0.75 - i * 0.08} strokeLinejoin="round" />)}
      {highlight && <><Circle cx={300 - (hash(seed) % 40) - 8} cy={200 - ((hash(seed) >> 5) % 30) - 8} r={3.5} fill="#5B9BF0" opacity={0.7} />
        <Circle cx={300 - (hash(seed) % 40) - 8} cy={200 - ((hash(seed) >> 5) % 30) - 8} r={8} fill="none" stroke="#5B9BF0" strokeOpacity={0.35} /></>}
    </Svg>
  </Animated.View>;
}

// B. Logbook paper: a faint dot grid that fades out toward the text on the left.
function DotPaper({ tone }) {
  const fill = INK[tone] || '#C9DBF5';
  const dots = useMemo(() => {
    const out = [];
    for (let x = 12; x < 600; x += 18) for (let y = 12; y < 260; y += 18) {
      const fade = Math.max(0, (x - 260) / 340);
      if (fade > 0.05) out.push({ x, y, o: fade * 0.8 });
    }
    return out;
  }, []);
  return <View style={styles.surfaceArtwork}>
    <Svg width="100%" height="100%" viewBox="0 0 600 260" preserveAspectRatio="xMaxYMid slice">
      {dots.map((d, i) => <Circle key={i} cx={d.x} cy={d.y} r={1.5} fill={fill} opacity={d.o} />)}
    </Svg>
  </View>;
}

