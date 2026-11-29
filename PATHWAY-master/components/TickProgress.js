import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import { useReducedMotion } from './Motion';

// Filled gradient bar for the done part, thin vertical ticks for what is left.
// The fill grows from zero each time the screen opens, then a shine sweeps across it and its label.
export default function TickProgress({ progress = 0, height = 34, accessibilityLabel, percent }) {
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const p = Math.max(0, Math.min(1, progress));
  const gap = 8, tick = 3, radius = Math.round(height / 3);
  const target = p > 0 ? Math.max(height * 0.6, (w - gap) * p) : 0;
  const grow = useRef(new Animated.Value(0)).current;
  const shine = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!w) return undefined;
    if (reduced) { grow.setValue(1); return undefined; }
    grow.setValue(0); shine.setValue(0);
    Animated.timing(grow, { toValue: 1, duration: 1100, delay: 120, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    const loop = Animated.loop(Animated.sequence([
      Animated.delay(1300),
      Animated.timing(shine, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(shine, { toValue: 0, duration: 0, useNativeDriver: true }),
      Animated.delay(1800),
    ]));
    loop.start();
    return () => loop.stop();
  }, [w, p, reduced]);

  const ticks = [];
  for (let x = 0; x + tick <= w; x += tick + 7) ticks.push(x);
  const fillWidth = grow.interpolate({ inputRange: [0, 1], outputRange: [0, Math.min(target, w)] });

  return (
    <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height }} accessibilityRole="progressbar" accessibilityLabel={accessibilityLabel} accessibilityValue={{ min: 0, max: 100, now: percent }}>
      {w > 0 && <Svg width={w} height={height} style={StyleSheet.absoluteFill}>
        {ticks.map(x => <Rect key={x} x={x} y={2} width={tick} height={height - 4} rx={1.5} fill="#D5DDEA" />)}
      </Svg>}
      {w > 0 && target > 0 && <Animated.View style={[styles.fill, { width: Animated.add(fillWidth, gap), height, borderRadius: radius, backgroundColor: '#F6F8FB' }]}>
        <Animated.View style={{ width: fillWidth, height, borderRadius: radius, overflow: 'hidden' }}>
          {/* Full-width gradient inside a growing clip, so the colours never stretch. */}
          <Svg width={Math.max(target, 1)} height={height}>
            <Defs>
              <LinearGradient id="pwTickFill" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#3FB6F5" /><Stop offset="0.5" stopColor="#1D6FE8" /><Stop offset="1" stopColor="#0B4FC2" />
              </LinearGradient>
            </Defs>
            <Rect x="0" y="0" width={Math.max(target, 1)} height={height} fill="url(#pwTickFill)" />
          </Svg>
          {!reduced && <Animated.View pointerEvents="none" style={[styles.shine, { transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-40, Math.max(target, 40) + 20] }) }, { skewX: '-22deg' }] }]} />}
        </Animated.View>
      </Animated.View>}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { position: 'absolute', left: 0, top: 0 },
  shine: { position: 'absolute', top: -4, bottom: -4, width: 22, backgroundColor: 'rgba(255,255,255,0.55)' },
});
