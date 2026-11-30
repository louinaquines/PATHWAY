// components/SplashSounds.js
// Soft UI sounds for the startup animation (own-made, ~64 KB total, bundled).
// Quiet volume, mixes with the user's music, silent when the phone's silent switch is on (iOS).
// If audio fails for any reason the animation simply plays without sound.
import { useEffect, useRef } from 'react';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';

const SRC = {
  rise: require('../assets/sounds/splash-rise.m4a'),
  step: require('../assets/sounds/splash-step.m4a'),
  tick1: require('../assets/sounds/splash-tick1.m4a'),
  tick2: require('../assets/sounds/splash-tick2.m4a'),
  tick3: require('../assets/sounds/splash-tick3.m4a'),
  shimmer: require('../assets/sounds/splash-shimmer.m4a'),
  cheer: require('../assets/sounds/splash-cheer.m4a'),
  whoosh: require('../assets/sounds/splash-whoosh.m4a'),
  logo: require('../assets/sounds/splash-logo.m4a'),
};
const VOLUME = { rise: 0.4, step: 0.32, tick1: 0.4, tick2: 0.4, tick3: 0.4, shimmer: 0.38, cheer: 0.45, whoosh: 0.35, logo: 0.5 };

export function useSplashSounds() {
  const players = {
    rise: useAudioPlayer(SRC.rise),
    stepA: useAudioPlayer(SRC.step),
    stepB: useAudioPlayer(SRC.step),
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
