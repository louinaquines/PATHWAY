// components/StickerSheet.js
// A few small playful shapes scattered on a card; they pop in one after another.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { useReducedMotion } from './Motion';

// Positions are percentages of the card so the layout holds on any width.
const STICKERS = [
  { left: '52%', top: '12%', size: 18, rotate: 0, draw: s => <Circle cx={s / 2} cy={s / 2} r={s / 2 - 1} fill="#FCE7A6" /> },
  { left: '44%', top: '62%', size: 20, rotate: -10, draw: s => <Path d={`M ${s / 2} 2 L ${s - 2} ${s - 3} L 2 ${s - 3} Z`} fill="#BFD7FA" /> },
  { left: '60%', top: '78%', size: 30, rotate: 0, draw: s => <Path d={`M 2 ${s / 2} q ${s / 6} -${s / 4} ${s / 3} 0 t ${s / 3} 0 t ${s / 3 - 4} 0`} stroke="#7DB4FF" strokeWidth={3} fill="none" strokeLinecap="round" /> },
  { left: '36%', top: '8%', size: 14, rotate: 18, draw: s => <Rect x={1} y={1} width={s - 2} height={s - 2} rx={3} fill="#C7DBFA" /> },
  { left: '88%', top: '10%', size: 18, rotate: 0, draw: s => <Path d={`M ${s / 2} 1 L ${s / 2} ${s - 1} M 1 ${s / 2} L ${s - 1} ${s / 2} M 4 4 L ${s - 4} ${s - 4} M ${s - 4} 4 L 4 ${s - 4}`} stroke="#E0A800" strokeWidth={2} strokeLinecap="round" /> },
  { left: '30%', top: '84%', size: 9, rotate: 0, draw: s => <Circle cx={s / 2} cy={s / 2} r={s / 2 - 0.5} fill="#FCE7A6" /> },
];

export default function StickerSheet() {
  const reduced = useReducedMotion();
  const pops = useRef(STICKERS.map(() => new Animated.Value(reduced ? 1 : 0))).current;
  useEffect(() => {
    if (reduced) { pops.forEach(v => v.setValue(1)); return; }
    pops.forEach(v => v.setValue(0));
    Animated.stagger(110, pops.map(v => Animated.spring(v, { toValue: 1, friction: 5, tension: 120, useNativeDriver: true }))).start();
  }, [reduced]);
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    {STICKERS.map((st, i) => <Animated.View key={i} style={{ position: 'absolute', left: st.left, top: st.top, opacity: pops[i],
      transform: [{ scale: pops[i].interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }, { rotate: `${st.rotate}deg` }] }}>
      <Svg width={st.size} height={st.size}>{st.draw(st.size)}</Svg>
    </Animated.View>)}
  </View>;
}
