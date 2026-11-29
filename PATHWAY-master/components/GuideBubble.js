// components/GuideBubble.js
// Hand-drawn speech bubble next to the guide character. Tail points left at the character.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, View, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AppText as Text } from './AppText';
import { useReducedMotion } from './Motion';

const BLUE = '#0B3B8C';
const RED = '#B91C1C';

// Slightly uneven outline so it reads as drawn by hand, not a perfect rectangle.
function bubblePath(w, h) {
  const t = 14; // tail space on the left
  const r = Math.min(22, h / 2.4);
  const x0 = t, x1 = w - 3, y0 = 3, y1 = h - 3;
  const ty = Math.min(h * 0.62, y1 - r - 4);
  return [
    `M ${x0 + r} ${y0 + 1}`,
    `C ${x0 + w * 0.3} ${y0 - 1.5}, ${x1 - w * 0.3} ${y0 + 2}, ${x1 - r} ${y0}`,
    `Q ${x1 + 1} ${y0 + 0.5}, ${x1} ${y0 + r}`,
    `C ${x1 + 1.5} ${y0 + h * 0.4}, ${x1 - 1} ${y1 - h * 0.35}, ${x1 - 0.5} ${y1 - r}`,
    `Q ${x1} ${y1 + 0.5}, ${x1 - r} ${y1}`,
    `C ${x1 - w * 0.35} ${y1 + 1.5}, ${x0 + w * 0.3} ${y1 - 1}, ${x0 + r} ${y1 + 0.5}`,
    `Q ${x0 - 0.5} ${y1}, ${x0} ${y1 - r}`,
    `L ${x0 + 0.5} ${ty + 9}`,
    `L ${2} ${ty + 15}`,
    `L ${x0 + 1} ${ty - 2}`,
    `C ${x0 - 1} ${y0 + h * 0.3}, ${x0 + 1} ${y0 + r + 4}, ${x0 + 0.5} ${y0 + r}`,
    `Q ${x0 + 1} ${y0}, ${x0 + r} ${y0 + 1}`,
    'Z',
  ].join(' ');
}

// parts: array of strings or { bold: '...' }
export default function GuideBubble({ parts = [], tone = 'normal', style }) {
  const [size, setSize] = useState(null);
  const reduced = useReducedMotion();
  const pop = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const key = parts.map(p => (typeof p === 'string' ? p : p.bold)).join('');
  useEffect(() => {
    if (reduced) { pop.setValue(1); return; }
    pop.setValue(0);
    Animated.spring(pop, { toValue: 1, friction: 7, tension: 90, useNativeDriver: true }).start();
  }, [key, reduced]);
  const color = tone === 'danger' ? RED : BLUE;
  const label = parts.map(p => (typeof p === 'string' ? p : p.bold)).join('');
  return (
    <Animated.View accessible accessibilityRole="text" accessibilityLabel={label}
      onLayout={e => { const { width, height } = e.nativeEvent.layout; if (!size || size.w !== width || size.h !== height) setSize({ w: width, h: height }); }}
      style={[styles.wrap, style, { opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }]}>
      {size && <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Path d={bubblePath(size.w, size.h)} fill="#FFFFFF" stroke={color} strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" />
      </Svg>}
      <Text style={styles.text} numberOfLines={4}>
        {parts.map((p, i) => typeof p === 'string'
          ? <Text key={i} style={styles.text}>{p}</Text>
          : <Text key={i} style={[styles.text, styles.bold, { color }]}>{p.bold}</Text>)}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, minWidth: 0, minHeight: 64, justifyContent: 'center', paddingLeft: 30, paddingRight: 16, paddingVertical: 14 },
  text: { color: '#0A1631', fontSize: 14.5, lineHeight: 21 },
  bold: { fontWeight: '700', fontVariant: ['tabular-nums'] },
});
