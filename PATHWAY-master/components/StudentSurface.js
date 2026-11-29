import React, { useEffect, useId, useMemo, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Stop, Rect, Path } from 'react-native-svg';
const styles = { surfaceArtwork: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' } };

// Vector washes stay sharp on native and web without baking text/data into a screenshot.
export default function StudentSurface({ tone = 'blue', waves = false, ambient = false }) {
  const id = `home-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const colors = tone === 'welcome' ? ['#EAF4FF', '#D8E9FF']
    : tone === 'mint' ? ['#FFFFFF', '#EAFBF3']
    : tone === 'gold' ? ['#FFFEFA', '#FFF8E9']
    : tone === 'peach' ? ['#FFFFFF', '#FFF2E4']
    : tone === 'page' ? ['#FFFFFF', '#F5F8FF'] : ['#FFFFFF', '#F1F6FF'];
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.surfaceArtwork}>
    <Svg width="100%" height="100%" viewBox="0 0 600 260" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={`${id}-wash`} x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0" stopColor={colors[0]} /><Stop offset="1" stopColor={colors[1]} /></LinearGradient>
        <RadialGradient id={`${id}-glow`} cx="15%" cy="25%" rx="80%" ry="90%"><Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.7" /><Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" /></RadialGradient>
        <LinearGradient id={`${id}-wave`} x1="0%" y1="0%" x2="100%" y2="70%"><Stop offset="0" stopColor="#DFEBFF" stopOpacity="0" /><Stop offset="1" stopColor="#DBE9FF" stopOpacity="0.55" /></LinearGradient>
        {ambient && <RadialGradient id={`${id}-ambient`} cx="82%" cy="48%" rx="66%" ry="49%"><Stop offset="0" stopColor="#CFE4FF" stopOpacity="0.65" /><Stop offset="0.55" stopColor="#E8F2FF" stopOpacity="0.35" /><Stop offset="1" stopColor="#E8F2FF" stopOpacity="0" /></RadialGradient>}
      </Defs>
      {ambient ? <Rect width="600" height="260" fill={`url(#${id}-ambient)`} /> : <>
        <Rect width="600" height="260" fill={`url(#${id}-wash)`} />
        <Rect width="600" height="260" fill={`url(#${id}-glow)`} />
      </>}
    </Svg>
    {waves && <PaperLayers tone={tone} />}
  </View>;
}

// Paper cut-outs: three flat curved layers in the bottom-right corner, one warm.
function PaperLayers({ tone }) {
  const cool = tone === 'mint' ? ['#E3F7EE', '#C7EEDC'] : tone === 'gold' || tone === 'peach' ? ['#FFF1DE', '#FCE0BC'] : ['#E1ECFE', '#C7DBFA'];
  return <View style={styles.surfaceArtwork}>
    <Svg width="100%" height="100%" viewBox="0 0 300 200" preserveAspectRatio="xMaxYMax slice">
      <Path d="M300 40 C252 48 232 98 196 120 C160 142 138 160 122 200 L300 200 Z" fill={cool[0]} />
      <Path d="M300 92 C262 98 248 132 222 150 C200 165 186 176 176 200 L300 200 Z" fill={cool[1]} />
      <Path d="M300 146 C278 150 266 168 252 180 C242 188 236 194 232 200 L300 200 Z" fill="#FFD9B8" opacity={0.85} />
    </Svg>
  </View>;
}
