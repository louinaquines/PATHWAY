import { canOpenPreDeploymentStep } from './preDeploymentNavigation';
import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { COLORS, SHADOWS } from '../theme';
import { AppText as Text } from './AppText';
import { LockIcon } from './Icons';
import { getDrawerStatus } from './PreDeploymentDrawer';

const STEPS = ['Documents', 'Company', 'Review', 'Approval'];
const GREEN = '#10B981', BLUE = COLORS.primary, LINE = '#E3EAF4';

/**
 * Shared four-stage pipeline used by every pre-deployment screen.
 * Done steps get a green check, the screen you're on a blue ring, reachable steps a blue number,
 * locked steps a grey lock. Real progress comes from the dashboard's live status when available.
 */
export default function PreDeploymentStepper({ activeStep = 1, completedSteps, onStepPress, reachedStep = activeStep, style }) {
  const active = Math.min(Math.max(Number(activeStep) || 1, 1), STEPS.length);
  const live = getDrawerStatus();
  const stateOf = step => {
    if (completedSteps) return completedSteps.includes(step) ? 'done' : step === active ? 'here' : (step <= reachedStep || completedSteps.includes(step - 1)) ? 'open' : 'locked';
    const s = live?.[step - 1]?.state;
    if (s === 'done') return 'done';
    if (step < active && s !== 'fix') return s === 'review' ? 'review' : 'done';
    if (step === active) return 'here';
    if (s && s !== 'locked') return s === 'review' ? 'review' : 'open';
    if (step <= reachedStep) return 'open';   // the screen already knows this step is reachable
    if (!live) return step < active ? 'done' : step <= reachedStep ? 'open' : 'locked';
    return 'locked';
  };
  const states = STEPS.map((_, i) => stateOf(i + 1));
  let donePrefix = 0;
  while (donePrefix < STEPS.length - 1 && states[donePrefix] === 'done') donePrefix += 1;

  return (
    <View style={[styles.card, style]}>
      <View style={styles.track} />
      {donePrefix > 0 && <View style={[styles.progress, { width: `${(donePrefix / 4) * 100}%` }]} />}
      <View style={styles.row}>
        {STEPS.map((label, index) => {
          const step = index + 1, st = states[index];
          const canOpen = !!onStepPress && st !== 'locked' && canOpenPreDeploymentStep(step, active, Math.max(reachedStep, st === 'locked' ? 0 : step));
          const caption = st === 'done' ? 'Done' : st === 'here' ? "You're here" : st === 'review' ? 'In review' : st === 'locked' ? 'Locked' : 'Open';
          return (
            <TouchableOpacity
              key={label}
              style={styles.stepItem}
              onPress={() => { if (canOpen && step !== active) onStepPress?.(step); }}
              disabled={!canOpen || step === active}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${caption}`}
              accessibilityState={{ selected: step === active, disabled: !canOpen }}
            >
              <View style={[styles.circle,
                st === 'done' && styles.circleDone,
                st === 'here' && styles.circleHere,
                (st === 'open' || st === 'review') && styles.circleOpen,
                st === 'locked' && styles.circleLocked]}>
                {st === 'done'
                  ? <Svg width={13} height={13} viewBox="0 0 24 24"><Path d="M5 12.5l4.5 4.5L19 7.5" stroke="#FFFFFF" strokeWidth={3.4} fill="none" strokeLinecap="round" /></Svg>
                  : st === 'locked' ? <LockIcon size={12} color="#A3AFC0" />
                  : st === 'here' ? <View style={styles.hereDot} />
                  : <Text style={styles.number}>{step}</Text>}
              </View>
              <Text style={[styles.label, st === 'here' && styles.labelHere, st === 'locked' && styles.labelLocked]} numberOfLines={1}>{label}</Text>
              <Text style={[styles.caption, st === 'done' && { color: '#0C8A5F' }, st === 'here' && { color: BLUE }, st === 'review' && { color: '#B45309' }]} numberOfLines={1}>{caption}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 18, paddingHorizontal: 6, paddingTop: 14, paddingBottom: 12, borderRadius: 20, borderWidth: 1, borderColor: COLORS.borderLight || '#E7EDF5', backgroundColor: '#FFFFFF', position: 'relative', ...SHADOWS.soft },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  track: { position: 'absolute', left: '12.5%', right: '12.5%', top: 30, height: 3, borderRadius: 2, backgroundColor: LINE },
  progress: { position: 'absolute', left: '12.5%', top: 30, height: 3, borderRadius: 2, backgroundColor: GREEN },
  stepItem: { flex: 1, alignItems: 'center', minWidth: 0, zIndex: 1, paddingHorizontal: 2 },
  circle: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center', marginBottom: 7, borderWidth: 2, backgroundColor: '#FFFFFF' },
  circleDone: { backgroundColor: GREEN, borderColor: GREEN },
  circleHere: { borderColor: BLUE, borderWidth: 3 },
  circleOpen: { borderColor: '#9EC1F3' },
  circleLocked: { borderColor: LINE, backgroundColor: '#F5F7FA' },
  hereDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: BLUE },
  number: { color: BLUE, fontSize: 13, fontWeight: '800' },
  label: { color: '#0A1631', fontSize: 12, fontWeight: '700', textAlign: 'center' },
  labelHere: { color: BLUE },
  labelLocked: { color: '#9AA6B6' },
  caption: { color: '#9AA6B6', fontSize: 10.5, fontWeight: '600', marginTop: 1, textAlign: 'center' },
});
