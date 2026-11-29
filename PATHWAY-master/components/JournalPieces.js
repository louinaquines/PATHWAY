// components/JournalPieces.js
// Logbook screen pieces: this-week page strip, needs-attention banner, filter chips and journal pages.
import React, { useEffect, useRef } from 'react';
import { Animated, Easing, LayoutAnimation, Platform, StyleSheet, UIManager, View } from 'react-native';
import { AppText as Text } from './AppText';
import { MotionTouchableOpacity, useReducedMotion } from './Motion';
import { ArrowRightIcon, ChevronIcon } from './Icons';
import Svg, { Circle, Path } from 'react-native-svg';
import { COLORS } from '../theme';

if (Platform.OS === 'android') UIManager.setLayoutAnimationEnabledExperimental?.(true);
const INK = '#0A1631';
const pad = n => String(n).padStart(2, '0');
export const dayKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const entryDate = entry => {
  const raw = entry.periodStart || (entry.createdAt?.toDate ? entry.createdAt.toDate() : entry.createdAt);
  const d = typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? new Date(`${raw}T00:00:00`) : new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
};
export const mondayOf = d => { const m = new Date(d); m.setHours(0, 0, 0, 0); m.setDate(m.getDate() - ((m.getDay() + 6) % 7)); return m; };

const STAMP = {
  approved: { color: '#0C8A5F', bg: '#E6F8F0', text: 'Approved', mark: '✓' },
  pending: { color: '#B45309', bg: '#FFF4E0', text: 'In review', mark: '◷' },
  rejected: { color: '#B91C1C', bg: '#FEE2E2', text: 'Revise', mark: '!' },
  draft: { color: '#1D5FD0', bg: '#E8F1FF', text: 'Draft', mark: '✎' },
};

// Drawn status marks (not text glyphs, which render differently on each phone).
export function Mark({ kind, color, size = 16 }) {
  const p = { stroke: color, strokeWidth: 2.4, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' };
  return <Svg width={size} height={size} viewBox="0 0 24 24">
    {kind === 'approved' && <Path d="M5 12.5l4.5 4.5L19 7.5" {...p} />}
    {kind === 'pending' && <><Circle cx="12" cy="12" r="8" {...p} /><Path d="M12 8v4.5l3 2" {...p} /></>}
    {kind === 'rejected' && <><Path d="M12 6v8" {...p} /><Circle cx="12" cy="18" r="1.4" fill={color} /></>}
    {kind === 'draft' && <Path d="M5 19l1-4L16 5l3 3L9 18z" {...p} />}
    {kind === 'add' && <Path d="M12 6v12M6 12h12" {...p} />}
  </Svg>;
}

// ── This week: one page tab per workday (daily) or per recent week (weekly) ──
export function WeekPages({ entries, daily, summary, onAdd }) {
  const reduced = useReducedMotion();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const monday = mondayOf(today);
  const slots = daily
    ? Array.from({ length: 5 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() + i); return { key: dayKey(d), label: ['M', 'T', 'W', 'T', 'F'][i], date: d, future: d > today }; })
    : Array.from({ length: 5 }, (_, i) => { const d = new Date(monday); d.setDate(monday.getDate() - (4 - i) * 7); return { key: dayKey(d), label: `W${d.getDate()}`, date: d, future: false, week: true }; });
  const find = slot => entries.find(e => { const d = entryDate(e); return d && (slot.week ? dayKey(mondayOf(d)) === slot.key : dayKey(d) === slot.key); });
  const flips = useRef(slots.map(() => new Animated.Value(reduced ? 1 : 0))).current;
  useEffect(() => {
    if (reduced) return;
    flips.forEach(f => f.setValue(0));
    Animated.stagger(90, flips.map(f => Animated.timing(f, { toValue: 1, duration: 320, easing: Easing.out(Easing.back(1.6)), useNativeDriver: true }))).start();
  }, [reduced]);
  const written = slots.filter(s => find(s)).length;
  return <View style={styles.card}>
    <View style={styles.head}><Text style={styles.title}>{daily ? 'This week' : 'Recent weeks'}</Text><Text style={styles.meta}>{written} of {slots.length} written</Text></View>
    <View style={styles.pages}>
      {slots.map((slot, i) => {
        const e = find(slot), st = e ? STAMP[e.status] || STAMP.pending : null;
        const missing = !e && !slot.future;
        return <Animated.View key={slot.key} style={{ flex: 1, opacity: flips[i], transform: [{ perspective: 400 }, { rotateX: flips[i].interpolate({ inputRange: [0, 1], outputRange: ['70deg', '0deg'] }) }] }}>
          <MotionTouchableOpacity disabled={!!e || slot.future} onPress={onAdd} accessibilityRole="button"
            accessibilityLabel={`${slot.date.toDateString()}: ${e ? st.text : slot.future ? 'upcoming' : 'not written, tap to write'}`}
            style={[styles.page, st && { backgroundColor: st.bg, borderColor: 'transparent' }, missing && styles.pageMissing, slot.future && styles.pageFuture]}>
            <Text style={[styles.pageLabel, st && { color: st.color }]}>{slot.label}</Text>
            <View style={styles.pageMark}>{st ? <Mark kind={e.status in STAMP ? e.status : 'pending'} color={st.color} /> : missing ? <Mark kind="add" color="#5B7BB4" /> : null}</View>
          </MotionTouchableOpacity>
        </Animated.View>;
      })}
    </View>
    <Text style={styles.totals}>{summary.count} {summary.count === 1 ? 'entry' : 'entries'} · {Number(summary.hours || 0).toFixed(1).replace(/\.0$/, '')} h logged{summary.count && summary.approved === summary.count ? ' · all approved' : ` · ${summary.approved} approved`}</Text>
  </View>;
}

// ── Shown only when something was sent back ──
export function AttentionBanner({ entries, onRevise }) {
  const returned = entries.filter(e => e.status === 'rejected');
  if (!returned.length) return null;
  const first = returned[0];
  return <View style={styles.banner} accessibilityRole="alert">
    <Text style={styles.bannerTitle}>{returned.length} {returned.length === 1 ? 'journal needs' : 'journals need'} revision</Text>
    <Text style={styles.bannerNote} numberOfLines={2}>“{first.reviewReason || 'Your coordinator asked you to revise this entry.'}”</Text>
    <MotionTouchableOpacity onPress={() => onRevise(first)} accessibilityRole="button" style={styles.bannerBtn}><Text style={styles.bannerBtnText}>Revise</Text><ArrowRightIcon size={15} color="#B91C1C" /></MotionTouchableOpacity>
  </View>;
}

export function FilterChips({ value, onChange, counts }) {
  const items = [['all', 'All'], ['pending', 'In review'], ['approved', 'Approved'], ['rejected', 'Revise']];
  return <View style={styles.filters}>{items.map(([k, label]) => <MotionTouchableOpacity key={k} onPress={() => onChange(k)} accessibilityRole="button" accessibilityState={{ selected: value === k }}
    style={[styles.filter, value === k && styles.filterOn]}><Text style={[styles.filterText, value === k && styles.filterTextOn]}>{label} {counts[k] ?? 0}</Text></MotionTouchableOpacity>)}</View>;
}

// ── One journal entry as a notebook page with a calendar date block ──
export function JournalPage({ entry, isExpanded, onToggle, onRevise, eligible }) {
  const st = STAMP[entry.status] || STAMP.pending;
  const d = entryDate(entry);
  const text = entry.refined || entry.rawNotes || '';
  const toggle = () => { LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut); onToggle(); };
  return <MotionTouchableOpacity onPress={toggle} accessibilityRole="button" accessibilityState={{ expanded: isExpanded }} style={styles.entry}>
    <View style={styles.dateBlock}>
      <View style={styles.dateTop}><Text style={styles.dateMonth}>{d ? d.toLocaleDateString('en-PH', { month: 'short' }).toUpperCase() : '—'}</Text></View>
      <Text style={styles.dateDay}>{d ? d.getDate() : '—'}</Text>
      <Text style={styles.dateWeek}>{d ? d.toLocaleDateString('en-PH', { weekday: 'short' }).toUpperCase() : ''}</Text>
    </View>
    <View style={styles.entryBody}>
      <Text style={styles.entryText} numberOfLines={isExpanded ? undefined : 2}>{text || 'No text yet.'}</Text>
      {isExpanded && entry.aiRefined && entry.rawNotes && entry.rawNotes !== entry.refined && <View style={styles.original}><Text style={styles.originalLabel}>Your original draft</Text><Text style={styles.originalText}>{entry.rawNotes}</Text></View>}
      {entry.status === 'rejected' && <View style={styles.feedback}><Text style={styles.feedbackLabel}>Coordinator note</Text><Text style={styles.feedbackText}>{entry.reviewReason || 'Your coordinator asked you to revise this entry.'}</Text></View>}
      <View style={styles.entryFoot}>
        <Text style={styles.hours}>{entry.hours ?? 0} hrs</Text>
        {['rejected', 'draft'].includes(entry.status)
          ? <MotionTouchableOpacity disabled={!eligible} onPress={e => { e?.stopPropagation?.(); onRevise(entry); }} accessibilityRole="button" style={styles.revise}><Text style={styles.reviseText}>{entry.status === 'draft' ? 'Continue draft' : 'Edit and resubmit'}</Text></MotionTouchableOpacity>
          : <View style={styles.read}><Text style={styles.readText}>{isExpanded ? 'Close' : 'Read'}</Text><View style={{ transform: [{ rotate: isExpanded ? '180deg' : '0deg' }] }}><ChevronIcon size={14} color={COLORS.primary} /></View></View>}
      </View>
    </View>
    <View style={[styles.stamp, { borderColor: st.color, backgroundColor: st.bg }]}><Mark kind={entry.status in STAMP ? entry.status : 'pending'} color={st.color} size={14} /></View>
  </MotionTouchableOpacity>;
}

export function WeekHeader({ date }) {
  return <Text style={styles.weekHeader}>Week of {date.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}</Text>;
}

const styles = StyleSheet.create({
  card: { backgroundColor: COLORS.surface, borderRadius: 20, borderWidth: 1, borderColor: '#E3ECFA', padding: 16, gap: 12, marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  title: { color: INK, fontSize: 16, fontWeight: '700' },
  meta: { color: COLORS.textMuted, fontSize: 12.5, fontVariant: ['tabular-nums'] },
  pages: { flexDirection: 'row', gap: 8 },
  page: { height: 58, borderRadius: 12, borderWidth: 1.5, borderColor: '#DCE6F5', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', gap: 2 },
  pageMissing: { borderStyle: 'dashed', borderColor: '#B9CCEA' },
  pageFuture: { backgroundColor: '#F4F7FB', borderColor: '#F4F7FB' },
  pageLabel: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  pageMark: { height: 18, alignItems: 'center', justifyContent: 'center' },
  totals: { color: COLORS.textSecondary, fontSize: 13, fontVariant: ['tabular-nums'] },
  banner: { backgroundColor: '#FFF5F5', borderRadius: 18, borderWidth: 1, borderColor: '#FBD5D5', padding: 14, gap: 6, marginBottom: 12 },
  bannerTitle: { color: '#991B1B', fontSize: 15, fontWeight: '700' },
  bannerNote: { color: '#7F1D1D', fontSize: 13, lineHeight: 19, fontStyle: 'italic' },
  bannerBtn: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 4, marginTop: 2 },
  bannerBtnText: { color: '#B91C1C', fontSize: 13.5, fontWeight: '700' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 4 },
  filter: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E3ECFA' },
  filterOn: { backgroundColor: '#0B5FD3', borderColor: '#0B5FD3' },
  filterText: { color: COLORS.textSecondary, fontSize: 12.5, fontWeight: '600', fontVariant: ['tabular-nums'] },
  filterTextOn: { color: '#FFFFFF' },
  weekHeader: { color: COLORS.textMuted, fontSize: 12.5, fontWeight: '700', marginTop: 10, marginBottom: 6, marginLeft: 2 },
  entry: { flexDirection: 'row', gap: 12, backgroundColor: COLORS.surface, borderRadius: 18, borderWidth: 1, borderColor: '#E3ECFA', padding: 12, marginBottom: 10 },
  dateBlock: { width: 52, borderRadius: 12, borderWidth: 1, borderColor: '#DCE6F5', overflow: 'hidden', alignItems: 'center', alignSelf: 'flex-start', backgroundColor: '#FFFFFF' },
  dateTop: { alignSelf: 'stretch', backgroundColor: '#0B5FD3', paddingVertical: 2, alignItems: 'center' },
  dateMonth: { color: '#FFFFFF', fontSize: 10, fontWeight: '700', letterSpacing: 0.8 },
  dateDay: { color: INK, fontSize: 21, fontWeight: '700', lineHeight: 26, fontVariant: ['tabular-nums'] },
  dateWeek: { color: COLORS.textMuted, fontSize: 9.5, fontWeight: '700', letterSpacing: 0.6, paddingBottom: 4 },
  entryBody: { flex: 1, minWidth: 0, gap: 8, paddingRight: 22 },
  entryText: { color: COLORS.textPrimary, fontSize: 14, lineHeight: 20 },
  original: { backgroundColor: '#F4F7FB', borderRadius: 10, padding: 10, gap: 3 },
  originalLabel: { color: COLORS.textMuted, fontSize: 11.5, fontWeight: '700' },
  originalText: { color: COLORS.textSecondary, fontSize: 13, lineHeight: 19 },
  feedback: { backgroundColor: '#FFF5F5', borderRadius: 10, padding: 10, gap: 3 },
  feedbackLabel: { color: '#991B1B', fontSize: 11.5, fontWeight: '700' },
  feedbackText: { color: '#7F1D1D', fontSize: 13, lineHeight: 19 },
  entryFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hours: { color: COLORS.textMuted, fontSize: 12.5, fontVariant: ['tabular-nums'] },
  read: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  readText: { color: COLORS.primary, fontSize: 13, fontWeight: '600' },
  revise: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: '#E8F1FF' },
  reviseText: { color: COLORS.primary, fontSize: 12.5, fontWeight: '700' },
  stamp: { position: 'absolute', top: 10, right: 10, width: 26, height: 26, borderRadius: 13, borderWidth: 1.6, alignItems: 'center', justifyContent: 'center', transform: [{ rotate: '-10deg' }] },
  stampText: { fontSize: 13, fontWeight: '800' },
});
