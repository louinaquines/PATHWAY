// Slim "No internet connection" bar shown while requests are failing for lack of a connection.
// Checks again every few seconds and hides itself once the server answers.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText as Text } from './AppText';
import { probe, subscribeOffline } from '../services/network';

export default function OfflineBanner({ enabled = true }) {
  const [offline, setOffline] = useState(false);
  const insets = useSafeAreaInsets();
  useEffect(() => subscribeOffline(setOffline), []);
  useEffect(() => {
    if (!offline) return undefined;
    const timer = setInterval(() => { probe(); }, 5000);
    return () => clearInterval(timer);
  }, [offline]);
  if (!enabled || !offline) return null;
  return <View pointerEvents="none" style={[styles.wrap, { top: insets.top + 6 }]} accessibilityLiveRegion="polite" accessibilityRole="alert">
    <View style={styles.bar}><View style={styles.dot} /><Text style={styles.text}>No internet connection</Text></View>
  </View>;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', zIndex: 2000, elevation: 30 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: '#1F2937' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#F59E0B' },
  text: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
});
