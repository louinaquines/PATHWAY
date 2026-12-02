// Tracks whether the backend can be reached, from the results of real requests (no extra package).
const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3000';

let offline = false;
const listeners = new Set();
const emit = () => listeners.forEach(listener => listener(offline));

export function isOffline() { return offline; }
export function subscribeOffline(listener) { listeners.add(listener); listener(offline); return () => listeners.delete(listener); }
export function markOffline() { if (!offline) { offline = true; emit(); } }
export function markOnline() { if (offline) { offline = false; emit(); } }

// fetch throws a TypeError ("Network request failed") when there is no connection at all.
export function isNetworkError(error) {
  return !!error && (error.offline === true || error.code === 'auth/network-request-failed'
    || (error.name === 'TypeError' && /network|fetch|failed/i.test(error.message || '')));
}

// What kind of failure this is, so screens can say something useful.
export function failureKind(error) {
  if (isNetworkError(error)) return 'offline';
  if (error?.status === 401) return 'auth';
  if (error?.timedOut || [502, 503, 504].includes(error?.status)) return 'waking';
  return 'other';
}

// One quick request to see if the server answers; any HTTP response counts as online.
export async function probe(timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    await fetch(`${BACKEND_URL}/`, { method: 'GET', signal: controller.signal });
    markOnline();
    return true;
  } catch {
    return false;
  } finally { clearTimeout(timer); }
}
