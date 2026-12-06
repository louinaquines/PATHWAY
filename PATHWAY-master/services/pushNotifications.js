import { AppState, Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { requestBackend } from './backendApi';

const PROJECT_ID = Constants?.expoConfig?.extra?.eas?.projectId || Constants?.easConfig?.projectId;
// Expo Go (SDK 53+) cannot receive remote push; we fall back to local notifications there.
export const IN_EXPO_GO = Constants?.appOwnership === 'expo' || Constants?.executionEnvironment === 'storeClient';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    // In the foreground the in-app toast already shows, so keep the system banner quiet.
    shouldShowBanner: AppState.currentState !== 'active',
    shouldShowList: true,
    shouldPlaySound: AppState.currentState !== 'active',
    shouldSetBadge: false,
  }),
});

let channelReady = false;
async function ensureChannel() {
  if (channelReady || Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('pathway', {
    name: 'PATHWAY updates',
    importance: Notifications.AndroidImportance.HIGH,
    lightColor: '#0B5FD3',
    vibrationPattern: [0, 200, 120, 200],
  });
  channelReady = true;
}

export async function askPermission() {
  await ensureChannel();
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const next = await Notifications.requestPermissionsAsync();
  return Boolean(next.granted);
}

// Returns the Expo push token when this build can receive remote push, otherwise null.
export async function registerForPush() {
  if (!(await askPermission())) return null;
  if (IN_EXPO_GO || !Device.isDevice || Platform.OS === 'web') return null;
  try {
    const { data } = await Notifications.getExpoPushTokenAsync(PROJECT_ID ? { projectId: PROJECT_ID } : undefined);
    if (data) await requestBackend('/student/push-token', { method: 'PUT', payload: { token: data, platform: Platform.OS } });
    return data || null;
  } catch (error) {
    console.warn('Push registration unavailable:', error?.message || error);
    return null;
  }
}

export async function showLocal({ title, body, data }) {
  if (Platform.OS === 'web') return;
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    content: { title, body, data: data || {}, color: '#0B5FD3', ...(Platform.OS === 'android' ? { channelId: 'pathway' } : {}) },
    trigger: null,
  });
}

// Taps already acted on, kept across app restarts. Android can hand the app the same
// notification tap again when it is reopened from Recents (the original launch intent is
// replayed after the process was reclaimed); without this the app would jump back to
// Inbox instead of the screen the student left.
const HANDLED_KEY = 'pathway.handledNotificationTaps';
let handledIds = null;
const loadHandled = async () => {
  if (handledIds) return handledIds;
  try { handledIds = new Set(JSON.parse((await AsyncStorage.getItem(HANDLED_KEY)) || '[]')); }
  catch { handledIds = new Set(); }
  return handledIds;
};
const rememberHandled = id => {
  handledIds.add(id);
  AsyncStorage.setItem(HANDLED_KEY, JSON.stringify([...handledIds].slice(-50))).catch(() => {});
};
// When the app last went to the background. A notification that existed before then was
// already there while the student was using the app, so a "tap" on it arriving on resume is
// Android replaying an old one (this sent students to Inbox when they reopened the app).
// Saved on the phone too: Android stops the app after it has been in the background for a
// while, and the restarted app must still know when the student left.
const BACKGROUNDED_KEY = 'pathway.backgroundedAt';
const processStartedAt = Date.now();
let backgroundedAt = 0;
AsyncStorage.getItem(BACKGROUNDED_KEY).then(v => { if (!backgroundedAt) backgroundedAt = Number(v) || 0; }).catch(() => {});
AppState.addEventListener('change', state => {
  if (state !== 'background') return;
  backgroundedAt = Date.now();
  AsyncStorage.setItem(BACKGROUNDED_KEY, String(backgroundedAt)).catch(() => {});
});
export function onNotificationTap(handler) {
  const handle = async (response, options = {}) => {
    if (!response?.notification) return;
    // A tap delivered in the first seconds after the app process starts is a launch tap,
    // whether it comes from the listener or from getLastNotificationResponseAsync.
    const coldStart = options.coldStart || Date.now() - processStartedAt < 5000;
    if (!backgroundedAt) backgroundedAt = Number(await AsyncStorage.getItem(BACKGROUNDED_KEY).catch(() => 0)) || 0;
    const n = response.notification;
    // `date` is milliseconds on most builds but seconds on some Android versions.
    const at = n.date && n.date < 1e12 ? n.date * 1000 : n.date || 0;
    const age = Date.now() - at;
    // Never act on a stale tap: on a normal launch from the home screen Android can hand
    // back the last notification response (sometimes with no identifier), which used to
    // open Inbox instead of Home. A tap that just opened the app is seconds old.
    if ((coldStart && !backgroundedAt) ? !(age >= 0 && age < 60_000) : !(age >= 0 && age < 24 * 3600_000)) {
      Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
      return;
    }
    if (backgroundedAt && at && at < backgroundedAt - 2000) return;
    const content = n.request?.content || {};
    // Prefer the PATHWAY notice id: it stays the same however often Android re-delivers the tap.
    const key = content.data?.id || n.request?.identifier || `${at}|${content.title || ''}|${content.body || ''}`;
    const seen = await loadHandled();
    if (seen.has(key)) return;
    rememberHandled(key);
    handler(response.notification.request.content.data || {});
    Notifications.clearLastNotificationResponseAsync?.().catch(() => {});
  };
  const sub = Notifications.addNotificationResponseReceivedListener(handle);
  Notifications.getLastNotificationResponseAsync()
    .then(last => {
      // Only follow the tap that just opened the app, never an old remembered one.
      if (last) handle(last, { coldStart: true });
    })
    .catch(() => {});
  return () => sub.remove();
}

// Where a notification should open, by notice type.
export function routeFor(data = {}) {
  const t = String(data.type || '');
  if (/requirement|submission_link|deadline/.test(t)) return { name: 'Requirements' };
  if (/placement|company/.test(t)) return { name: 'Company' };
  if (/final_review|approval|clearance/.test(t)) return { name: 'Approval' };
  // A message opens that person's conversation directly.
  if (/message/.test(t)) return { name: 'Notifications', params: { initialTab: 'messages', ...(data.senderId ? { openNoticeFrom: { senderId: data.senderId, senderName: data.senderName || '', type: t, at: Date.now() } } : {}) } };
  return { name: 'Notifications', params: { initialTab: 'notifications' } };
}

// Schedules a sample notification a few seconds from now so it can be seen with the app closed.
export async function sendTestNotification(seconds = 5) {
  if (!(await askPermission())) return false;
  await ensureChannel();
  await Notifications.scheduleNotificationAsync({
    content: { title: 'Requirement approved', body: 'Your Certificate of Registration was approved.', data: { type: 'requirement_approved' }, color: '#0B5FD3', ...(Platform.OS === 'android' ? { channelId: 'pathway' } : {}) },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds, repeats: false },
  });
  return true;
}
