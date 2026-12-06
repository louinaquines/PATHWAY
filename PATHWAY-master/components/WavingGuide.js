// components/WavingGuide.js
// The waving student: a 35-frame sprite sheet (5 x 7, 12 fps, loops frames 4-26) cut from a generated clip.
// Frames are 600 x 342 px (3x for a ~200dp slot) with 8px gaps, so neighbouring frames never bleed.
// Reduced motion: shows the first frame only.
import React, { useEffect, useState } from 'react';
import { Image, PixelRatio, View } from 'react-native';
import { useReducedMotion } from './Motion';

const SHEET = require('../assets/pathway-guide-wave-hd.webp'); // 3040 x 2450, 5 cols x 7 rows
const COLS = 5, ROWS = 7, FRAMES = 35, FPS = 12;
const FW = 600, FH = 342, GAP = 8;
// Loop window chosen by comparing every frame: frames 27/26/28 match 4/3/5 in pose AND in
// direction/speed of the hand, so the wave keeps its rhythm across the seam (the old 4-32
// window matched the pose but the hand was moving at a different speed, which read as a hitch).
// The last two frames are softly blended into the frames that come next to hide what is left.
const LOOP_START = 4, LOOP_END = 27, SHIFT = LOOP_END - LOOP_START;
const BLEND = { [LOOP_END - 2]: 0.33, [LOOP_END - 1]: 0.66 };

function Frame({ index, s, opacity = 1 }) {
  const col = index % COLS, row = Math.floor(index / COLS);
  const x = PixelRatio.roundToNearestPixel(col * (FW + GAP) * s);
  const y = PixelRatio.roundToNearestPixel(row * (FH + GAP) * s);
  return <Image source={SHEET} fadeDuration={0}
    style={{ position: 'absolute', opacity, left: -x, top: -y, width: COLS * (FW + GAP) * s, height: ROWS * (FH + GAP) * s }} />;
}

export default function WavingGuide({ width = 200, style }) {
  const reducedMotion = useReducedMotion();
  const [frame, setFrame] = useState(LOOP_START);
  const s = width / FW;                                   // dp per sheet pixel
  const height = PixelRatio.roundToNearestPixel(FH * s);

  useEffect(() => {
    setFrame(LOOP_START);
    if (reducedMotion) return undefined;
    const id = setInterval(() => setFrame(f => (f + 1 >= LOOP_END ? LOOP_START : f + 1)), 1000 / FPS);
    return () => clearInterval(id);
  }, [reducedMotion]);

  const blend = BLEND[frame];
  return (
    <View style={[{ width, height, overflow: 'hidden' }, style]} pointerEvents="none" accessible={false}>
      <Frame index={frame} s={s} />
      {blend ? <View style={{ position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden' }}><Frame index={frame - SHIFT} s={s} opacity={blend} /></View> : null}
    </View>
  );
}
