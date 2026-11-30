// services/phGreeting.js
// Greeting by Philippine time (UTC+8, no daylight saving), independent of the phone's time zone.
// First time a student opens the app: "Welcome,". After that: Good morning / afternoon / evening.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth } from '../firebaseConfig';

export function phGreeting(date = new Date()) {
  const hour = (date.getUTCHours() + 8) % 24;
  if (hour >= 5 && hour < 12) return 'Good morning,';
  if (hour >= 12 && hour < 18) return 'Good afternoon,';
  return 'Good evening,';
}

const seenKey = uid => `pathway:welcomed:${uid || 'anon'}`;

export function useGreeting() {
  const [firstVisit, setFirstVisit] = useState(null);   // null while checking
  const [timeGreeting, setTimeGreeting] = useState(() => phGreeting());

  useEffect(() => {
    let alive = true;
    const key = seenKey(auth.currentUser?.uid);
    AsyncStorage.getItem(key)
      .then(seen => {
        if (!alive) return;
        setFirstVisit(!seen);
        if (!seen) AsyncStorage.setItem(key, '1').catch(() => {});
      })
      .catch(() => alive && setFirstVisit(false));
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    const refresh = () => setTimeGreeting(phGreeting());
    const id = setInterval(refresh, 60 * 1000);
    const sub = AppState.addEventListener('change', s => { if (s === 'active') refresh(); });
    return () => { clearInterval(id); sub.remove(); };
  }, []);

  return firstVisit ? 'Welcome,' : timeGreeting;
}
