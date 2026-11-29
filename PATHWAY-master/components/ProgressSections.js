// components/ProgressSections.js
// Building blocks for the detailed OJT Progress screen.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { AppText as Text } from './AppText';
import { MotionTouchableOpacity, useReducedMotion } from './Motion';
import { ChevronRightIcon } from './Icons';
import { COLORS } from '../theme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const INK = '#0A1631';

export function Section({ title, meta, children, onPress, action }) {
  return <View style={styles.card}>
    <View style={styles.head}>
      <Text style={styles.title}>{title}</Text>
      {!!meta && <Text style={styles.meta}>{meta}</Text>}
    </View>
    {children}
    {!!onPress && <MotionTouchableOpacity onPress={onPress} accessibilityRole="button" style={styles.action}>
      <Text style={styles.actionText}>{action}</Text><ChevronRightIcon size={15} color={COLORS.primary} />
    </MotionTouchableOpacity>}
  </View>;
}

// ── 1. Road to clearance: three rings ──
function Ring({ value = 0, done, label, sub, icon, delay = 0 }) {
  const reduced = useReducedMotion();
  const size = 66, stroke = 6, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value));
  const anim = useRef(new Animated.Value(reduced ? v : 0)).current;
  useEffect(() => {
    if (reduced) { anim.setValue(v); return; }
    anim.setValue(0);
    Animated.timing(anim, { toValue: v, duration: 900, delay, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }, [v, reduced]);
  const color = done ? '#10B981' : '#0B5FD3';
  return <View style={styles.ring} accessible accessibilityLabel={`${label}: ${sub}`}>
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="#E6EEFA" strokeWidth={stroke} fill="#FFFFFF" />
        <AnimatedCircle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={anim.interpolate({ inputRange: [0, 1], outputRange: [c, 0] })}
          transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        {done && <Path d={`M ${size * 0.34} ${size * 0.52} L ${size * 0.45} ${size * 0.63} L ${size * 0.67} ${size * 0.39}`} stroke="#0C8A5F" strokeWidth={3.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
      </Svg>
      {!done && <View style={[StyleSheet.absoluteFill, styles.ringCenter]}>{icon || <Text style={styles.ringPct}>{Math.round(v * 100)}%</Text>}</View>}
    </View>
    <Text style={styles.ringLabel}>{label}</Text>
    <Text style={[styles.ringSub, done && { color: '#0C8A5F' }]} numberOfLines={1}>{sub}</Text>
  </View>;
}

export function ClearanceRings({ docs, hours, cleared }) {
  const count = [docs.done, hours.done, cleared].filter(Boolean).length;
  return <Section title="Road to clearance" meta={cleared ? 'Cleared' : `${count} of 3 done`}>
    <View style={styles.rings}>
      <Ring label="Documents" value={docs.value} done={docs.done} sub={docs.sub} />
      <Ring label="Hours" value={hours.value} done={hours.done} sub={hours.sub} delay={150} />
      <Ring label="Sign-off" value={cleared ? 1 : 0} done={cleared} sub={cleared ? 'Cleared' : docs.done && hours.done ? 'With coordinator' : 'After the first two'} delay={300}
        icon={<Svg width={22} height={22} viewBox="0 0 24 24"><Path d="M12 3l7 3v5c0 4.4-3 8.4-7 9.5C8 19.4 5 15.4 5 11V6z" stroke="#94A3B8" strokeWidth={1.8} fill="none" strokeLinejoin="round" /></Svg>} />
    </View>
    {cleared && <View style={styles.clearedStamp}><Text style={styles.clearedText}>READY · CLEARED</Text></View>}
  </Section>;
}

// ── 3. Attendance: 4-week grid ──
const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const STATE = {
  done: { bg: '#10B981', label: 'Completed' },
  open: { bg: '#F59E0B', label: 'Open time-out' },
  none: { bg: '#FFFFFF', border: '#E2A9A9', label: 'No record' },
  future: { bg: '#F1F5F9', label: 'Upcoming' },
};

export function AttendanceGrid({ attendance, onPress }) {
  const reduced = useReducedMotion();
  const [picked, setPicked] = useState(null);
  const byDate = new Map(attendance.map(a => [a.date, a]));
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const monday = new Date(today); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - 21);
  const weeks = Array.from({ length: 4 }, (_, w) => Array.from({ length: 5 }, (_, d) => {
    const day = new Date(monday); day.setDate(monday.getDate() + w * 7 + d);
    const rec = byDate.get(keyOf(day));
    const state = day > today ? 'future' : rec?.timeIn && rec?.timeOut ? 'done' : rec?.timeIn ? 'open' : day.getTime() === today.getTime() ? 'future' : 'none';
    return { day, rec, state };
  }));
  const anims = useRef(Array.from({ length: 20 }, () => new Animated.Value(reduced ? 1 : 0))).current;
  useEffect(() => {
    if (reduced) return;
    anims.forEach(a => a.setValue(0));
    Animated.stagger(35, anims.map(a => Animated.timing(a, { toValue: 1, duration: 220, useNativeDriver: true }))).start();
  }, [reduced]);
  const hours = attendance.reduce((s, a) => s + (Number(a.hoursToday) || 0), 0);
  const open = attendance.filter(a => a.timeIn && !a.timeOut).length;
  const time = v => v ? new Date(v).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' }) : '—';
  return <Section title="Attendance" meta="Last 4 weeks" onPress={onPress} action={`View all ${attendance.length} records`}>
    <View style={styles.gridHead}>{['M', 'T', 'W', 'T', 'F'].map((d, i) => <Text key={i} style={styles.gridDay}>{d}</Text>)}</View>
    {weeks.map((week, w) => <View key={w} style={styles.gridRow}>
      <Text style={styles.gridWeek}>{week[0].day.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}</Text>
      {week.map((cell, d) => {
        const st = STATE[cell.state], a = anims[w * 5 + d];
        return <MotionTouchableOpacity key={d} accessibilityRole="button" accessibilityLabel={`${cell.day.toDateString()}: ${st.label}`}
          onPress={() => setPicked(cell)} style={styles.gridCellWrap}>
          <Animated.View style={[styles.gridCell, { backgroundColor: st.bg, borderColor: st.border || 'transparent', opacity: a, transform: [{ scale: a.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) }] },
            picked?.day.getTime() === cell.day.getTime() && styles.gridPicked]} />
        </MotionTouchableOpacity>;
      })}
    </View>)}
    <View style={styles.legend}>{['done', 'open', 'none'].map(k => <View key={k} style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: STATE[k].bg, borderColor: STATE[k].border || 'transparent' }]} /><Text style={styles.legendText}>{STATE[k].label}</Text></View>)}</View>
    <Text style={styles.summary}>{picked
      ? `${picked.day.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric' })} · ${picked.rec ? `In ${time(picked.rec.timeIn)} · Out ${time(picked.rec.timeOut)} · ${Number(picked.rec.hoursToday || 0)}h` : STATE[picked.state].label}`
      : `${attendance.length} days · ${Math.round(hours * 10) / 10}h${open ? ` · ${open} open time-out${open === 1 ? '' : 's'}` : ''}`}</Text>
  </Section>;
}

// ── 4. Logbook: week strip ──
const WEEK = { approved: { bg: '#E6F8F0', fg: '#0C8A5F', mark: '✓' }, rejected: { bg: '#FEE2E2', fg: '#B91C1C', mark: '!' }, pending: { bg: '#FFF4E0', fg: '#B45309', mark: '•' } };
export function WeekStrip({ logbook, onPress }) {
  const reduced = useReducedMotion();
  const weeks = [...logbook].sort((a, b) => (a.weekNum || 0) - (b.weekNum || 0));
  const slide = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => { if (!reduced) Animated.timing(slide, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [reduced]);
  const toRevise = logbook.filter(l => l.status === 'rejected').length;
  return <Section title="Logbook" meta={`${logbook.length} ${logbook.length === 1 ? 'entry' : 'entries'}${toRevise ? ` · ${toRevise} to revise` : ''}`} onPress={onPress} action="Open logbook">
    <Animated.View style={[styles.strip, { opacity: slide, transform: [{ translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }]}>
      {weeks.map(entry => { const s = WEEK[entry.status] || WEEK.pending; return <MotionTouchableOpacity key={entry.id} onPress={onPress} accessibilityRole="button" accessibilityLabel={`Week ${entry.weekNum}: ${entry.status}`} style={[styles.chip, { backgroundColor: s.bg }]}>
        <Text style={[styles.chipWeek, { color: s.fg }]}>W{entry.weekNum}</Text><Text style={[styles.chipMark, { color: s.fg }]}>{s.mark}</Text>
      </MotionTouchableOpacity>; })}
      <MotionTouchableOpacity onPress={onPress} accessibilityRole="button" accessibilityLabel="Add next week" style={[styles.chip, styles.chipNext]}><Text style={styles.chipNextText}>+</Text></MotionTouchableOpacity>
    </Animated.View>
  </Section>;
}

// ── 5. Requirements: document shelf ──
const ACRONYM = { dtr: 'DTR', cor: 'COR', moa: 'MOA', nbi: 'NBI', id: 'ID' };
export const docName = id => String(id).split(/[_\s]+/).map(w => ACRONYM[w.toLowerCase()] || (w[0] || '').toUpperCase() + w.slice(1).toLowerCase()).join(' ');
const DOC = { approved: '#10B981', submitted: '#F59E0B', pending: '#F59E0B', rejected: '#EF4444' };
export function DocShelf({ requirements = {}, onPress }) {
  const entries = Object.entries(requirements);
  const approved = entries.filter(([, r]) => r?.status === 'approved').length;
  return <Section title="Requirements" meta={entries.length ? `${approved} of ${entries.length} approved` : 'None yet'} onPress={onPress} action="Open requirements">
    <View style={styles.shelf}>{entries.map(([id, r]) => <View key={id} style={styles.doc} accessible accessibilityLabel={`${docName(id)}: ${r?.status || 'missing'}`}>
      <View style={[styles.docDot, { backgroundColor: DOC[r?.status] || '#CBD5E1' }]} /><Text style={styles.docText} numberOfLines={1}>{docName(id)}</Text>
    </View>)}</View>
  </Section>;
}

// ── 7. Placement line ──
export function PlacementLine({ company, department, status, onPress }) {
  return <MotionTouchableOpacity onPress={onPress} accessibilityRole="button" style={styles.placement}>
    <Text style={styles.placementText} numberOfLines={1}><Text style={styles.placementCompany}>{company || 'No company yet'}</Text>{department ? ` · ${department}` : ''}{status ? ` · ${String(status)[0].toUpperCase()}${String(status).slice(1)}` : ''}</Text>
    <ChevronRightIcon size={16} color={COLORS.primary} />
  </MotionTouchableOpacity>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: 20, borderWidth: 1, borderColor: '#E3ECFA', padding: 16, gap: 12, marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  title: { color: INK, fontSize: 16, fontWeight: '700' },
  meta: { color: COLORS.textMuted, fontSize: 12.5, fontVariant: ['tabular-nums'] },
  action: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4 },
  actionText: { color: COLORS.primary, fontSize: 13.5, fontWeight: '600' },
  rings: { flexDirection: 'row', justifyContent: 'space-between' },
  ring: { flex: 1, alignItems: 'center', gap: 4 },
  ringCenter: { alignItems: 'center', justifyContent: 'center' },
  ringPct: { color: INK, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  ringLabel: { color: INK, fontSize: 13, fontWeight: '600', marginTop: 2 },
  ringSub: { color: COLORS.textMuted, fontSize: 11.5, fontVariant: ['tabular-nums'] },
  clearedStamp: { alignSelf: 'center', borderWidth: 2, borderColor: '#0C8A5F', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3, transform: [{ rotate: '-4deg' }] },
  clearedText: { color: '#0C8A5F', fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  gridHead: { flexDirection: 'row', paddingLeft: 52 },
  gridDay: { flex: 1, textAlign: 'center', color: COLORS.textMuted, fontSize: 11 },
  gridRow: { flexDirection: 'row', alignItems: 'center' },
  gridWeek: { width: 52, color: COLORS.textMuted, fontSize: 11, fontVariant: ['tabular-nums'] },
  gridCellWrap: { flex: 1, alignItems: 'center', paddingVertical: 3 },
  gridCell: { width: 26, height: 26, borderRadius: 7, borderWidth: 1.5 },
  gridPicked: { borderColor: INK },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 10, height: 10, borderRadius: 3, borderWidth: 1.2 },
  legendText: { color: COLORS.textMuted, fontSize: 11.5 },
  summary: { color: COLORS.textSecondary, fontSize: 13, fontVariant: ['tabular-nums'] },
  strip: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { minWidth: 58, height: 40, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 10 },
  chipWeek: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  chipMark: { fontSize: 14, fontWeight: '800' },
  chipNext: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#B9CCEA', backgroundColor: '#FFFFFF' },
  chipNextText: { color: '#5B7BB4', fontSize: 18, fontWeight: '600' },
  shelf: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  doc: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 11, backgroundColor: '#F4F7FD', borderWidth: 1, borderColor: '#E7EDFA', maxWidth: '100%' },
  docDot: { width: 8, height: 8, borderRadius: 4 },
  docText: { color: INK, fontSize: 13, fontWeight: '500', flexShrink: 1 },
  placement: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 16, backgroundColor: '#EDF5FF', marginBottom: 12 },
  placementText: { flex: 1, color: COLORS.textSecondary, fontSize: 13.5 },
  placementCompany: { color: INK, fontWeight: '700' },
});
