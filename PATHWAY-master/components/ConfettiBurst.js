import React, { useEffect, useMemo, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { COLORS } from '../theme';

// One short, full-screen burst that starts at the success card and falls across the
// dimmed backdrop. Built on React Native Animated only (no extra library), so it runs in
// Expo Go and in builds. Pieces fade out before the success card closes.
const PALETTE = [COLORS.primary || '#1E40AF', '#2563EB', '#F5B800', '#FFD566', '#FFFFFF', '#93C5FD'];
const COUNT = 38;
const DURATION = 1800;

export default function ConfettiBurst({ originY = 0.42 }) {
  const { width, height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  const pieces = useMemo(() => Array.from({ length: COUNT }, (_, i) => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5; // mostly upward fan
    const speed = 0.45 + Math.random() * 0.55;
    const dx = Math.cos(angle) * speed * width * 0.75;
    const up = Math.sin(angle) * speed * height * 0.35;
    const fall = height * (0.45 + Math.random() * 0.35);
    return {
      key: i,
      color: PALETTE[i % PALETTE.length],
      w: 6 + Math.random() * 6,
      h: Math.random() < 0.35 ? 6 + Math.random() * 4 : 10 + Math.random() * 6,
      round: Math.random() < 0.35,
      dx, up, fall,
      spin: (Math.random() < 0.5 ? -1 : 1) * (240 + Math.random() * 360),
    };
  }), [width, height]);

  useEffect(() => {
    const anim = Animated.timing(progress, {
      toValue: 1, duration: DURATION, easing: Easing.linear,
      useNativeDriver: Platform.OS !== 'web',
    });
    anim.start();
    return () => anim.stop();
  }, [progress]);

  const ox = width / 2;
  const oy = height * originY;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessible={false} importantForAccessibility="no-hide-descendants">
      {pieces.map(p => {
        // Up-and-out first, then gravity pulls the piece down past its start point.
        // Animated interpolation configs are sent to the native driver; easing
        // belongs on Animated.timing, not on interpolate().
        const translateX = progress.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, p.dx * 0.7, p.dx] });
        const translateY = progress.interpolate({ inputRange: [0, 0.28, 1], outputRange: [0, p.up, p.up + p.fall] });
        const rotate = progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] });
        const opacity = progress.interpolate({ inputRange: [0, 0.06, 0.72, 1], outputRange: [0, 1, 1, 0] });
        return (
          <Animated.View
            key={p.key}
            style={{
              position: 'absolute', left: ox - p.w / 2, top: oy - p.h / 2,
              width: p.w, height: p.h, borderRadius: p.round ? p.w / 2 : 2,
              backgroundColor: p.color,
              borderWidth: p.color === '#FFFFFF' ? StyleSheet.hairlineWidth : 0, borderColor: '#CBD5E1',
              opacity, transform: [{ translateX }, { translateY }, { rotate }],
            }}
          />
        );
      })}
    </View>
  );
}
