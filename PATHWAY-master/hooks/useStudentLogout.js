import { useRef, useState } from 'react';
import { studentAlert as Alert } from '../services/studentAlert';
import { signOut } from 'firebase/auth';
import { auth } from '../firebaseConfig';

// The goodbye screen needs ~1.2s for its line to drain; sign-out never ends sooner.
const MIN_LOGOUT_SCREEN_MS = 1200;

// The mounted StudentLogoutScreen registers its exit animation here; we await it before Login.
let playLogoutExit = null;
export function registerLogoutExit(fn) { playLogoutExit = fn; return () => { if (playLogoutExit === fn) playLogoutExit = null; }; }

// First name for the goodbye line, remembered when the dashboard loads.
let lastFirstName = '';
export function rememberFirstName(name) { if (name) lastFirstName = String(name); }
export function rememberedFirstName() { return lastFirstName; }

export default function useStudentLogout(navigation) {
  const [loggingOut, setLoggingOut] = useState(false);
  const logoutInProgress = useRef(false);

  const logout = async () => {
    if (logoutInProgress.current) return;
    logoutInProgress.current = true;
    const logoutStartedAt = Date.now();
    setLoggingOut(true);

    try {
      await signOut(auth);
      const remainingScreenTime = MIN_LOGOUT_SCREEN_MS - (Date.now() - logoutStartedAt);
      if (remainingScreenTime > 0) {
        await new Promise(resolve => setTimeout(resolve, remainingScreenTime));
      }
      await Promise.race([playLogoutExit?.() || Promise.resolve(), new Promise(r => setTimeout(r, 1200))]);
      lastFirstName = '';
      navigation.reset({ index: 0, routes: [{ name: 'Login' }] });
    } catch (error) {
      logoutInProgress.current = false;
      setLoggingOut(false);
      Alert.alert("Couldn't sign out", error?.message || 'Check your connection and try again.');
    }
  };

  return { loggingOut, logout };
}
