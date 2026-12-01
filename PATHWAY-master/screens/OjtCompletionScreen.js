// screens/OjtCompletionScreen.js
// "Finish your OJT": the exit interview (about the placement, private to the coordinator)
// and the reflection (about the student's growth, reviewed by the coordinator).
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from '../firebaseConfig';
import { postBackend } from '../services/backendApi';
import { showStudentError, showStudentSuccess } from '../services/studentSuccess';
import { AppText as Text, AppTextInput as TextInput } from '../components/AppText';
import { MotionTouchableOpacity } from '../components/Motion';
import StudentSurface from '../components/StudentSurface';
import { CheckCircleIcon, ChevronLeftIcon, ChevronRightIcon, ClockIcon, FileIcon, LockIcon } from '../components/Icons';
import { COLORS } from '../theme';

const RATINGS = [
  ['fit', 'The work matched my course (BSIT)'],
  ['supervisor', 'My supervisor guided me well'],
  ['safety', 'The workplace was safe and respectful'],
  ['workload', 'The workload was reasonable'],
];
const PROMPTS = [
  ['learned', 'What did you learn?', 'Technical skills, tools, and tasks you can now do.'],
  ['people', 'What did you learn about working with people?', 'Teamwork, communication, and professionalism.'],
  ['challenge', 'Your biggest challenge', 'What happened, and how you handled it.'],
  ['career', 'OJT, your course, and your career', 'How this connects to BSIT and what you plan next.'],
];
const words = text => (String(text || '').trim().match(/\S+/g) || []).length;
const blue = COLORS.primary;

function StatusChip({ tone, label }) {
  const t = { done: ['#E6F7EF', '#0B6B47'], review: ['#FFF4DB', '#92400E'], fix: ['#FDECEC', '#B42318'], todo: ['#EEF2F7', '#475569'] }[tone] || ['#EEF2F7', '#475569'];
  return <View style={[styles.chip, { backgroundColor: t[0] }]}><Text style={[styles.chipText, { color: t[1] }]}>{label}</Text></View>;
}

export default function OjtCompletionScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const uid = auth.currentUser?.uid;
  const draftKey = `pathway:reflectionDraft:${uid}`;
  const [state, setState] = useState(null);
  const [view, setView] = useState('home');       // home | exit | reflection
  const [busy, setBusy] = useState(false);
  const [exit, setExit] = useState({ ratings: {}, recommend: '', tasks: '', problems: '', suggestions: '' });
  const [answers, setAnswers] = useState({ learned: '', people: '', challenge: '', career: '' });
  const saveTimer = useRef(null);
  // Keep the field being typed in above the keyboard.
  const scrollRef = useRef(null);
  const reveal = event => {
    const node = event?.target;
    setTimeout(() => {
      try { scrollRef.current?.getScrollResponder?.()?.scrollResponderScrollNativeHandleToKeyboard?.(node, 110, true); } catch { /* best effort */ }
    }, 250);
  };

  const load = useCallback(async () => {
    try {
      const result = await postBackend('/student/completion', {});
      setState(result);
      const saved = result.reflection?.answers;
      let local = null;
      try { local = JSON.parse(await AsyncStorage.getItem(draftKey) || 'null'); } catch { local = null; }
      // Keep the newer of the server draft and the copy saved on this phone.
      const pick = local && (!result.reflection?.updatedAt || (local.at || 0) > Date.parse(result.reflection.updatedAt)) ? local.answers : saved;
      if (pick && result.reflection?.status !== 'submitted' && result.reflection?.status !== 'accepted') setAnswers(current => ({ ...current, ...pick }));
      else if (saved) setAnswers(current => ({ ...current, ...saved }));
    } catch (error) { setState({ failed: true, message: error.message }); }
  }, [draftKey]);
  useEffect(() => { load(); return () => clearTimeout(saveTimer.current); }, [load]);
  // Phone back button: from the exit interview or reflection, go back to "Finish your OJT", not Home.
  useEffect(() => {
    if (view === 'home') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { setView('home'); return true; });
    return () => sub.remove();
  }, [view]);
  // Swipe-back gesture (iOS) and any other back action do the same.
  useEffect(() => navigation.addListener('beforeRemove', event => {
    if (view === 'home') return;
    event.preventDefault();
    setView('home');
  }), [navigation, view]);

  const editAnswer = (key, value) => {
    setAnswers(current => {
      const next = { ...current, [key]: value };
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(() => { AsyncStorage.setItem(draftKey, JSON.stringify({ at: Date.now(), answers: next })).catch(() => {}); }, 400);
      return next;
    });
  };

  const submitExit = async () => {
    if (busy) return;
    if (RATINGS.some(([k]) => !exit.ratings[k])) return showStudentError('Exit interview not sent', 'Rate every question from 1 to 5.');
    if (!exit.recommend) return showStudentError('Exit interview not sent', 'Choose whether you would recommend this company.');
    if (!exit.tasks.trim()) return showStudentError('Exit interview not sent', 'Describe the main tasks you did.');
    setBusy(true);
    try {
      await postBackend('/student/exit-interview', exit);
      showStudentSuccess('Exit interview sent', 'Thank you. Only your coordinator sees your answers.');
      setView('home'); await load();
    } catch (error) { showStudentError('Exit interview not sent', error.message); }
    finally { setBusy(false); }
  };

  const saveReflection = async submit => {
    if (busy) return;
    setBusy(true);
    try {
      await postBackend('/student/reflection', { answers, submit });
      if (submit) {
        await AsyncStorage.removeItem(draftKey).catch(() => {});
        showStudentSuccess('Reflection submitted', 'Your coordinator will review it.');
        setView('home');
      } else showStudentSuccess('Draft saved', 'You can finish it anytime.');
      await load();
    } catch (error) { showStudentError(submit ? 'Reflection not submitted' : 'Draft not saved', error.message); }
    finally { setBusy(false); }
  };

  const header = <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
    <MotionTouchableOpacity style={styles.back} onPress={() => (view === 'home' ? navigation.goBack() : setView('home'))} accessibilityRole="button" accessibilityLabel="Back">
      <ChevronLeftIcon size={21} color={blue} />
    </MotionTouchableOpacity>
    <Text style={styles.headerTitle}>{view === 'exit' ? 'Exit interview' : view === 'reflection' ? 'Reflection' : 'Finish your OJT'}</Text>
    <View style={{ width: 44 }} />
  </View>;

  if (!state) return <View style={styles.page}>{header}<ActivityIndicator style={{ marginTop: 40 }} color={blue} /></View>;
  if (state.failed) return <View style={styles.page}>{header}<View style={styles.body}><Text style={styles.muted}>{state.message || 'Could not load. Pull back and try again.'}</Text>
    <MotionTouchableOpacity style={styles.primary} onPress={() => { setState(null); load(); }}><Text style={styles.primaryText}>Try again</Text></MotionTouchableOpacity></View></View>;

  const exitDone = !!state.exitInterview?.submittedAt;
  const rStatus = state.reflection?.status || 'none';
  const rLocked = rStatus === 'submitted' || rStatus === 'accepted';
  const totalWords = PROMPTS.reduce((sum, [k]) => sum + words(answers[k]), 0);
  const minWords = state.minReflectionWords || 300;

  if (view === 'home') {
    const rChip = rStatus === 'accepted' ? ['done', 'Accepted'] : rStatus === 'submitted' ? ['review', 'Waiting for review'] : rStatus === 'revision' ? ['fix', 'Needs revision'] : rStatus === 'draft' ? ['todo', 'Draft'] : ['todo', 'Not started'];
    return <View style={styles.page}>
      <StudentSurface tone="page" />
      {header}
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]}>
        <View style={styles.hero}>
          <StudentSurface waves />
          <Text style={styles.eyebrow}>LAST STEP</Text>
          <Text style={styles.heroTitle}>{state.unlocked ? 'You’ve completed your hours!' : 'Almost there'}</Text>
          <Text style={styles.heroBody}>{state.unlocked ? 'Share how your OJT went, then reflect on what you learned. Both are needed for clearance.'
            : `This opens when you finish ${state.requiredHours} hours. You have ${Math.floor(state.hoursRendered)} so far.`}</Text>
        </View>
        {[['exit', 'Exit interview', 'About 3 minutes · about your company', ClockIcon, exitDone ? ['done', 'Submitted'] : ['todo', 'Not started']],
          ['reflection', 'Reflection', `About 15 minutes · at least ${minWords} words`, FileIcon, rChip]].map(([key, title, sub, Icon, chip]) =>
          <MotionTouchableOpacity key={key} disabled={!state.unlocked} onPress={() => setView(key)} accessibilityRole="button"
            accessibilityLabel={`${title}, ${chip[1]}${state.unlocked ? '' : ', locked'}`} style={[styles.stepCard, !state.unlocked && { opacity: 0.6 }]}>
            <View style={styles.stepIcon}>{state.unlocked ? <Icon size={20} color={blue} /> : <LockIcon size={18} color="#94A3B8" />}</View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={styles.stepTitle}>{title}</Text>
              <Text style={styles.stepSub}>{sub}</Text>
              <StatusChip tone={chip[0]} label={chip[1]} />
            </View>
            <ChevronRightIcon size={19} color={blue} />
          </MotionTouchableOpacity>)}
        {rStatus === 'revision' && state.reflection?.coordinatorComment ? <View style={styles.note}><Text style={styles.noteTitle}>Your coordinator asked for changes</Text><Text style={styles.noteBody}>{state.reflection.coordinatorComment}</Text></View> : null}
        {exitDone && rStatus === 'accepted' ? <View style={styles.doneBox}><CheckCircleIcon size={20} color="#0B6B47" /><Text style={styles.doneText}>All done. Your coordinator can now process your clearance.</Text></View> : null}
      </ScrollView>
    </View>;
  }

  if (view === 'exit') {
    const done = state.exitInterview;
    return <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StudentSurface tone="page" />
      {header}
      <ScrollView ref={scrollRef} contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
        <View style={styles.privacy}><LockIcon size={15} color={blue} /><Text style={styles.privacyText}>Only your coordinator sees this. Your company won’t be shown your answers.</Text></View>
        {RATINGS.map(([k, label]) => {
          const value = done ? done.ratings?.[k] : exit.ratings[k];
          return <View key={k} style={styles.card}>
            <Text style={styles.q}>{label}</Text>
            <View style={styles.scale} accessibilityRole="radiogroup" accessibilityLabel={label}>
              {[1, 2, 3, 4, 5].map(n => <MotionTouchableOpacity key={n} disabled={!!done} accessibilityRole="radio" accessibilityState={{ checked: value === n }}
                accessibilityLabel={`${n} of 5`} onPress={() => setExit(c => ({ ...c, ratings: { ...c.ratings, [k]: n } }))}
                style={[styles.scaleBtn, value === n && styles.scaleOn]}><Text style={[styles.scaleText, value === n && styles.scaleTextOn]}>{n}</Text></MotionTouchableOpacity>)}
            </View>
            <View style={styles.scaleEnds}><Text style={styles.scaleEnd}>Disagree</Text><Text style={styles.scaleEnd}>Agree</Text></View>
          </View>;
        })}
        <View style={styles.card}>
          <Text style={styles.q}>Would you recommend this company to future interns?</Text>
          <View style={styles.choiceRow}>{[['yes', 'Yes'], ['maybe', 'Maybe'], ['no', 'No']].map(([v, l]) => {
            const on = (done ? done.recommend : exit.recommend) === v;
            return <MotionTouchableOpacity key={v} disabled={!!done} onPress={() => setExit(c => ({ ...c, recommend: v }))} accessibilityRole="radio" accessibilityState={{ checked: on }}
              style={[styles.choice, on && styles.scaleOn]}><Text style={[styles.scaleText, on && styles.scaleTextOn]}>{l}</Text></MotionTouchableOpacity>;
          })}</View>
        </View>
        {[['tasks', 'Main tasks you did', true], ['problems', 'Problems you faced at the company', false], ['suggestions', 'Suggestions for the school or the OJT program', false]].map(([k, label, required]) =>
          <View key={k} style={styles.card}>
            <Text style={styles.q}>{label}{required ? '' : <Text style={styles.optional}>  Optional</Text>}</Text>
            <TextInput onFocus={reveal} style={styles.input} multiline editable={!done} value={done ? done[k] || '' : exit[k]} onChangeText={v => setExit(c => ({ ...c, [k]: v }))}
              maxLength={2000} placeholder={done ? '' : 'Write here…'} placeholderTextColor="#94A3B8" accessibilityLabel={label} />
          </View>)}
        {done ? <View style={styles.doneBox}><CheckCircleIcon size={20} color="#0B6B47" /><Text style={styles.doneText}>Submitted. Thank you for your feedback.</Text></View>
          : <MotionTouchableOpacity style={[styles.primary, busy && { opacity: 0.6 }]} disabled={busy} onPress={submitExit} accessibilityRole="button"><Text style={styles.primaryText}>{busy ? 'Sending…' : 'Submit exit interview'}</Text></MotionTouchableOpacity>}
      </ScrollView>
    </KeyboardAvoidingView>;
  }

  return <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
    <StudentSurface tone="page" />
    {header}
    <ScrollView ref={scrollRef} contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 32 }]} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
      {rStatus === 'revision' && state.reflection?.coordinatorComment ? <View style={styles.note}><Text style={styles.noteTitle}>Your coordinator asked for changes</Text><Text style={styles.noteBody}>{state.reflection.coordinatorComment}</Text></View> : null}
      {rLocked ? <View style={styles.privacy}><CheckCircleIcon size={15} color="#0B6B47" /><Text style={styles.privacyText}>{rStatus === 'accepted' ? 'Accepted by your coordinator.' : 'Submitted. Your coordinator will review it.'}</Text></View> : null}
      {PROMPTS.map(([k, q, hint]) => <View key={k} style={styles.card}>
        <Text style={styles.q}>{q}</Text>
        <Text style={styles.hint}>{hint}</Text>
        <TextInput onFocus={reveal} style={[styles.input, { minHeight: 120 }]} multiline editable={!rLocked} value={answers[k]} onChangeText={v => editAnswer(k, v)}
          maxLength={6000} placeholder={rLocked ? '' : 'Write in your own words…'} placeholderTextColor="#94A3B8" accessibilityLabel={q} textAlignVertical="top" />
        <Text style={styles.count}>{words(answers[k])} words</Text>
      </View>)}
      <View style={styles.totalRow}>
        <Text style={[styles.total, totalWords >= minWords && { color: '#0B6B47' }]}>{totalWords} / {minWords} words</Text>
        <View style={styles.totalTrack}><View style={[styles.totalFill, { width: `${Math.min(100, (totalWords / minWords) * 100)}%` }, totalWords >= minWords && { backgroundColor: '#0C8A5F' }]} /></View>
      </View>
      {!rLocked && <View style={styles.actions}>
        <MotionTouchableOpacity style={[styles.secondary, busy && { opacity: 0.6 }]} disabled={busy} onPress={() => saveReflection(false)} accessibilityRole="button"><Text style={styles.secondaryText}>Save draft</Text></MotionTouchableOpacity>
        <MotionTouchableOpacity style={[styles.primary, { flex: 1, marginTop: 0 }, (busy || totalWords < minWords) && { opacity: 0.55 }]} disabled={busy || totalWords < minWords}
          onPress={() => saveReflection(true)} accessibilityRole="button" accessibilityLabel={totalWords < minWords ? `Submit reflection, needs ${minWords - totalWords} more words` : 'Submit reflection'}>
          <Text style={styles.primaryText}>{busy ? 'Saving…' : 'Submit reflection'}</Text>
        </MotionTouchableOpacity>
      </View>}
    </ScrollView>
  </KeyboardAvoidingView>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F7FAFF' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: '#E8EEF6', backgroundColor: '#FFFFFF' },
  back: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#EAF2FF', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '800', color: '#0A1631' },
  body: { padding: 20, gap: 14 },
  muted: { fontSize: 14, color: '#526174' },
  hero: { borderRadius: 24, padding: 22, overflow: 'hidden', minHeight: 150 },
  eyebrow: { fontSize: 12, fontWeight: '800', letterSpacing: 1.4, color: blue },
  heroTitle: { fontSize: 24, lineHeight: 30, fontWeight: '800', color: '#0A1631', marginTop: 6, maxWidth: '80%' },
  heroBody: { fontSize: 14, lineHeight: 21, color: '#526174', marginTop: 6, maxWidth: '85%' },
  stepCard: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 20, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6EEF9' },
  stepIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: '#EAF2FF', alignItems: 'center', justifyContent: 'center' },
  stepTitle: { fontSize: 16, fontWeight: '800', color: '#0A1631' },
  stepSub: { fontSize: 12.5, color: '#64748B', marginTop: 2 },
  chip: { alignSelf: 'flex-start', borderRadius: 8, paddingHorizontal: 9, paddingVertical: 4, marginTop: 8 },
  chipText: { fontSize: 11.5, fontWeight: '700' },
  note: { padding: 14, borderRadius: 16, backgroundColor: '#FFF4DB' },
  noteTitle: { fontSize: 13, fontWeight: '800', color: '#92400E' },
  noteBody: { fontSize: 13.5, lineHeight: 20, color: '#7C4A03', marginTop: 4 },
  doneBox: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, backgroundColor: '#E6F7EF' },
  doneText: { flex: 1, fontSize: 13.5, color: '#0B6B47', fontWeight: '600' },
  privacy: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 4 },
  privacyText: { flex: 1, fontSize: 13, color: '#526174' },
  card: { padding: 16, borderRadius: 18, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E6EEF9' },
  q: { fontSize: 15, fontWeight: '700', color: '#0A1631' },
  optional: { fontSize: 12, fontWeight: '600', color: '#94A3B8' },
  hint: { fontSize: 12.5, color: '#64748B', marginTop: 3 },
  scale: { flexDirection: 'row', gap: 8, marginTop: 12 },
  scaleBtn: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1.5, borderColor: '#DCE6F3', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  scaleOn: { backgroundColor: blue, borderColor: blue },
  scaleText: { fontSize: 15, fontWeight: '700', color: '#334155' },
  scaleTextOn: { color: '#FFFFFF' },
  scaleEnds: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  scaleEnd: { fontSize: 11.5, color: '#94A3B8' },
  choiceRow: { flexDirection: 'row', gap: 8, marginTop: 12 },
  choice: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1.5, borderColor: '#DCE6F3', alignItems: 'center', justifyContent: 'center' },
  input: { marginTop: 10, minHeight: 84, borderRadius: 12, borderWidth: 1.5, borderColor: '#E1E9F5', padding: 12, fontSize: 14.5, lineHeight: 21, color: '#0A1631', backgroundColor: '#FBFDFF', textAlignVertical: 'top' },
  count: { alignSelf: 'flex-end', fontSize: 11.5, color: '#94A3B8', marginTop: 6 },
  totalRow: { gap: 8 },
  total: { fontSize: 13.5, fontWeight: '700', color: '#526174' },
  totalTrack: { height: 6, borderRadius: 3, backgroundColor: '#E6EEF9', overflow: 'hidden' },
  totalFill: { height: 6, borderRadius: 3, backgroundColor: blue },
  actions: { flexDirection: 'row', gap: 10 },
  primary: { minHeight: 52, borderRadius: 14, backgroundColor: blue, alignItems: 'center', justifyContent: 'center', marginTop: 4, paddingHorizontal: 18 },
  primaryText: { color: '#FFFFFF', fontSize: 15.5, fontWeight: '800' },
  secondary: { minHeight: 52, borderRadius: 14, borderWidth: 1.5, borderColor: '#DCE6F3', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, backgroundColor: '#FFFFFF' },
  secondaryText: { color: '#0A1631', fontSize: 15, fontWeight: '700' },
});
