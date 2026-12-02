import { auth } from '../firebaseConfig';
import { markOffline, markOnline, isNetworkError } from './network';

export const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3000';

export async function requestBackend(path, { method = 'POST', payload = {}, timeoutMs = 0 } = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error('Please sign in again.');
  let token;
  // Refreshing an expired sign-in token also needs the internet.
  try { token = await user.getIdToken(); }
  catch (error) {
    if (isNetworkError(error)) { markOffline(); throw Object.assign(new Error('You’re offline. Connect to Wi-Fi or mobile data and try again.'), { offline: true }); }
    throw error;
  }
  if (auth.currentUser !== user) throw new Error('Your session changed. Please sign in again.');

  const abort = timeoutMs ? new AbortController() : null;
  let timer;
  const timeout = abort ? new Promise((_, reject) => {
    timer = setTimeout(() => { reject(Object.assign(new Error('Request timed out. Please try again.'), { timedOut: true })); abort.abort(); }, timeoutMs);
  }) : null;
  const perform = async () => {
    let response;
    try {
    response = await fetch(`${BACKEND_URL}${path}`, {
      method,
      ...(abort ? { signal: abort.signal } : {}),
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      ...(method === 'GET' || method === 'HEAD' ? {} : { body: JSON.stringify(payload) }),
    });
    } catch (error) {
      // No connection: say so plainly instead of a generic failure.
      if (isNetworkError(error)) { markOffline(); throw Object.assign(new Error('You’re offline. Connect to Wi-Fi or mobile data and try again.'), { offline: true }); }
      throw error;
    }
    markOnline();
    const result = await response.json().catch(() => ({}));
    if (auth.currentUser !== user) throw new Error('Your session changed. Please sign in again.');
    if (!response.ok) {
      const retryAfterSeconds = Number(result.retryAfterSeconds);
      const retryMessage = response.status === 429 && Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0
        ? `Too many requests. Try again in ${Math.ceil(retryAfterSeconds / 60)} minute(s).` : null;
      const error = new Error(retryMessage || result.error || 'The request could not be completed.');
      error.retryAfterSeconds = retryAfterSeconds;
      error.status = response.status;
      if (result.reason === 'attachment_uncommitted') error.reason = result.reason;
      throw error;
    }
    return result;
  };
  try { return await (timeout ? Promise.race([perform(), timeout]) : perform()); }
  finally { if (timer) clearTimeout(timer); }
}

export function postBackend(path, payload = {}) {
  return requestBackend(path, { method: 'POST', payload });
}
