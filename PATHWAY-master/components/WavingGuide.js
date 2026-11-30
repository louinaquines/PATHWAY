// components/WavingGuide.js
// The waving student: a 35-frame sprite sheet (5 x 7, 12 fps, loops) cut from a generated clip.
// Frames are 600 x 342 px (3x for a ~200dp slot) with 8px gaps, so neighbouring frames never bleed.
// Reduced motion: shows the first frame only.
import React, { useEffect, useState } from 'react';
import { Image, PixelRatio, View } from 'react-native';
import { useReducedMotion } from './Motion';

const SHEET = require('../assets/pathway-guide-wave-hd.webp'); // 3040 x 2450, 5 cols x 7 rows
const COLS = 5, ROWS = 7, FRAMES = 35, FPS = 12;
const FW = 600, FH = 342, GAP = 8;

export default function WavingGuide({ width = 200, style }) {
  const reducedMotion = useReducedMotion();
  const [frame, setFrame] = useState(0);
  const s = width / FW;                                   // dp per sheet pixel
  const height = PixelRatio.roundToNearestPixel(FH * s);

  useEffect(() => {
    if (reducedMotion) { setFrame(0); return undefined; }
    const id = setInterval(() => setFrame(f => (f + 1) % FRAMES), 1000 / FPS);
    return () => clearInterval(id);
  }, [reducedMotion]);

  const col = frame % COLS, row = Math.floor(frame / COLS);
  const x = PixelRatio.roundToNearestPixel(col * (FW + GAP) * s);
  const y = PixelRatio.roundToNearestPixel(row * (FH + GAP) * s);
  return (
    <View style={[{ width, height, overflow: 'hidden' }, style]} pointerEvents="none" accessible={false}>
      <Image
        source={SHEET}
        fadeDuration={0}
        style={{ position: 'absolute', left: -x, top: -y, width: COLS * (FW + GAP) * s, height: ROWS * (FH + GAP) * s }}
      />
    </View>
  );
}
