// components/Stationery.js
// Small real-object details for cards: time-card punch holes and stamp, ID badge clip,
// receipt torn edge and sticky-note tape. One detail per card; content stays first.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AppText as Text } from './AppText';
import { useReducedMotion } from './Motion';

const MONO = { fontFamily: 'monospace' };

// Row of punch holes along the top edge of a time card.
export function PunchHoles({ count = 7, color = '#EEF2F8', border = '#DCE3EE' }) {
  return <View pointerEvents="none" accessible={false} style={styles.holes}>
    {Array.from({ length: count }).map((_, i) => <View key={i} style={[styles.hole, { backgroundColor: color, borderColor: border }]} />)}
  </View>;
}

// Tilted ink stamp; thumps down once when it first appears.
export function InkStamp({ text, color = '#0C8A5F', rotate = -8, style }) {
  const reduced = useReducedMotion();
  const thump = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) return;
    Animated.timing(thump, { toValue: 1, duration: 380, delay: 700, easing: Easing.out(Easing.back(2.4)), useNativeDriver: true }).start();
  }, [text, reduced]);
  return <Animated.View pointerEvents="none" accessible={false} style={[styles.stamp, { borderColor: color, opacity: thump.interpolate({ inputRange: [0, 1], outputRange: [0, 0.9] }), transform: [{ rotate: `${rotate}deg` }, { scale: thump.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] }) }] }, style]}>
    <Text style={[styles.stampText, MONO, { color }]}>{text}</Text>
  </Animated.View>;
}

export function SerialNo({ value }) {
  return value ? <Text style={[styles.serial, MONO]} numberOfLines={1}>NO. {value}</Text> : null;
}

// ID badge clip that sits above the card's top edge (give the card marginTop ~12).
export function BadgeClip() {
  return <View pointerEvents="none" accessible={false} style={styles.clipWrap}>
    <View style={styles.clip}><View style={styles.clipSlot} /></View>
  </View>;
}

// Decorative barcode strip.
export function BarStrip({ seed = '' }) {
  const digits = String(seed || '26200006').replace(/\D/g, '').split('').map(Number);
  return <View pointerEvents="none" accessible={false} style={styles.bars}>
    {digits.concat(digits.slice().reverse()).map((d, i) => <View key={i} style={{ width: 1 + (d % 3), height: 14, backgroundColor: '#0A1631', marginRight: 1 + ((d + i) % 2) }} />)}
  </View>;
}

// Zigzag torn edge along the bottom of a receipt slip.
export function TornEdge({ color = '#FFFFFF', page = '#F6F8FB' }) {
  const teeth = 24;
  const d = Array.from({ length: teeth }, (_, i) => `L ${((i + 0.5) / teeth) * 100} 0 L ${((i + 1) / teeth) * 100} 6`).join(' ');
  return <View pointerEvents="none" accessible={false} style={styles.torn}>
    <Svg width="100%" height="7" viewBox="0 0 100 7" preserveAspectRatio="none">
      <Path d={`M 0 6 ${d} L 100 7 L 0 7 Z`} fill={page} />
      <Path d={`M 0 6 ${d}`} fill="none" stroke={color} strokeWidth={0.01} />
    </Svg>
  </View>;
}

// Strip of tape holding a sticky note.
export function Tape({ rotate = 3 }) {
  return <View pointerEvents="none" accessible={false} style={[styles.tape, { transform: [{ translateX: -30 }, { rotate: `${rotate}deg` }] }]} />;
}

const styles = StyleSheet.create({
  holes: { position: 'absolute', top: 7, left: 16, right: 16, flexDirection: 'row', justifyContent: 'space-between' },
  hole: { width: 8, height: 8, borderRadius: 4, borderWidth: 1 },
  stamp: { position: 'absolute', borderWidth: 1.6, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 2 },
  stampText: { fontSize: 11.5, fontWeight: '700', letterSpacing: 0.6 },
  serial: { color: '#94A3B8', fontSize: 11, letterSpacing: 0.4 },
  clipWrap: { position: 'absolute', top: -12, left: 0, right: 0, alignItems: 'center', zIndex: 3 },
  clip: { width: 46, height: 18, borderRadius: 6, backgroundColor: '#CBD5E1', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 4 },
  clipSlot: { width: 22, height: 5, borderRadius: 3, backgroundColor: '#F6F8FB' },
  bars: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 10, opacity: 0.85 },
  torn: { position: 'absolute', left: 0, right: 0, bottom: -1, height: 7 },
  tape: { position: 'absolute', top: -8, left: '50%', width: 60, height: 16, backgroundColor: 'rgba(191,215,250,0.8)', zIndex: 3 },
});
