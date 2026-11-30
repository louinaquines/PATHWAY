// components/JourneyMap.js
// "Your way to OJT": a hand-drawn road with four stops and the guide standing at the current one.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { AppText as Text } from './AppText';
import { MotionTouchableOpacity, useReducedMotion } from './Motion';
import { ChevronRightIcon } from './Icons';
import { COLORS } from '../theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const POSES = {
  waiting: require('../assets/pathway-guide-thinking.png'),
  fix: require('../assets/pathway-guide-worried.png'),
  ready: require('../assets/pathway-guide-pointing.png'),
  done: require('../assets/pathway-guide-success.png'),
};
const TONE = {
  waiting: { text: 'In review', bg: '#FFF4E0', fg: '#B45309' },
  fix: { text: 'Needs update', bg: '#FEE2E2', fg: '#B91C1C' },
  ready: { text: 'Your turn', bg: '#E8F1FF', fg: '#1D5FD0' },
  done: { text: 'All set', bg: '#E6F8F0', fg: '#0C8A5F' },
};
const H = 150;

// steps: [{ label, state: 'done' | 'current' | 'fix' | 'todo' }]
// One fixed character per stop, so it never flips while statuses change:
// Account and Documents point the way, Company wonders (question mark), Final celebrates.
function poseFor(at, allDone, count) {
  if (allDone || at >= count - 1) return POSES.done;
  if (at >= 2) return POSES.waiting;
  return POSES.ready;
}

export default function JourneyMap({ steps, mood = 'ready', title, message, button, onPress }) {
  const reduced = useReducedMotion();
  const [w, setW] = useState(0);
  const draw = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const guide = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const current = Math.max(0, steps.findIndex(s => s.state !== 'done'));
  const allDone = steps.every(s => s.state === 'done');
  const at = allDone ? steps.length - 1 : current;

  useEffect(() => {
    if (!w) return undefined;
    if (reduced) { draw.setValue(1); guide.setValue(1); return undefined; }
    draw.setValue(0); guide.setValue(0);
    Animated.sequence([
      Animated.timing(draw, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
      Animated.spring(guide, { toValue: 1, friction: 6, tension: 70, useNativeDriver: true }),
    ]).start();
    if (mood !== 'waiting') return undefined;
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1600, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [w, reduced, mood, at]);

  // Stops sit on a gentle wave from left to right; the last stop is the office.
  const pad = 26, usable = Math.max(0, w - pad * 2 - 36);
  const ys = [104, 78, 100, 64];
  const pts = steps.map((_, i) => ({ x: pad + (usable * i) / (steps.length - 1), y: ys[i % ys.length] }));
  const road = pts.reduce((d, p, i) => {
    if (!i) return `M ${p.x} ${p.y}`;
    const q = pts[i - 1], mx = (q.x + p.x) / 2;
    return `${d} C ${mx} ${q.y}, ${mx} ${p.y}, ${p.x} ${p.y}`;
  }, '');
  const doneUntil = pts.slice(0, at + 1).reduce((d, p, i) => {
    if (!i) return `M ${p.x} ${p.y}`;
    const q = pts[i - 1], mx = (q.x + p.x) / 2;
    return `${d} C ${mx} ${q.y}, ${mx} ${p.y}, ${p.x} ${p.y}`;
  }, '');
  const last = pts[pts.length - 1] || { x: 0, y: 0 };
  const here = pts[at] || { x: 0, y: 0 };
  const tone = TONE[mood] || TONE.ready;

  return (
    <View style={styles.card} accessible={false}>
      <View style={styles.head}>
        <Text style={styles.eyebrow}>Your way to OJT</Text>
        <View style={[styles.pill, { backgroundColor: tone.bg }]}><Text style={[styles.pillText, { color: tone.fg }]}>{tone.text}</Text></View>
      </View>
      <Text style={styles.stop}>Stop {Math.min(at + 1, steps.length)} of {steps.length} · {steps[at]?.label}</Text>

      <View accessible accessibilityRole="progressbar" accessibilityLabel={`Step ${at + 1} of ${steps.length}, ${steps[at]?.label}, ${tone.text}`}
        style={{ height: H }} onLayout={e => setW(e.nativeEvent.layout.width)}>
        {w > 0 && <Svg width={w} height={H} style={StyleSheet.absoluteFill}>
          <Path d={road} stroke="#D7E3F5" strokeWidth={9} strokeLinecap="round" fill="none" />
          <Path d={road} stroke="#FFFFFF" strokeWidth={2} strokeDasharray="6 7" strokeLinecap="round" fill="none" />
          {at > 0 && <AnimatedPath d={doneUntil} stroke={COLORS.primary} strokeWidth={9} strokeLinecap="round" fill="none"
            strokeDasharray="2000 2000" strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [2000, 0] })} />}
          {/* Office at the end of the road */}
          <G transform={`translate(${last.x + 8} ${last.y - 46})`}>
            <Rect x={0} y={10} width={30} height={34} rx={3} fill="#FFFFFF" stroke="#0B3B8C" strokeWidth={2} />
            <Rect x={6} y={16} width={6} height={6} rx={1} fill="#BFD6F7" /><Rect x={18} y={16} width={6} height={6} rx={1} fill="#BFD6F7" />
            <Rect x={6} y={27} width={6} height={6} rx={1} fill="#BFD6F7" /><Rect x={18} y={27} width={6} height={6} rx={1} fill="#BFD6F7" />
            <Path d="M 15 10 L 15 -6" stroke="#0B3B8C" strokeWidth={2} strokeLinecap="round" />
            <Path d="M 15 -6 L 27 -2 L 15 2 Z" fill={allDone ? '#10B981' : '#F8AA04'} />
          </G>
          {pts.map((p, i) => {
            const st = steps[i].state;
            const fill = st === 'done' ? '#10B981' : st === 'fix' ? '#EF4444' : i === at ? COLORS.primary : '#FFFFFF';
            return <G key={i}>
              <Circle cx={p.x} cy={p.y} r={11} fill={fill} stroke={st === 'todo' && i !== at ? '#C7D3E6' : '#FFFFFF'} strokeWidth={3} />
              {st === 'done' && <Path d={`M ${p.x - 4.5} ${p.y} L ${p.x - 1} ${p.y + 3.5} L ${p.x + 5} ${p.y - 3.5}`} stroke="#FFFFFF" strokeWidth={2.4} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
              {st === 'fix' && <Path d={`M ${p.x} ${p.y - 5} L ${p.x} ${p.y + 1} M ${p.x} ${p.y + 4.5} L ${p.x} ${p.y + 4.6}`} stroke="#FFFFFF" strokeWidth={2.6} strokeLinecap="round" />}
              {st !== 'done' && st !== 'fix' && <Circle cx={p.x} cy={p.y} r={3} fill={i === at ? '#FFFFFF' : '#C7D3E6'} />}
            </G>;
          })}
        </Svg>}
        {w > 0 && mood === 'waiting' && !allDone && <Animated.View pointerEvents="none" style={[styles.pulse, { left: here.x - 18, top: here.y - 18, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.6] }) }] }]} />}
        {w > 0 && <Animated.Image source={poseFor(at, allDone, steps.length)} resizeMode="contain" accessible={false}
          style={[styles.guide, { left: here.x - 30, top: here.y - 78, opacity: guide, transform: [{ translateY: guide.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }]} />}
        {w > 0 && pts.map((p, i) => <Text key={i} numberOfLines={1} style={[styles.label, { left: p.x - 36, top: p.y + 15 }, i === at && styles.labelHere]}>{steps[i].label}</Text>)}
      </View>

      <View style={styles.quote}>
        {!!title && <Text style={styles.quoteTitle}>{title}</Text>}
        {!!message && <Text style={styles.quoteText}>{message}</Text>}
      </View>
      {!!button && <MotionTouchableOpacity onPress={onPress} accessibilityRole="button" style={styles.button}>
        <Text style={styles.buttonText}>{button}</Text><ChevronRightIcon size={17} color="#FFFFFF" />
      </MotionTouchableOpacity>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: 24, borderWidth: 1, borderColor: '#E3ECFA', padding: 18, gap: 4 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrow: { color: '#0A1631', fontSize: 17, fontWeight: '700' },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontSize: 12, fontWeight: '700' },
  stop: { color: COLORS.textSecondary, fontSize: 13, marginBottom: 2 },
  pulse: { position: 'absolute', width: 36, height: 36, borderRadius: 18, borderWidth: 3, borderColor: '#F59E0B' },
  guide: { position: 'absolute', width: 60, height: 66 },
  label: { position: 'absolute', width: 72, textAlign: 'center', color: COLORS.textMuted, fontSize: 11.5 },
  labelHere: { color: '#0A1631', fontWeight: '700' },
  quote: { marginTop: 6, gap: 3 },
  quoteTitle: { color: '#0A1631', fontSize: 16, fontWeight: '700' },
  quoteText: { color: COLORS.textSecondary, fontSize: 14, lineHeight: 20 },
  button: { marginTop: 12, minHeight: 50, borderRadius: 16, backgroundColor: COLORS.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  buttonText: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '700' },
});
