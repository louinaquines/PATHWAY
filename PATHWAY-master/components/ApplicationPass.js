// components/ApplicationPass.js
// The application summary as a ticket with rubber-stamp statuses.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Svg, { Rect } from 'react-native-svg';
import { AppText as Text } from './AppText';
import { MotionTouchableOpacity, useReducedMotion } from './Motion';
import { ChevronRightIcon } from './Icons';
import { COLORS } from '../theme';

const INK = { approved: '#0C8A5F', review: '#B45309', fix: '#B91C1C' };
const WORD = { approved: 'Approved', review: 'In review', fix: 'Fix needed' };

function Stamp({ kind, stampKey }) {
  const reduced = useReducedMotion();
  const thump = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (kind !== 'approved' || reduced || !stampKey) return;
    AsyncStorage.getItem(stampKey).then(seen => {
      if (seen) return;
      thump.setValue(0);
      Animated.timing(thump, { toValue: 1, duration: 420, delay: 500, easing: Easing.out(Easing.back(2.2)), useNativeDriver: true }).start();
      AsyncStorage.setItem(stampKey, '1').catch(() => {});
    }).catch(() => {});
  }, [kind, stampKey, reduced]);
  const ink = INK[kind];
  return (
    <Animated.View style={[styles.stamp, { borderColor: ink, opacity: thump, transform: [{ rotate: kind === 'fix' ? '4deg' : '-7deg' }, { scale: thump.interpolate({ inputRange: [0, 1], outputRange: [1.7, 1] }) }] }]}>
      <View style={[styles.stampInner, { borderColor: ink }]}><Text style={[styles.stampText, { color: ink }]}>{WORD[kind]}</Text></View>
    </Animated.View>
  );
}

// Decorative barcode drawn from the student ID digits (not scannable).
function Barcode({ value = '', height = 30, width = 80 }) {
  const digits = String(value).replace(/\D/g, '').split('').map(Number);
  const bars = []; let x = 0;
  (digits.length ? digits : [2, 6, 2, 0, 0, 0, 0, 6]).forEach((d, i) => {
    const thick = 1 + (d % 3), gap = 1 + ((d + i) % 2);
    bars.push({ x, w: thick }); x += thick + gap;
    bars.push({ x, w: 1 }); x += 1 + 1;
  });
  const scale = width / Math.max(x, 1);
  return <Svg width={width} height={height}>{bars.map((b, i) => <Rect key={i} x={b.x * scale} y={0} width={Math.max(1, b.w * scale)} height={height} fill="#0A1631" />)}</Svg>;
}

// rows: [{ label, kind: 'approved' | 'review' | 'fix' | 'waiting', value, onPress }]
export default function ApplicationPass({ name, subtitle, idNumber, uid, rows }) {
  return (
    <View style={styles.pass}>
      <View style={styles.top}>
        <View style={styles.main}>
          <Text style={styles.kicker}>OJT APPLICATION PASS</Text>
          <Text style={styles.name} numberOfLines={2}>{name}</Text>
          {!!subtitle && <Text style={styles.sub} numberOfLines={1}>{subtitle}</Text>}
        </View>
        <View style={styles.perforation}>{Array.from({ length: 7 }).map((_, i) => <View key={i} style={styles.dot} />)}</View>
        <View style={styles.stub}>
          <Text style={styles.kicker}>ID</Text>
          <Text style={styles.id}>{idNumber || '—'}</Text>
          <Barcode value={idNumber} />
        </View>
        <View style={[styles.notch, styles.notchTop]} /><View style={[styles.notch, styles.notchBottom]} />
      </View>
      {rows.map((row, i) => {
        const Row = row.onPress ? MotionTouchableOpacity : View;
        return <Row key={row.label} onPress={row.onPress} accessibilityRole={row.onPress ? 'button' : undefined}
          accessibilityLabel={`${row.label}: ${row.kind === 'waiting' ? 'waiting' : WORD[row.kind]}${row.value ? `, ${row.value}` : ''}`}
          style={[styles.row, i > 0 && styles.rowDivider]}>
          <View style={styles.rowCopy}>
            <Text style={styles.rowLabel}>{row.label}</Text>
            {!!row.value && <Text style={styles.rowValue} numberOfLines={1}>{row.value}</Text>}
          </View>
          {row.kind === 'waiting' ? <Text style={styles.waiting}>waiting</Text> : <Stamp kind={row.kind} stampKey={uid && `passStamp:${uid}:${row.label}`} />}
          <View style={{ width: 18 }}>{row.onPress ? <ChevronRightIcon size={17} color="#A3AEC2" /> : null}</View>
        </Row>;
      })}
    </View>
  );
}

const BG = COLORS.background;
const styles = StyleSheet.create({
  pass: { backgroundColor: COLORS.surface, borderRadius: 22, borderWidth: 1, borderColor: '#E3ECFA', overflow: 'hidden' },
  top: { flexDirection: 'row', backgroundColor: '#EDF5FF', borderBottomWidth: 1, borderBottomColor: '#DCE8FA', borderStyle: 'dashed' },
  main: { flex: 1, minWidth: 0, padding: 16, gap: 3 },
  kicker: { color: '#5B7BB4', fontSize: 10.5, fontWeight: '700', letterSpacing: 1.2 },
  name: { color: '#0A1631', fontSize: 18, lineHeight: 23, fontWeight: '700' },
  sub: { color: COLORS.textSecondary, fontSize: 13 },
  perforation: { width: 2, paddingVertical: 14, justifyContent: 'space-between', alignItems: 'center' },
  dot: { width: 2, height: 6, borderRadius: 1, backgroundColor: '#B9CCEA' },
  stub: { width: 112, paddingVertical: 14, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center', gap: 4 },
  id: { color: '#0A1631', fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: 0.5 },
  notch: { position: 'absolute', right: 104, width: 18, height: 18, borderRadius: 9, backgroundColor: BG },
  notchTop: { top: -9 }, notchBottom: { bottom: -9 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, minHeight: 62, paddingVertical: 10 },
  rowDivider: { borderTopWidth: 1, borderTopColor: COLORS.borderLight },
  rowCopy: { flex: 1, minWidth: 0 },
  rowLabel: { color: '#0A1631', fontSize: 14.5, fontWeight: '600' },
  rowValue: { color: COLORS.textMuted, fontSize: 12.5, marginTop: 2 },
  waiting: { color: '#A3AEC2', fontSize: 12.5, fontStyle: 'italic' },
  stamp: { borderWidth: 2, borderRadius: 7, padding: 2 },
  stampInner: { borderWidth: 1, borderRadius: 5, paddingHorizontal: 7, paddingVertical: 2, borderStyle: 'dashed' },
  stampText: { fontSize: 11, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase' },
});
