// components/GuideBubble.js
// Comic-style speech bubble next to the guide character.
// tone: 'normal' (thought dots), 'happy' (dots + sparkle doodle), 'danger' (red, pointed tail + alert doodle).
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { AppText as Text } from './AppText';
import { useReducedMotion } from './Motion';

const INK = { normal: '#0B3B8C', happy: '#0B3B8C', danger: '#B91C1C' };
const SHADE = { normal: '#DCE8FF', happy: '#DCE8FF', danger: '#FDE2E2' };
const LEFT = 22; // room on the left for the tail / thought dots

// Cloud-ish rounded body with gentle, uneven edges so it feels drawn by hand.
function body(w, h, dx = 0, dy = 0, pointed = false) {
  const x0 = LEFT + dx, x1 = w - 8 + dx, y0 = 4 + dy, y1 = h - 10 + dy, r = Math.min(20, (y1 - y0) / 2.3);
  const ty = y0 + (y1 - y0) * 0.6;
  const tail = pointed
    ? `L ${x0 + 1} ${ty + 8} L ${x0 - 16} ${ty + 16} L ${x0 + 2} ${ty - 4} `
    : '';
  return `M ${x0 + r} ${y0 + 1.5}
    C ${x0 + (x1 - x0) * 0.35} ${y0 - 2}, ${x1 - (x1 - x0) * 0.3} ${y0 + 2.5}, ${x1 - r} ${y0}
    Q ${x1 + 1.5} ${y0}, ${x1} ${y0 + r}
    C ${x1 + 2} ${y0 + (y1 - y0) * 0.45}, ${x1 - 1.5} ${y1 - r * 0.8}, ${x1 - 0.5} ${y1 - r}
    Q ${x1} ${y1 + 1}, ${x1 - r} ${y1}
    C ${x1 - (x1 - x0) * 0.3} ${y1 + 2.5}, ${x0 + (x1 - x0) * 0.35} ${y1 - 1.5}, ${x0 + r} ${y1 + 0.5}
    Q ${x0 - 1} ${y1}, ${x0} ${y1 - r}
    ${tail}C ${x0 - 1.5} ${y0 + (y1 - y0) * 0.35}, ${x0 + 1} ${y0 + r + 2}, ${x0 + 0.5} ${y0 + r}
    Q ${x0 + 0.5} ${y0 + 1}, ${x0 + r} ${y0 + 1.5} Z`;
}

export default function GuideBubble({ parts = [], tone = 'normal', style }) {
  const [size, setSize] = useState(null);
  const reduced = useReducedMotion();
  const pop = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const bob = useRef(new Animated.Value(0)).current;
  const label = parts.map(p => (typeof p === 'string' ? p : p.bold)).join('');
  useEffect(() => {
    if (reduced) { pop.setValue(1); return undefined; }
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 6, tension: 80, useNativeDriver: true }).start();
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(bob, { toValue: 1, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(bob, { toValue: 0, duration: 1800, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [label, reduced]);

  const ink = INK[tone] || INK.normal, shade = SHADE[tone] || SHADE.normal, danger = tone === 'danger';
  const w = size?.w || 0, h = size?.h || 0, cy = h * 0.58;
  return (
    <Animated.View accessible accessibilityRole="text" accessibilityLabel={label}
      onLayout={e => { const { width, height } = e.nativeEvent.layout; if (!size || size.w !== width || size.h !== height) setSize({ w: width, h: height }); }}
      style={[styles.wrap, style, {
        opacity: pop,
        transform: [
          { translateX: pop.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) },
          { scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
          { translateY: bob.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) },
        ],
      }]}>
      {size && <Svg width={w} height={h} style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* Offset color block gives a printed-comic depth. */}
        <Path d={body(w, h, 5, 6, danger)} fill={shade} />
        <Path d={body(w, h, 0, 0, danger)} fill="#FFFFFF" stroke={ink} strokeWidth={2.4} strokeLinejoin="round" />
        {/* A faint second pass of the pen, slightly off, like a sketch. */}
        <Path d={body(w, h, -1.2, 1, danger)} fill="none" stroke={ink} strokeOpacity={0.28} strokeWidth={1.1} strokeLinejoin="round" />
        {!danger && <>
          <Circle cx={LEFT - 7} cy={cy + 8} r={5} fill="#FFFFFF" stroke={ink} strokeWidth={2} />
          <Circle cx={6} cy={cy + 18} r={3} fill="#FFFFFF" stroke={ink} strokeWidth={1.8} />
        </>}
        {tone === 'happy' && <Path d={`M ${w - 22} 2 L ${w - 22} 9 M ${w - 12} 5 L ${w - 16} 11 M ${w - 6} 14 L ${w - 13} 16`} stroke="#F59E0B" strokeWidth={2.2} strokeLinecap="round" />}
        {danger && <>
          <Path d={`M ${w - 14} 0 L ${w - 15} 10`} stroke={ink} strokeWidth={2.6} strokeLinecap="round" />
          <Circle cx={w - 15.5} cy={15} r={1.6} fill={ink} />
        </>}
      </Svg>}
      <Text style={styles.text} numberOfLines={4}>
        {parts.map((p, i) => typeof p === 'string'
          ? <Text key={i} style={styles.text}>{p}</Text>
          : <Text key={i} style={[styles.text, styles.bold, { color: ink }]}>{p.bold}</Text>)}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, minWidth: 0, minHeight: 72, justifyContent: 'center', paddingLeft: LEFT + 14, paddingRight: 22, paddingTop: 14, paddingBottom: 20 },
  text: { color: '#0A1631', fontSize: 14.5, lineHeight: 21 },
  bold: { fontWeight: '700', fontVariant: ['tabular-nums'] },
});
