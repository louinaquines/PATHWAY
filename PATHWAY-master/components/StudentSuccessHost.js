import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Image, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Modal from './BackdropModal';
import { SafeAreaView } from 'react-native-safe-area-context';
import { registerStudentSuccess } from '../services/studentSuccess';
import { MotionTouchableOpacity, useReducedMotion } from './Motion';
import { AppText as Text } from './AppText';
import { CheckCircleIcon } from './Icons';
import AnimatedGuide from './AnimatedGuide';
import ConfettiBurst from './ConfettiBurst';
import { COLORS } from '../theme';

// Success cards close on their own after a short beat (no button); tap anywhere to close
// sooner. Errors keep an OK button and stay until dismissed.
const SUCCESS_VISIBLE_MS = 2100;

export default function StudentSuccessHost() {
  // `feedback` is what the card shows; `open` only controls visibility. Closing hides the
  // modal first and keeps the same content (character, text, button colour) until the
  // fade-out has finished, so nothing swaps or remounts mid-exit.
  const [feedback, setFeedback] = useState(null);
  const [open, setOpen] = useState(false);
  const reducedMotion = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;
  const opening = useRef(null);
  useEffect(() => {
    const unregister = registerStudentSuccess(value => {
      clearTimeout(opening.current);
      // Let a submission form finish closing before opening the feedback modal.
      opening.current = setTimeout(() => { setFeedback({ ...value, key: Date.now() }); setOpen(true); }, 150);
    });
    return () => { unregister(); clearTimeout(opening.current); };
  }, []);
  useEffect(() => {
    if (!feedback) return undefined;
    progress.setValue(reducedMotion ? 1 : 0);
    const animation = Animated.spring(progress, {
      toValue: 1, damping: 22, stiffness: 110, mass: 1.1,
      useNativeDriver: Platform.OS !== 'web',
    });
    if (!reducedMotion) animation.start();
    if (feedback.tone !== 'error') AccessibilityInfo.announceForAccessibility?.(`${feedback.title}. ${feedback.message || ''}`);
    const timer = feedback.tone === 'error' ? null : setTimeout(() => setOpen(false), SUCCESS_VISIBLE_MS);
    return () => { clearTimeout(timer); animation.stop(); };
  }, [feedback, reducedMotion, progress]);
  const close = () => setOpen(false);
  const shown = feedback;
  const isError = shown?.tone === 'error';
  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={close}>
      <SafeAreaView style={styles.overlay}>
        <Animated.View style={[styles.card, { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }]} accessibilityViewIsModal>
          <ScrollView contentContainerStyle={styles.body}>
            <AnimatedGuide key={shown?.key} tone={shown?.tone === 'error' ? 'error' : 'success'} style={styles.character} />
            <Text accessibilityRole="header" style={styles.title}>{shown?.title}</Text>
            <Text accessibilityLiveRegion="polite" style={styles.message}>{shown?.message}</Text>
          </ScrollView>
          {isError ? (
            <MotionTouchableOpacity style={[styles.button, styles.buttonError]} onPress={close} accessibilityRole="button" accessibilityLabel="OK">
              <Text style={styles.buttonText}>OK</Text>
            </MotionTouchableOpacity>
          ) : null}
        </Animated.View>
        {!isError && shown?.celebrate && !reducedMotion ? <ConfettiBurst key={shown?.key} /> : null}
        {!isError ? <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel="Close" /> : null}
      </SafeAreaView>
    </Modal>
  );
}
const styles = StyleSheet.create({
  overlay: { flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(15,23,42,0.35)' },
  card: { width: '100%', maxWidth: 360, maxHeight: '80%', borderRadius: 24, padding: 24, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.border },
  character: { width: 200, height: 180 },
  body: { alignItems: 'center', paddingVertical: 4 },
  title: { fontSize: 22, fontWeight: '600', textAlign: 'center', color: COLORS.textPrimary, marginTop: 16 },
  message: { fontSize: 15, lineHeight: 22, textAlign: 'center', color: COLORS.textSecondary, marginTop: 10 },
  button: { minHeight: 48, borderRadius: 14, backgroundColor: COLORS.primary, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
  buttonError: { backgroundColor: '#B3261E' },
  buttonText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
});
