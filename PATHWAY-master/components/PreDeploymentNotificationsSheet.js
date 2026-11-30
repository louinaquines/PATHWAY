import React, { useEffect, useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
  ActivityIndicator,
} from 'react-native';
import Modal from './BackdropModal';
import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';
import { COLORS, RADIUS } from '../theme';
import { AppText as Text } from './AppText';
import {
  AlertCircleIcon,
  BellIcon,
  BuildingIcon,
  CheckCircleIcon,
  ClockIcon,
  CloseIcon,
  FileIcon,
} from './Icons';

export default function PreDeploymentNotificationsSheet({ visible, onClose }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  // `opened` is the announcement in the pop-up; `annOpen` only shows/hides it, so the content
  // stays in place while the pop-up fades out (no null reads, no blank card).
  const [opened, setOpened] = useState(null);
  const [annOpen, setAnnOpen] = useState(false);
  const openAnnouncement = item => { setOpened(item); setAnnOpen(true); };
  const closeAnnouncement = () => setAnnOpen(false);
  useEffect(() => { if (!visible) setAnnOpen(false); }, [visible]);
  // If the coordinator deletes the announcement while it's open, close it.
  useEffect(() => { if (annOpen && opened && !items.some(item => item.id === opened.id)) setAnnOpen(false); }, [items, opened, annOpen]);
  const uid = auth.currentUser?.uid;
  useEffect(() => {
    if (!visible || !uid) return;
    setLoading(true);
    setError('');
    return onSnapshot(query(collection(db, 'notifications'), where('recipientId', '==', uid)), snapshot => {
      const timestamp = value => typeof value?.toMillis === 'function' ? value.toMillis() : new Date(value || 0).getTime();
      setItems(snapshot.docs.map(item => ({ id: item.id, ...item.data() }))
        .sort((a, b) => timestamp(b.createdAt) - timestamp(a.createdAt)));
      setLoading(false);
    }, () => {
      setError('Could not load updates. Close this panel and try again.');
      setLoading(false);
    });
  }, [visible, uid]);
  const markAllRead = () => items.filter(i => !i.read).forEach(i => updateDoc(doc(db, 'notifications', i.id), { read: true }).catch(() => {}));
  const markRead = async item => {
    if (item.read) return;
    try { await updateDoc(doc(db, 'notifications', item.id), { read: true }); }
    catch (_) { setError('Could not mark this update as read. Please try again.'); }
  };
  return (
    <>
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close notifications"
        />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={styles.titleGroup}>
              <View style={styles.bellIcon}>
                <BellIcon size={19} color={COLORS.primary} hasUnread={items.some(item => !item.read)} />
              </View>
              <View style={styles.titleCopy}>
                <Text style={styles.title}>Notifications</Text>
                <Text style={styles.subtitle}>Your pre-deployment updates</Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close notifications"
              activeOpacity={0.75}
            >
              <CloseIcon size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.updatesHeading}>
            <Text style={styles.updatesTitle}>Recent updates</Text>
            {items.some(i => !i.read)
              ? <TouchableOpacity onPress={markAllRead} accessibilityRole="button" style={styles.markAll}><Text style={styles.markAllText}>Mark all read</Text></TouchableOpacity>
              : <Text style={styles.updatesCount}>{items.length} {items.length === 1 ? 'update' : 'updates'}</Text>}
          </View>

          <ScrollView
            style={styles.notificationScroll}
            contentContainerStyle={styles.notificationList}
            showsVerticalScrollIndicator={false}
          >
            {loading ? <ActivityIndicator color={COLORS.primary} accessibilityLabel="Loading notifications" /> : null}
            {error ? <Text style={styles.notificationMessage} accessibilityRole="alert">{error}</Text> : null}
            {!loading && !error && items.length === 0 ? (
              <View style={styles.notification}>
                <BellIcon size={20} color={COLORS.primary} />
                <View style={styles.notificationContent}>
                  <Text style={styles.notificationTitle}>All caught up</Text>
                  <Text style={styles.notificationMessage}>Your coordinator’s document, placement, and approval updates will appear here.</Text>
                </View>
              </View>
            ) : null}
            {!loading && items.length > 0 && (() => {
              // Group by day; merge runs of the same update ("3 requirements approved").
              const dateOf = it => (typeof it.createdAt?.toDate === 'function' ? it.createdAt.toDate() : new Date(it.createdAt || ''));
              const dayKey = d => (Number.isNaN(d.getTime()) ? 'Earlier' : d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', timeZone: 'Asia/Manila' }));
              const todayKey = dayKey(new Date());
              const rows = [];
              items.forEach(it => {
                const last = rows[rows.length - 1], d = dateOf(it), title = it.title || 'Coordinator update';
                if (it.type !== 'announcement' && last && last.group[0].type !== 'announcement' && last.title === title && dayKey(last.date) === dayKey(d)) { last.group.push(it); return; }
                rows.push({ title, message: it.message || it.body || '', date: d, group: [it] });
              });
              const sections = [];
              rows.forEach(row => {
                const k = dayKey(row.date), label = k === todayKey ? 'Today' : k;
                const sec = sections[sections.length - 1];
                if (sec && sec.label === label) sec.rows.push(row); else sections.push({ label, rows: [row] });
              });
              const iconFor = (t, type) => {
                if (type === 'announcement') return [BellIcon, COLORS.primary, '#EAF2FF'];
                const x = t.toLowerCase();
                if (/return|revision|reject|declin|change/.test(x)) return [AlertCircleIcon, '#DC2626', '#FDECEC'];
                if (/approv|clear/.test(x)) return [CheckCircleIcon, '#0C8A5F', '#E6F7EF'];
                if (/company|placement/.test(x)) return [BuildingIcon, COLORS.primary, '#EAF2FF'];
                if (/review|pending/.test(x)) return [ClockIcon, '#B45309', '#FFF4DB'];
                return [FileIcon, COLORS.primary, '#EAF2FF'];
              };
              return sections.map(sec => (
                <View key={sec.label} style={{ marginBottom: 14 }}>
                  <Text style={styles.dayLabel}>{sec.label}</Text>
                  <View style={styles.listCard}>
                    {sec.rows.map((row, idx) => {
                      const unread = row.group.some(g => !g.read);
                      const [Icon, color, bg] = iconFor(row.title, row.group[0].type);
                      const count = row.group.length;
                      const merged = count > 1 && /^requirement approved$/i.test(row.title);
                      const title = merged ? `${count} requirements approved` : count > 1 ? `${row.title} · ${count}` : row.title;
                      const message = merged ? 'Your submitted requirements were approved.' : row.message;
                      const time = Number.isNaN(row.date.getTime()) ? '' : row.date.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' });
                      return (
                        <TouchableOpacity key={row.group[0].id} onPress={() => { if (row.group[0].type === 'announcement') openAnnouncement(row.group[0]); row.group.forEach(markRead); }} activeOpacity={0.8}
                          accessibilityRole="button" accessibilityLabel={`${title}${unread ? ', unread' : ''}`}
                          style={[styles.row, idx > 0 && styles.rowDivider]}>
                          <View style={[styles.rowIcon, { backgroundColor: bg }]}><Icon size={18} color={color} /></View>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <View style={styles.rowTop}>
                              <Text style={[styles.rowTitle, !unread && { fontWeight: '600' }]} numberOfLines={1}>{title}</Text>
                              <Text style={styles.rowTime}>{time}</Text>
                            </View>
                            {message ? <Text style={styles.rowMsg} numberOfLines={2}>{message}</Text> : null}
                          </View>
                          {unread && <View style={styles.unreadDot} />}
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ));
            })()}
          </ScrollView>
        </View>
      </View>
    </Modal>
      <Modal visible={annOpen && !!opened} transparent animationType="fade" onRequestClose={closeAnnouncement}>
          <View style={styles.annOverlay}>
            <TouchableOpacity style={StyleSheet.absoluteFillObject} activeOpacity={1} onPress={closeAnnouncement} accessibilityRole="button" accessibilityLabel="Close announcement" />
            <View style={styles.annPanel} accessibilityViewIsModal>
              <View style={styles.annHeader}>
                <View style={[styles.rowIcon, { backgroundColor: '#EAF2FF' }]}><BellIcon size={18} color={COLORS.primary} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.annKicker}>Announcement</Text>
                  <Text style={styles.annDate}>{(() => { const d = typeof opened?.createdAt?.toDate === 'function' ? opened?.createdAt.toDate() : new Date(opened?.createdAt || ''); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Manila' }); })()}</Text>
                </View>
                <TouchableOpacity onPress={closeAnnouncement} style={styles.annClose} accessibilityRole="button" accessibilityLabel="Close announcement"><CloseIcon size={20} color={COLORS.textSecondary} /></TouchableOpacity>
              </View>
              <ScrollView contentContainerStyle={styles.annBody}>
                <Text style={styles.annTitle}>{opened?.title || 'Announcement'}</Text>
                <Text selectable style={styles.annMessage}>{opened?.message || opened?.body || 'No additional details.'}</Text>
              </ScrollView>
              <TouchableOpacity onPress={closeAnnouncement} style={styles.annDone} accessibilityRole="button"><Text style={styles.annDoneText}>Got it</Text></TouchableOpacity>
            </View>
          </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  annOverlay: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  annPanel: { width: '100%', maxWidth: 520, maxHeight: '80%', backgroundColor: '#FFFFFF', borderRadius: 22, padding: 18 },
  annHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: '#EEF2F7' },
  annKicker: { fontSize: 12, fontWeight: '800', letterSpacing: 0.6, color: COLORS.primary, textTransform: 'uppercase' },
  annDate: { fontSize: 12.5, color: '#8A97AA', marginTop: 2 },
  annClose: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5FB' },
  annBody: { paddingVertical: 16, gap: 10 },
  annTitle: { fontSize: 20, lineHeight: 27, fontWeight: '800', color: '#0A1631' },
  annMessage: { fontSize: 15, lineHeight: 23, color: '#526174' },
  annDone: { minHeight: 48, borderRadius: 14, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center' },
  annDoneText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  markAll: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: '#EAF2FF' },
  markAllText: { fontSize: 12.5, fontWeight: '700', color: COLORS.primary },
  dayLabel: { fontSize: 12, fontWeight: '800', letterSpacing: 0.6, color: '#6B7A90', marginBottom: 8, marginLeft: 4, textTransform: 'uppercase' },
  listCard: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E6EEF9', overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 12 },
  rowDivider: { borderTopWidth: 1, borderTopColor: '#EEF2F7' },
  rowIcon: { width: 38, height: 38, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowTitle: { flex: 1, fontSize: 14.5, fontWeight: '800', color: '#0A1631' },
  rowTime: { fontSize: 11.5, color: '#8A97AA' },
  rowMsg: { fontSize: 13, lineHeight: 18, color: '#526174', marginTop: 2 },
  unreadDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: COLORS.primary },
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.46)',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '78%',
    alignSelf: 'center',
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 30 : 22,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -5 },
    shadowOpacity: 0.1,
    shadowRadius: 18,
    elevation: 18,
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#D7DEE8',
    alignSelf: 'center',
    marginBottom: 17,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  bellIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primarySubtle,
  },
  titleCopy: { flex: 1 },
  closeButton: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: '#F4F7FB',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 19, fontWeight: '800', color: COLORS.textPrimary },
  subtitle: { fontSize: 11, color: COLORS.textMuted, marginTop: 3 },
  updatesHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  updatesTitle: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary },
  updatesCount: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '700',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
  },
  notificationScroll: { flexShrink: 1 },
  notificationList: { gap: 9 },
  notification: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 11,
    padding: 13,
    borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  notificationLatest: { backgroundColor: '#FAFCFF', borderColor: '#DCEBFF' },
  notificationIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationIconBlue: { backgroundColor: '#EAF2FF' },
  notificationIconGold: { backgroundColor: COLORS.warningSubtle },
  notificationContent: { flex: 1, minWidth: 0 },
  notificationTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  notificationTitle: { flex: 1, fontSize: 12, fontWeight: '700', color: COLORS.textPrimary },
  notificationMessage: { fontSize: 11, color: COLORS.textSecondary, marginTop: 5, lineHeight: 16 },
  notificationTime: {
    fontSize: 8,
    color: COLORS.textMuted,
    fontWeight: '800',
    letterSpacing: 0.45,
    backgroundColor: '#F1F5F9',
    overflow: 'hidden',
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
  },
  notificationTimeLatest: { color: COLORS.primaryDark, backgroundColor: '#EAF2FF' },
});
