// components/WavingGuide.js
// The waving student as a real animation: a 35-frame sprite sheet (7 x 5, 12 fps) cut from a
// generated clip. Waves twice when shown, then rests on the first frame. Reduced motion: still.
import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import { useReducedMotion } from './Motion';

const SHEET = require('../assets/pathway-guide-wave-sheet.png'); // 2100 x 855, frames 300 x 171
const COLS = 7, ROWS = 5, FRAMES = 35, FPS = 12, LOOPS = 2;
export const WAVE_RATIO = 300 / 171;

export default function WavingGuide({ width = 152, style, loops = LOOPS }) {
  const reducedMotion = useReducedMotion();
  const [frame, setFrame] = useState(0);
  const height = Math.round(width / WAVE_RATIO);

  useEffect(() => {
    if (reducedMotion) { setFrame(0); return undefined; }
    let n = 0;
    const total = FRAMES * loops;
    const id = setInterval(() => {
      n += 1;
      if (n >= total) { clearInterval(id); setFrame(0); return; }
      setFrame(n % FRAMES);
    }, 1000 / FPS);
    return () => clearInterval(id);
  }, [reducedMotion, loops]);

  const col = frame % COLS, row = Math.floor(frame / COLS);
  return (
    <View style={[{ width, height, overflow: 'hidden' }, style]} pointerEvents="none" accessible={false}>
      <Image
        source={SHEET}
        fadeDuration={0}
        style={{ width: width * COLS, height: height * ROWS, transform: [{ translateX: -col * width }, { translateY: -row * height }] }}
      />
    </View>
  );
}
