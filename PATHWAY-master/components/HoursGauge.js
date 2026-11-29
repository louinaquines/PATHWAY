// components/HoursGauge.js
// Half-dial gauge for OJT hours: ticks, a filling arc and a needle that sweeps to the current percent.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Path, Stop } from 'react-native-svg';
import { AppText as Text } from './AppText';
import { useReducedMotion } from './Motion';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedG = Animated.createAnimatedComponent(G);

export default function HoursGauge({ rendered = 0, required = 0, percent = 0 }) {
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const value = Math.max(0, Math.min(100, percent));
  const sweep = useRef(new Animated.Value(reduced ? value : 0)).current;
  const [shown, setShown] = useState(reduced ? rendered : 0);
  useEffect(() => {
    if (reduced) { sweep.setValue(value); setShown(rendered); return undefined; }
    sweep.setValue(0);
    const id = sweep.addListener(({ value: v }) => setShown(value ? (rendered * v) / value : rendered));
    Animated.timing(sweep, { toValue: value, duration: 1200, delay: 150, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(() => setShown(rendered));
    return () => sweep.removeListener(id);
  }, [value, rendered, reduced]);

  const size = Math.min(w, 300), r = size / 2 - 18, cx = w / 2, cy = r + 18;
  const arc = `M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`;
  const len = Math.PI * r;
  const ticks = Array.from({ length: 21 }, (_, i) => {
    const a = Math.PI - (i / 20) * Math.PI, big = i % 5 === 0;
    const r1 = r - 14, r2 = r - (big ? 24 : 19);
    return { d: `M ${cx + r1 * Math.cos(a)} ${cy - r1 * Math.sin(a)} L ${cx + r2 * Math.cos(a)} ${cy - r2 * Math.sin(a)}`, big, label: big ? `${i * 5}` : null, lx: cx + (r - 36) * Math.cos(a), ly: cy - (r - 36) * Math.sin(a) };
  });
  const done = value >= 100;

  return (
    <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height: (w ? Math.min(w, 300) / 2 : 0) + 34 }} accessible accessibilityRole="progressbar"
      accessibilityLabel={`${rendered.toFixed(1)} of ${required} hours, ${Math.round(value)} percent`}>
      {w > 0 && <Svg width={w} height={cy + 16} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="hg" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#60A5FA" /><Stop offset="1" stopColor={done ? '#10B981' : '#0B5FD3'} />
          </LinearGradient>
        </Defs>
        <Path d={arc} stroke="#E6EEFA" strokeWidth={14} strokeLinecap="round" fill="none" />
        <AnimatedPath d={arc} stroke="url(#hg)" strokeWidth={14} strokeLinecap="round" fill="none"
          strokeDasharray={`${len} ${len}`} strokeDashoffset={sweep.interpolate({ inputRange: [0, 100], outputRange: [len, 0] })} />
        {ticks.map((t, i) => <Path key={i} d={t.d} stroke={t.big ? '#94A3B8' : '#CBD5E1'} strokeWidth={t.big ? 2 : 1.3} strokeLinecap="round" />)}
        <AnimatedG rotation={sweep.interpolate({ inputRange: [0, 100], outputRange: [-90, 90] })} originX={cx} originY={cy}>
          <Path d={`M ${cx - 3.5} ${cy} L ${cx} ${cy - r + 30} L ${cx + 3.5} ${cy} Z`} fill="#0A1631" />
        </AnimatedG>
        <Circle cx={cx} cy={cy} r={8} fill="#0A1631" /><Circle cx={cx} cy={cy} r={3} fill="#FFFFFF" />
      </Svg>}
      {w > 0 && <View pointerEvents="none" style={[styles.readout, { top: cy - r * 0.62 }]}>
        <Text style={styles.big}>{shown.toFixed(1)}</Text>
        <Text style={styles.of}>of {required} hrs</Text>
      </View>}
      {w > 0 && <View pointerEvents="none" style={[styles.ends, { top: cy + 10, left: cx - r - 6, width: r * 2 + 12 }]}>
        <Text style={styles.end}>0%</Text><Text style={styles.end}>100%</Text>
      </View>}
    </View>
  );
}

const styles = StyleSheet.create({
  readout: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  big: { color: '#0A1631', fontSize: 30, lineHeight: 34, fontWeight: '700', fontVariant: ['tabular-nums'] },
  of: { color: '#64748B', fontSize: 12.5 },
  ends: { position: 'absolute', flexDirection: 'row', justifyContent: 'space-between' },
  end: { color: '#94A3B8', fontSize: 11, fontVariant: ['tabular-nums'] },
});
