// screens/PlacementDetailsScreen.js
// Read-only view of an approved student's company placement (opened from Profile).
import React, { useCallback, useEffect, useState } from 'react';
import { Linking, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from '../firebaseConfig';
import { AppText as Text } from '../components/AppText';
import { MotionTouchableOpacity } from '../components/Motion';
import ScrollView from '../components/RefreshableScrollView';
import StudentSurface from '../components/StudentSurface';
import { BuildingIcon, CalendarIcon, ChevronLeftIcon, MailIcon, UserIcon, CheckCircleIcon } from '../components/Icons';
import { COLORS, RADIUS } from '../theme';

const clean = value => (typeof value === 'string' ? value.trim() : value) || '';
const formatDate = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return '';
  const date = new Date(`${value}T00:00:00`);
  return date.toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' });
};

export default function PlacementDetailsScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) { navigation.reset({ index: 0, routes: [{ name: 'Login' }] }); return; }
    setError('');
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      const student = snap.exists() ? snap.data() : {};
      let company = {};
      if (student.companyId) {
        const companySnap = await getDoc(doc(db, 'companies', String(student.companyId))).catch(() => null);
        if (companySnap?.exists()) company = companySnap.data();
      }
      setData({
        status: student.placementStatus,
        name: clean(student.company || student.companyName || company.name),
        address: clean(student.companyAddress || company.address),
        industry: clean(student.companyIndustry || company.industry),
        email: clean(student.companyEmail || company.email),
        phone: clean(student.companyPhone || company.phone),
        supervisor: clean(student.supervisorName),
        supervisorPosition: clean(student.supervisorPosition),
        supervisorEmail: clean(student.supervisorEmail),
        supervisorPhone: clean(student.supervisorPhone),
        role: clean(student.internshipRole),
        start: formatDate(student.startDate),
        end: formatDate(student.endDate),
        arrangement: clean(student.workArrangement),
      });
    } catch (e) {
      setError('Could not load your placement. Pull down to try again.');
    }
  }, [navigation]);
  useEffect(() => { load(); }, [load]);

  const Row = ({ label, value, link }) => !value ? null : (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      {link
        ? <MotionTouchableOpacity accessibilityRole="link" onPress={() => Linking.openURL(link).catch(() => {})}><Text style={[styles.rowValue, styles.link]}>{value}</Text></MotionTouchableOpacity>
        : <Text style={styles.rowValue} selectable>{value}</Text>}
    </View>
  );
  const Section = ({ Icon, title, children }) => (
    <View style={styles.card}>
      <View style={styles.cardHead}><View style={styles.cardIcon}><Icon size={17} color={COLORS.primary} /></View><Text style={styles.cardTitle}>{title}</Text></View>
      {children}
    </View>
  );

  return (
    <View style={styles.screen}>
      <StudentSurface tone="page" />
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.surface} />
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <MotionTouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" onPress={() => navigation.goBack()} style={styles.headerButton}><ChevronLeftIcon size={22} color={COLORS.primaryDark} /></MotionTouchableOpacity>
        <View style={styles.headerCaption}><BuildingIcon size={18} color={COLORS.primary} /><Text style={styles.title} numberOfLines={1}>Company Placement</Text></View>
        <View style={styles.headerSpacer} />
      </View>
      <ScrollView onRefresh={load} contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 32 }]} showsVerticalScrollIndicator={false}>
        {error ? <Text style={styles.note}>{error}</Text> : !data ? <Text style={styles.note}>Loading your placement…</Text> : <>
          <View style={styles.hero}>
            <Text style={styles.heroName}>{data.name || 'Company not assigned yet'}</Text>
            {!!data.industry && <Text style={styles.heroSub}>{data.industry}</Text>}
            {data.status === 'approved' && <View style={styles.badge}><CheckCircleIcon size={14} color={COLORS.successDark} /><Text style={styles.badgeText}>Approved placement</Text></View>}
          </View>
          <Section Icon={BuildingIcon} title="Company">
            <Row label="Address" value={data.address} />
            <Row label="Email" value={data.email} link={data.email && `mailto:${data.email}`} />
            <Row label="Phone" value={data.phone} link={data.phone && `tel:${data.phone.replace(/[^\d+]/g, '')}`} />
            {!data.address && !data.email && !data.phone && <Text style={styles.empty}>No company contact details yet.</Text>}
          </Section>
          <Section Icon={UserIcon} title="Supervisor">
            <Row label="Name" value={data.supervisor} />
            <Row label="Position" value={data.supervisorPosition} />
            <Row label="Email" value={data.supervisorEmail} link={data.supervisorEmail && `mailto:${data.supervisorEmail}`} />
            <Row label="Phone" value={data.supervisorPhone} link={data.supervisorPhone && `tel:${data.supervisorPhone.replace(/[^\d+]/g, '')}`} />
            {!data.supervisor && <Text style={styles.empty}>Your coordinator will add your supervisor.</Text>}
          </Section>
          <Section Icon={CalendarIcon} title="Internship">
            <Row label="Role" value={data.role} />
            <Row label="Start date" value={data.start} />
            <Row label="End date" value={data.end} />
            <Row label="Work arrangement" value={data.arrangement} />
            {!data.role && !data.start && !data.end && !data.arrangement && <Text style={styles.empty}>No internship details yet.</Text>}
          </Section>
          <View style={styles.footer}><MailIcon size={15} color={COLORS.textMuted} /><Text style={styles.footerText}>Need to change something? Message your coordinator.</Text></View>
        </>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: COLORS.surface, paddingBottom: 14, paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: COLORS.borderLight },
  headerButton: { width: 40, height: 40, borderRadius: RADIUS.md, backgroundColor: COLORS.secondaryLight, alignItems: 'center', justifyContent: 'center' },
  headerCaption: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, paddingHorizontal: 8 },
  headerSpacer: { width: 40 },
  title: { color: COLORS.textPrimary, fontSize: 16, fontWeight: '800', letterSpacing: 0.3, flexShrink: 1 },
  scroll: { width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 18, paddingTop: 18, gap: 14 },
  note: { color: COLORS.textMuted, textAlign: 'center', marginTop: 40 },
  hero: { paddingVertical: 6, gap: 4 },
  heroName: { color: '#0A1631', fontSize: 24, lineHeight: 30, fontWeight: '700' },
  heroSub: { color: COLORS.textSecondary, fontSize: 14 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: COLORS.successSubtle },
  badgeText: { color: COLORS.successDark, fontSize: 12.5, fontWeight: '600' },
  card: { backgroundColor: COLORS.surface, borderRadius: 18, borderWidth: 1, borderColor: COLORS.border, padding: 16, gap: 12 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardIcon: { width: 32, height: 32, borderRadius: 10, backgroundColor: COLORS.primaryLight, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { color: COLORS.textPrimary, fontSize: 15.5, fontWeight: '700' },
  row: { gap: 2 },
  rowLabel: { color: COLORS.textMuted, fontSize: 12 },
  rowValue: { color: COLORS.textPrimary, fontSize: 14.5, lineHeight: 20 },
  link: { color: COLORS.primary, fontWeight: '600' },
  empty: { color: COLORS.textMuted, fontSize: 13.5 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 4 },
  footerText: { color: COLORS.textMuted, fontSize: 13, flexShrink: 1, textAlign: 'center' },
});
