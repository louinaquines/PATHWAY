// components/HoursTrack.js
// Compact hours bar: a counting number, a filling track with a moving shine,
// milestone dots that light up as they're passed and a pin that rides to the current percent.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { AppText as Text } from './AppText';
import { useReducedMotion } from './Motion';

const MILESTONES = [25, 50, 75];

export default function HoursTrack({ rendered = 0, required = 0, percent = 0 }) {
  const reduced = useReducedMotion();
  const value = Math.max(0, Math.min(100, percent));
  const done = value >= 100;
  const [w, setW] = useState(0);
  const fill = useRef(new Animated.Value(reduced ? value : 0)).current;
  const shine = useRef(new Animated.Value(0)).current;
  const [shown, setShown] = useState(reduced ? rendered : 0);
  const [lit, setLit] = useState(reduced ? MILESTONES.filter(m => value >= m) : []);

  useEffect(() => {
    if (reduced) { fill.setValue(value); setShown(rendered); setLit(MILESTONES.filter(m => value >= m)); return undefined; }
    fill.setValue(0); setLit([]);
    const id = fill.addListener(({ value: v }) => {
      setShown(value ? (rendered * v) / value : rendered);
      setLit(prev => (MILESTONES.filter(m => v >= m).length !== prev.length ? MILESTONES.filter(m => v >= m) : prev));
    });
    Animated.timing(fill, { toValue: value, duration: 1300, delay: 150, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start(() => setShown(rendered));
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(1500),
      Animated.timing(shine, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(shine, { toValue: 0, duration: 0, useNativeDriver: true }),
    ]));
    loop.start();
    return () => { fill.removeListener(id); loop.stop(); };
  }, [value, rendered, reduced]);

  const fillWidth = fill.interpolate({ inputRange: [0, 100], outputRange: [0, w] });
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={`${rendered.toFixed(1)} of ${required} hours, ${Math.round(value)} percent`}>
      <View style={styles.numberRow}>
        <Text style={styles.big}>{shown.toFixed(1)}</Text>
        <Text style={styles.of}> / {required} hrs</Text>
      </View>

      <View style={styles.trackWrap} onLayout={e => setW(e.nativeEvent.layout.width)}>
        {/* Pin riding the end of the fill */}
        {w > 0 && <Animated.View style={[styles.pin, { transform: [{ translateX: Animated.add(fillWidth, -22) }] }]}>
          <View style={[styles.pinBubble, done && styles.pinDone]}><Text style={styles.pinText}>{Math.round(value)}%</Text></View>
          <View style={[styles.pinTip, done && styles.pinTipDone]} />
        </Animated.View>}
        <View style={styles.track}>
          <Animated.View style={[styles.fill, { width: fillWidth }]}>
            <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
              <Defs><LinearGradient id="ht" x1="0" y1="0" x2="1" y2="0"><Stop offset="0" stopColor="#7DB4FF" /><Stop offset="1" stopColor={done ? '#10B981' : '#0B5FD3'} /></LinearGradient></Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#ht)" />
            </Svg>
            {!reduced && <Animated.View pointerEvents="none" style={[styles.shine, { transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-40, Math.max(w, 40)] }) }, { skewX: '-20deg' }] }]} />}
          </Animated.View>
          {w > 0 && MILESTONES.map(m => <View key={m} style={[styles.milestone, { left: (w * m) / 100 - 4 }, lit.includes(m) && styles.milestoneLit]} />)}
        </View>
        <View style={styles.scale}>{[0, 25, 50, 75, 100].map(m => <Text key={m} style={[styles.scaleText, value >= m && m > 0 && styles.scaleLit]}>{m}%</Text>)}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  numberRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 4 },
  big: { color: '#0A1631', fontSize: 30, lineHeight: 36, fontWeight: '700', fontVariant: ['tabular-nums'] },
  of: { color: '#64748B', fontSize: 14, fontVariant: ['tabular-nums'] },
  trackWrap: { marginTop: 30 },
  track: { height: 16, borderRadius: 8, backgroundColor: '#E6EEFA', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 8, overflow: 'hidden' },
  shine: { position: 'absolute', top: 0, bottom: 0, width: 26, backgroundColor: 'rgba(255,255,255,0.45)' },
  milestone: { position: 'absolute', top: 4, width: 8, height: 8, borderRadius: 4, backgroundColor: '#FFFFFF', opacity: 0.9 },
  milestoneLit: { backgroundColor: '#FDE68A' },
  pin: { position: 'absolute', top: -30, width: 44, alignItems: 'center', zIndex: 2 },
  pinBubble: { paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8, backgroundColor: '#0A1631' },
  pinDone: { backgroundColor: '#0C8A5F' },
  pinText: { color: '#FFFFFF', fontSize: 11.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
  pinTip: { width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 6, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: '#0A1631' },
  pinTipDone: { borderTopColor: '#0C8A5F' },
  scale: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  scaleText: { color: '#A3AEC2', fontSize: 10.5, fontVariant: ['tabular-nums'] },
  scaleLit: { color: '#1D5FD0', fontWeight: '600' },
});
