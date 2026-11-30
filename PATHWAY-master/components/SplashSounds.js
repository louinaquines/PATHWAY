// components/SplashSounds.js
// Soft UI sounds for the startup animation (own-made, bundled as WAV: no codec delay at the start).
// Quiet volume, mixes with the user's music, silent when the phone's silent switch is on (iOS).
// If audio fails for any reason the animation simply plays without sound.
import { useEffect, useRef } from 'react';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';

const SRC = {
  rise: require('../assets/sounds/splash-rise.wav'),
  step1: require('../assets/sounds/splash-step1.wav'),   // sneaker: heel tap + thump + scuff
  step2: require('../assets/sounds/splash-step2.wav'),
  tick1: require('../assets/sounds/splash-tick1.wav'),
  tick2: require('../assets/sounds/splash-tick2.wav'),
  tick3: require('../assets/sounds/splash-tick3.wav'),
  shimmer: require('../assets/sounds/splash-shimmer.wav'),
  cheer: require('../assets/sounds/splash-cheer.wav'),
  whoosh: require('../assets/sounds/splash-whoosh.wav'),
  logo: require('../assets/sounds/splash-logo.wav'),
};
const VOLUME = { rise: 0.4, step: 0.5, tick1: 0.4, tick2: 0.4, tick3: 0.4, shimmer: 0.38, cheer: 0.45, whoosh: 0.35, logo: 0.5 };

export function useSplashSounds() {
  const players = {
    rise: useAudioPlayer(SRC.rise),
    stepA: useAudioPlayer(SRC.step1),
    stepB: useAudioPlayer(SRC.step2),
    tick1: useAudioPlayer(SRC.tick1),
    tick2: useAudioPlayer(SRC.tick2),
    tick3: useAudioPlayer(SRC.tick3),
    shimmer: useAudioPlayer(SRC.shimmer),
    cheer: useAudioPlayer(SRC.cheer),
    whoosh: useAudioPlayer(SRC.whoosh),
    logo: useAudioPlayer(SRC.logo),
  };
  const ref = useRef(players); ref.current = players;
  const stepFlip = useRef(false);

  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
    // Warm up every player silently so the first real play starts instantly.
    const warm = Object.entries(ref.current).filter(([k]) => k !== 'rise');
    warm.forEach(([, p]) => { try { p.volume = 0; p.play(); } catch {} });
    const t = setTimeout(() => warm.forEach(([, p]) => { try { p.pause(); p.seekTo(0); } catch {} }), 120);
    return () => clearTimeout(t);
  }, []);

  const play = name => {
    try {
      let key = name;
      if (name === 'step') { stepFlip.current = !stepFlip.current; key = stepFlip.current ? 'stepA' : 'stepB'; }
      const p = ref.current[key];
      if (!p) return;
      p.volume = VOLUME[name] ?? 0.4;
      p.seekTo(0);
      p.play();
    } catch { /* sound is optional */ }
  };
  return play;
}
