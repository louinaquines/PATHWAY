// screens/AttendanceScreen.js
// Timesheet: summary (hours + week + days + rate), month calendar, filters,
// shifts grouped by week as compact rows, and a detail sheet per shift.
import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, StatusBar, Pressable, Platform } from 'react-native';
import { collection, getDocs, query, orderBy, doc, where, getCountFromServer, getDoc } from 'firebase/firestore';
import Reanimated, { FadeIn } from 'react-native-reanimated';
import { readRecordPage, mergeRecords } from '../services/recordPagination';
import LoadMore from '../components/LoadMore';
import { auth, db } from '../firebaseConfig';
import { studentHours } from '../services/studentHours';
import { requestBackend } from '../services/backendApi';
import { COLORS, RADIUS } from '../theme';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText as Text } from '../components/AppText';
import { useReducedMotion } from '../components/Motion';
import StudentScreenSkeleton from '../components/StudentScreenSkeleton';
import ScrollView from '../components/RefreshableScrollView';
import StudentSurface from '../components/StudentSurface';
import LogsCalendarArtwork from '../components/LogsCalendarArtwork';
import TickProgress from '../components/TickProgress';
import Modal from '../components/BackdropModal';
import { ChevronLeftIcon, ChevronRightIcon, CalendarIcon, CloseIcon } from '../components/Icons';

const INK = '#0A1631', MUTED = '#6B7A90', LINE = '#E3EAF4';
const STATUS = {
  done:    { label: 'Verified',      dot: '#10B981', text: '#0C8A5F' },
  review:  { label: 'In review',     dot: '#F59E0B', text: '#B45309' },
  missing: { label: 'No time-out',   dot: '#DC2626', text: '#B91C1C' },
  returned:{ label: 'Returned',      dot: '#DC2626', text: '#B91C1C' },
  live:    { label: 'On shift',      dot: '#10B981', text: '#0C8A5F' },
};
const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'attention', label: 'Needs attention' },
  { key: 'review', label: 'In review' },
  { key: 'done', label: 'Verified' },
];

const TZ = 'Asia/Manila';
const fmtTime = iso => (iso ? new Date(iso).toLocaleTimeString('en-PH', { timeZone: TZ, hour: 'numeric', minute: '2-digit' }) : '--:--');
const dayOf = key => new Date(`${key}T00:00:00+08:00`);
function manilaDateKey(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
const keyOf = d => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
// Official recorded hours, minutes rounded down (same rule as the Logs tab).
const fmtHours = h => {
  const n = Number(h); if (!n || Number.isNaN(n)) return '0m';
  const hrs = Math.floor(n), mins = Math.floor((n - hrs) * 60 + 1e-6);
  return hrs === 0 ? `${mins}m` : mins === 0 ? `${hrs}h` : `${hrs}h ${mins}m`;
};
const exact = (a, b) => {
  const s = Math.max(0, Math.floor((Date.parse(b) - Date.parse(a)) / 1000));
  if (Number.isNaN(s)) return '--';
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return h ? `${h}h ${m}m ${sec}s` : `${m}m ${sec}s`;
};
// Monday-based week start, as a date key.
function weekStart(key) {
  const d = new Date(`${key}T00:00:00Z`); const dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow); return keyOf(d);
}
function statusOf(log, todayKey) {
  if (log.date === todayKey && log.timeIn && !log.timeOut) return 'live';
  if (log.timeIn && !log.timeOut) return 'missing';
  if (['verified', 'approved'].includes(log.status)) return 'done';
  if (['rejected', 'returned', 'needs_revision'].includes(log.status)) return 'returned';
  return 'review';
}

function LiveTimer({ from }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  return exact(from, new Date(now).toISOString());
}

export default function AttendanceScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [logs, setLogs] = useState([]);
  const [today, setToday] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userData, setUserData] = useState(null);
  const [historyPage, setHistoryPage] = useState({ cursor: null, hasMore: false });
  const [historyCount, setHistoryCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [rate, setRate] = useState(null);
  const [filter, setFilter] = useState('all');
  const [month, setMonth] = useState(() => manilaDateKey().slice(0, 7));   // 'YYYY-MM'
  const [monthLogs, setMonthLogs] = useState({});
  const [detail, setDetail] = useState(null);

  const uid = auth.currentUser.uid;
  const todayKey = manilaDateKey();

  useEffect(() => { fetchData(); }, []);
  useEffect(() => { fetchMonth(month); }, [month]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const userSnap = await getDoc(doc(db, 'users', uid));
      setUserData(userSnap.data());
      const historyQuery = query(collection(db, 'users', uid, 'attendance'), where('date', '<', todayKey), orderBy('date', 'desc'));
      const [page, count, current] = await Promise.all([
        readRecordPage(historyQuery, 10), getCountFromServer(historyQuery),
        getDocs(query(collection(db, 'users', uid, 'attendance'), where('date', '==', todayKey))),
      ]);
      setLogs(page.records);
      setHistoryPage(page);
      setHistoryCount(count.data().count);
      setHistoryError('');
      const t = current.docs[0]?.data();
      setToday(t ? { ...t, id: current.docs[0].id } : null);
      requestBackend('/student/attendance-risk', { method: 'GET', timeoutMs: 60000 })
        .then(r => setRate(Number.isFinite(r?.attendanceRate) ? r.attendanceRate : null)).catch(() => {});
    } catch (e) {
      console.error('Attendance fetch error:', e);
      setHistoryError('Attendance could not be loaded. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  const fetchMonth = async m => {
    try {
      const [y, mo] = m.split('-').map(Number);
      const end = keyOf(new Date(Date.UTC(y, mo, 0)));
      const snap = await getDocs(query(collection(db, 'users', uid, 'attendance'), where('date', '>=', `${m}-01`), where('date', '<=', end)));
      const map = {}; snap.docs.forEach(d => { const v = { ...d.data(), id: d.id }; map[v.date] = v; });
      setMonthLogs(map);
    } catch { setMonthLogs({}); }
  };

  const loadMoreHistory = async () => {
    if (loadingMore || !historyPage.hasMore) return;
    setLoadingMore(true); setHistoryError('');
    try {
      const page = await readRecordPage(query(collection(db, 'users', uid, 'attendance'), where('date', '<', todayKey), orderBy('date', 'desc')), 10, historyPage.cursor);
      setLogs(prev => mergeRecords(prev, page.records)); setHistoryPage(page);
    } catch { setHistoryError('Could not load older shifts. Please try again.'); }
    finally { setLoadingMore(false); }
  };

  const { rendered, required } = studentHours(userData);
  const progress = Math.min(rendered / required, 1);
  const all = useMemo(() => (today?.timeIn ? [today, ...logs.filter(l => l.date !== todayKey)] : logs.filter(l => l.date !== todayKey)), [today, logs]);
  const thisWeek = weekStart(todayKey);
  const weekHours = all.filter(l => weekStart(l.date) === thisWeek).reduce((a, l) => a + Number(l.hoursToday || 0), 0);
  const daysPresent = historyCount + (today?.timeIn ? 1 : 0);

  const counts = useMemo(() => {
    const c = { all: all.length, attention: 0, review: 0, done: 0 };
    all.forEach(l => { const s = statusOf(l, todayKey); if (s === 'missing' || s === 'returned') c.attention++; else if (s === 'review') c.review++; else if (s === 'done') c.done++; });
    return c;
  }, [all]);
  const shown = all.filter(l => {
    const s = statusOf(l, todayKey);
    return filter === 'all' || (filter === 'attention' ? s === 'missing' || s === 'returned' : s === filter);
  });
  const weeks = [];
  shown.forEach(l => { const k = weekStart(l.date); const w = weeks[weeks.length - 1]; if (w && w.key === k) w.items.push(l); else weeks.push({ key: k, items: [l] }); });

  if (loading) return <StudentScreenSkeleton variant="attendance" />;

  // Calendar grid for the selected month (Mon-first).
  const [cy, cm] = month.split('-').map(Number);
  const first = new Date(Date.UTC(cy, cm - 1, 1)), days = new Date(Date.UTC(cy, cm, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const cells = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  const monthTitle = first.toLocaleDateString('en-PH', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const shiftMonth = d => { const n = new Date(Date.UTC(cy, cm - 1 + d, 1)); setMonth(keyOf(n).slice(0, 7)); };
  const atThisMonth = month >= todayKey.slice(0, 7);

  const enter = reducedMotion ? undefined : FadeIn.duration(260);

  return (
    <View style={styles.container}>
      <StudentSurface tone="page" />
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <SafeAreaView edges={['top', 'left', 'right']} style={{ backgroundColor: '#FFF' }}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn} activeOpacity={0.7} accessibilityLabel="Go back"><ChevronLeftIcon size={22} color={COLORS.primary} /></TouchableOpacity>
          <View style={styles.headerCenter} pointerEvents="none"><CalendarIcon size={19} color={COLORS.primary} /><Text style={styles.headerTitle}>Attendance</Text></View>
          <View style={{ width: 40 }} />
        </View>
      </SafeAreaView>

      <ScrollView onRefresh={async () => { await Promise.all([fetchData(), fetchMonth(month)]); }} skeletonVariant="attendance" contentContainerStyle={[styles.scroll, { paddingBottom: 24 + insets.bottom }]} showsVerticalScrollIndicator={false}>
        {/* Intro, fully inside a rounded card */}
        <View style={styles.intro}>
          <StudentSurface tone="welcome" waves />
          <View style={styles.introCopy}>
            <Text variant="heading" style={styles.pageTitle}>Attendance</Text>
            <Text style={styles.pageDescription}>Record your shifts and track your OJT hours.</Text>
          </View>
          <View pointerEvents="none" accessible={false} style={styles.artwork}><LogsCalendarArtwork /></View>
        </View>

        {/* Summary */}
        <View style={styles.card}>
          <Text style={styles.blueLabel}>Total hours</Text>
          <Text style={styles.hours}>{rendered.toFixed(1)}<Text style={styles.hoursTotal}>  /  {required} hrs</Text></Text>
          <View style={{ marginTop: 10 }}><TickProgress height={18} progress={progress} percent={Math.round(progress * 100)} accessibilityLabel="OJT hours completed" /></View>
          <View style={styles.statsRow}>
            {[['This week', `${weekHours.toFixed(1)} h`], ['Days present', String(daysPresent)], ['Attendance', rate == null ? '—' : `${rate}%`]].map(([k, v], i) => (
              <View key={k} style={[styles.stat, i > 0 && styles.statDivider]}><Text style={styles.statValue}>{v}</Text><Text style={styles.statLabel}>{k}</Text></View>
            ))}
          </View>
        </View>

        {/* Month calendar */}
        <View style={styles.card}>
          <View style={styles.monthHead}>
            <Text style={styles.monthTitle}>{monthTitle}</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Pressable onPress={() => shiftMonth(-1)} style={styles.monthBtn} accessibilityRole="button" accessibilityLabel="Previous month"><ChevronLeftIcon size={18} color={INK} /></Pressable>
              <Pressable disabled={atThisMonth} onPress={() => shiftMonth(1)} style={[styles.monthBtn, atThisMonth && { opacity: 0.35 }]} accessibilityRole="button" accessibilityLabel="Next month"><ChevronRightIcon size={18} color={INK} /></Pressable>
            </View>
          </View>
          <View style={styles.weekdays}>{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <Text key={i} style={styles.weekday}>{d}</Text>)}</View>
          <View style={styles.grid}>
            {cells.map((k, i) => {
              if (!k) return <View key={`e${i}`} style={styles.cell} />;
              const log = monthLogs[k] || (k === todayKey ? today : null);
              const s = log ? statusOf(log, todayKey) : null;
              const isToday = k === todayKey;
              return (
                <Pressable key={k} disabled={!log} onPress={() => setDetail(log)} style={styles.cell} accessibilityRole="button" accessibilityLabel={`${k}${s ? `, ${STATUS[s].label}` : ', no record'}`}>
                  <View style={[styles.dayBubble,
                    s === 'done' && { backgroundColor: '#D1FAE5' },
                    (s === 'review' || s === 'live') && { backgroundColor: '#FEF3C7' },
                    (s === 'missing' || s === 'returned') && { borderWidth: 1.5, borderColor: '#DC2626' },
                    isToday && { borderWidth: 1.5, borderColor: COLORS.primary }]}>
                    <Text style={[styles.dayNum, !log && { color: '#A3AFC0' }, isToday && { color: COLORS.primary, fontWeight: '800' }]}>{Number(k.slice(8))}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.legend}>
            {[['#10B981', 'Verified'], ['#F59E0B', 'In review'], ['#DC2626', 'No time-out']].map(([c, l]) => <View key={l} style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: c }]} /><Text style={styles.legendText}>{l}</Text></View>)}
          </View>
        </View>

        {/* Filters */}
        <View style={styles.filters}>
          {FILTERS.map(f => (
            <Pressable key={f.key} onPress={() => setFilter(f.key)} accessibilityRole="button" accessibilityState={{ selected: filter === f.key }}
              style={[styles.chip, filter === f.key && styles.chipOn]}>
              <Text style={[styles.chipText, filter === f.key && styles.chipTextOn]}>{f.label} {counts[f.key]}</Text>
            </Pressable>
          ))}
        </View>

        {/* Shifts grouped by week */}
        {weeks.length === 0 && !historyError && (
          <View style={styles.empty}><CalendarIcon size={26} color={COLORS.textMuted} /><Text style={styles.emptyText}>{filter === 'all' ? 'No shifts recorded yet.' : 'Nothing here.'}</Text></View>
        )}
        {weeks.map(w => {
          const start = dayOf(w.key), end = new Date(start.getTime() + 6 * 86400000);
          const fmt = d => d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', timeZone: TZ });
          const total = w.items.reduce((a, l) => a + Number(l.hoursToday || 0), 0);
          return (
            <Reanimated.View key={`${filter}-${w.key}`} entering={enter} style={{ marginBottom: 14 }}>
              <Text style={styles.weekHead}>{fmt(start)} – {fmt(end)} <Text style={styles.weekMeta}>· {w.items.length} {w.items.length === 1 ? 'shift' : 'shifts'} · {total.toFixed(1)} h</Text></Text>
              <View style={styles.list}>
                {w.items.map((log, idx) => {
                  const s = statusOf(log, todayKey), st = STATUS[s], d = dayOf(log.date);
                  return (
                    <Pressable key={log.id || log.date} onPress={() => setDetail(log)} accessibilityRole="button"
                      style={({ pressed }) => [styles.row, idx > 0 && styles.rowDivider, pressed && { backgroundColor: '#F5F8FC' }]}>
                      <View style={styles.dateBlock}>
                        <Text style={styles.dateNum}>{d.toLocaleDateString('en-PH', { day: 'numeric', timeZone: TZ })}</Text>
                        <Text style={styles.dateDow}>{d.toLocaleDateString('en-PH', { weekday: 'short', timeZone: TZ }).toUpperCase()}</Text>
                      </View>
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={styles.times} numberOfLines={1}>{fmtTime(log.timeIn)} → {s === 'missing' ? '—' : s === 'live' ? 'now' : fmtTime(log.timeOut)}</Text>
                        <View style={styles.statusLine}>
                          <View style={[styles.statusDot, { backgroundColor: st.dot }]} />
                          <Text style={[styles.statusText, { color: st.text }]} numberOfLines={1}>{s === 'missing' ? 'No time-out · ask your coordinator' : st.label}</Text>
                        </View>
                      </View>
                      <Text style={[styles.worked, s === 'missing' && { color: '#B91C1C' }]}>
                        {s === 'live' ? <LiveTimer from={log.timeIn} /> : s === 'missing' ? '—' : fmtHours(log.hoursToday)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </Reanimated.View>
          );
        })}
        <LoadMore onPress={historyPage.cursor ? loadMoreHistory : fetchData} loading={loadingMore} hasMore={historyPage.hasMore} error={historyError} />
      </ScrollView>

      {/* Shift details */}
      <Modal visible={!!detail} transparent animationType="slide" onRequestClose={() => setDetail(null)}>
        <View style={styles.sheetOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setDetail(null)} accessibilityLabel="Close details" />
          {detail && (() => {
            const s = statusOf(detail, todayKey), st = STATUS[s];
            const note = detail.coordinatorNote || detail.note || detail.reason || detail.remarks;
            const loc = detail.timeInLocation;
            const place = loc?.address || (Number.isFinite(loc?.latitude) ? `${loc.latitude.toFixed(5)}, ${loc.longitude.toFixed(5)}` : '');
            return (
              <View style={[styles.sheet, { paddingBottom: Math.max(18, insets.bottom + 10) }]}>
                <View style={styles.sheetHandle} />
                <View style={styles.sheetHead}>
                  <Text variant="heading" style={styles.sheetTitle}>{dayOf(detail.date).toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric', timeZone: TZ })}</Text>
                  <Pressable onPress={() => setDetail(null)} style={styles.sheetClose} accessibilityLabel="Close"><CloseIcon size={18} color={MUTED} /></Pressable>
                </View>
                <View style={styles.statusLine}><View style={[styles.statusDot, { backgroundColor: st.dot }]} /><Text style={[styles.statusText, { color: st.text }]}>{st.label}</Text></View>
                <View style={styles.sheetGrid}>
                  {[['Time in', fmtTime(detail.timeIn)], ['Time out', s === 'missing' ? 'Not recorded' : s === 'live' ? 'On shift' : fmtTime(detail.timeOut)],
                    ['Worked', detail.timeOut ? exact(detail.timeIn, detail.timeOut) : s === 'live' ? <LiveTimer from={detail.timeIn} /> : '—'],
                    ['Recorded hours', s === 'missing' || s === 'live' ? '—' : fmtHours(detail.hoursToday)]].map(([k, v]) => (
                    <View key={k} style={styles.sheetCell}><Text style={styles.sheetKey}>{k}</Text><Text style={styles.sheetVal}>{v}</Text></View>
                  ))}
                </View>
                {s === 'missing' && <View style={styles.sheetNote}><Text style={styles.sheetNoteText}>You didn't time out this day. Ask your coordinator to correct the time-out so these hours count.</Text></View>}
                {note ? <View style={styles.sheetNote}><Text style={styles.sheetKey}>Coordinator note</Text><Text style={styles.sheetNoteText}>{note}</Text></View> : null}
                {place ? <Text style={styles.sheetPlace} numberOfLines={2}>Time-in location · {place}</Text> : null}
              </View>
            );
          })()}
        </View>
      </Modal>
    </View>
  );
}

const card = { backgroundColor: COLORS.surface, borderRadius: 20, padding: 16, marginBottom: 12, borderWidth: 1, borderColor: '#E6EEF9' };
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { backgroundColor: COLORS.surface, width: '100%', maxWidth: 656, alignSelf: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: COLORS.borderLight, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  backBtn: { width: 40, height: 40, borderRadius: RADIUS.full, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '800', letterSpacing: 0.2 },
  headerCenter: { position: 'absolute', left: 64, right: 64, top: 12, height: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  scroll: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 16 },
  intro: { minHeight: 112, borderRadius: 22, overflow: 'hidden', marginBottom: 12, padding: 18, paddingRight: 130, justifyContent: 'center' },
  introCopy: { gap: 4 },
  artwork: { position: 'absolute', right: 4, bottom: -6, width: 120, height: 116 },
  pageTitle: { fontSize: 24, lineHeight: 30, fontWeight: '700', color: INK },
  pageDescription: { fontSize: 13, lineHeight: 18, color: COLORS.textSecondary },
  card,
  blueLabel: { color: COLORS.primary, fontSize: 13, fontWeight: '700' },
  hours: { fontSize: 32, fontWeight: '800', color: INK, marginTop: 4 },
  hoursTotal: { fontSize: 16, fontWeight: '600', color: MUTED },
  statsRow: { flexDirection: 'row', marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: LINE },
  stat: { flex: 1, alignItems: 'center' },
  statDivider: { borderLeftWidth: 1, borderLeftColor: LINE },
  statValue: { fontSize: 17, fontWeight: '800', color: INK },
  statLabel: { fontSize: 11.5, color: MUTED, marginTop: 2 },
  monthHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  monthTitle: { fontSize: 16, fontWeight: '800', color: INK },
  monthBtn: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: LINE, alignItems: 'center', justifyContent: 'center' },
  weekdays: { flexDirection: 'row' },
  weekday: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', color: MUTED, marginBottom: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 3 },
  dayBubble: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontSize: 13, fontWeight: '600', color: INK },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 14, marginTop: 10 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendDot: { width: 7, height: 7, borderRadius: 4 },
  legendText: { fontSize: 11.5, color: MUTED },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14, marginTop: 2 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: LINE },
  chipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 12.5, fontWeight: '700', color: INK },
  chipTextOn: { color: '#FFFFFF' },
  weekHead: { fontSize: 13, fontWeight: '800', color: INK, marginBottom: 8, marginLeft: 4 },
  weekMeta: { fontWeight: '600', color: MUTED },
  list: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E6EEF9', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  rowDivider: { borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  dateBlock: { width: 44, height: 44, borderRadius: 12, backgroundColor: '#EEF4FD', alignItems: 'center', justifyContent: 'center' },
  dateNum: { fontSize: 16, fontWeight: '800', color: INK, lineHeight: 19 },
  dateDow: { fontSize: 9.5, fontWeight: '800', color: COLORS.primary, letterSpacing: 0.6 },
  times: { fontSize: 14.5, fontWeight: '700', color: INK },
  statusLine: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 12.5, fontWeight: '600' },
  worked: { fontSize: 15, fontWeight: '800', color: COLORS.primary },
  empty: { alignItems: 'center', gap: 8, paddingVertical: 28 },
  emptyText: { fontSize: 13.5, color: MUTED },
  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(10,22,49,0.4)' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingHorizontal: 20, paddingTop: 10, ...Platform.select({ web: { maxWidth: 560, alignSelf: 'center', width: '100%' }, default: {} }) },
  sheetHandle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: LINE, marginBottom: 12 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  sheetTitle: { flex: 1, fontSize: 19, fontWeight: '700', color: INK },
  sheetClose: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#F3F6FA', alignItems: 'center', justifyContent: 'center' },
  sheetGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 14, borderRadius: 16, borderWidth: 1, borderColor: LINE, overflow: 'hidden' },
  sheetCell: { width: '50%', padding: 12, borderColor: LINE, borderBottomWidth: 1 },
  sheetKey: { fontSize: 11.5, fontWeight: '700', color: MUTED },
  sheetVal: { fontSize: 15.5, fontWeight: '800', color: INK, marginTop: 3 },
  sheetNote: { marginTop: 12, padding: 12, borderRadius: 14, backgroundColor: '#F6F8FB', gap: 4 },
  sheetNoteText: { fontSize: 13.5, lineHeight: 19, color: INK },
  sheetPlace: { marginTop: 12, fontSize: 12.5, color: MUTED },
});
