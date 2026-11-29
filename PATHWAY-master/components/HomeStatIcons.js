// components/HomeStatIcons.js
// Small illustrated icons for the Home stat cards.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useReducedMotion } from './Motion';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Ring fills to the verified percentage, with a check in the middle.
export function VerifiedRing({ percent = 0, size = 42 }) {
  const reduced = useReducedMotion();
  const stroke = 4.5, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const value = Math.max(0, Math.min(100, Number(percent) || 0));
  const fill = useRef(new Animated.Value(reduced ? value : 0)).current;
  useEffect(() => {
    if (reduced) { fill.setValue(value); return; }
    Animated.timing(fill, { toValue: value, duration: 900, delay: 200, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [value, reduced]);
  return (
    <View accessible={false} style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} fill="#FFFFFF" stroke="#CFF3E1" strokeWidth={stroke} />
        <AnimatedCircle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#10B981" strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={fill.interpolate({ inputRange: [0, 100], outputRange: [c, 0] })}
          transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        <Path d={`M ${size * 0.34} ${size * 0.52} L ${size * 0.45} ${size * 0.63} L ${size * 0.67} ${size * 0.39}`} fill="none" stroke="#079D6D" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

// A little clock whose minute hand keeps ticking while logs wait for review.
export function PendingClock({ waiting = 0, size = 42 }) {
  const reduced = useReducedMotion();
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced || !waiting) { spin.setValue(0); return undefined; }
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 6000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [reduced, waiting]);
  const mid = size / 2;
  const ticks = [0, 90, 180, 270].map(a => {
    const rad = (a * Math.PI) / 180, o = mid - 5.5, i = mid - 8.5;
    return `M ${mid + Math.cos(rad) * i} ${mid + Math.sin(rad) * i} L ${mid + Math.cos(rad) * o} ${mid + Math.sin(rad) * o}`;
  }).join(' ');
  return (
    <View accessible={false} style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={mid} cy={mid} r={mid - 2.5} fill="#FFFFFF" stroke="#FDBA74" strokeWidth={4.5} strokeDasharray={waiting ? '6 4' : undefined} />
        <Path d={ticks} stroke="#F3B37A" strokeWidth={2} strokeLinecap="round" />
        <Path d={`M ${mid} ${mid} L ${mid + 6} ${mid + 4}`} stroke="#C2410C" strokeWidth={2.6} strokeLinecap="round" />
        <Circle cx={mid} cy={mid} r={2.4} fill="#C2410C" />
      </Svg>
      <Animated.View style={{ position: 'absolute', width: size, height: size, transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }}>
        <Svg width={size} height={size}><Path d={`M ${mid} ${mid} L ${mid} ${mid - 11}`} stroke="#EF850A" strokeWidth={2.4} strokeLinecap="round" /></Svg>
      </Animated.View>
    </View>
  );
}
