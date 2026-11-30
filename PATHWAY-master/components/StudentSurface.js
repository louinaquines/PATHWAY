import React, { useEffect, useId, useMemo, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Stop, Rect, Path } from 'react-native-svg';
const styles = { surfaceArtwork: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, overflow: 'hidden' } };

// Vector washes stay sharp on native and web without baking text/data into a screenshot.
export default function StudentSurface({ tone = 'blue', waves = false, ambient = false, pattern = null }) {
  const id = `home-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const colors = tone === 'welcome' ? ['#EAF4FF', '#D8E9FF']
    // 60-30-10: decorative tints stay neutral; colour is reserved for blue (30%) and gold (10%).
    : ['mint', 'gold', 'peach'].includes(tone) ? ['#FFFFFF', '#F6F9FF']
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
    {pattern === 'logbook' ? <LogbookPattern /> : pattern === 'progress' ? <ProgressPattern /> : pattern === 'settings' ? <SettingsPattern /> : waves && <PaperLayers tone={tone} />}
  </View>;
}

// Paper cut-outs: three flat curved layers in the bottom-right corner, one warm.
function PaperLayers({ tone }) {
  const cool = ['#E1ECFE', '#C7DBFA'];
  return <View style={styles.surfaceArtwork}>
    <Svg width="100%" height="100%" viewBox="0 0 300 200" preserveAspectRatio="xMaxYMax slice">
      <Path d="M300 40 C252 48 232 98 196 120 C160 142 138 160 122 200 L300 200 Z" fill={cool[0]} />
      <Path d="M300 92 C262 98 248 132 222 150 C200 165 186 176 176 200 L300 200 Z" fill={cool[1]} />
      <Path d="M300 146 C278 150 266 168 252 180 C242 188 236 194 232 200 L300 200 Z" fill="#FCE7A6" opacity={0.9} />
    </Svg>
  </View>;
}

// Logs: ruled logbook paper, a day grid (today in gold), a clock and a tick.
function LogbookPattern() {
  const dots = [[190,60],[214,60],[238,60],[190,92],[214,92],[238,92],[190,124],[214,124]];
  return <View style={styles.surfaceArtwork}>
    <Svg width="100%" height="100%" viewBox="0 0 360 170" preserveAspectRatio="xMaxYMax slice">
      <Path d="M0 44H360M0 76H360M0 108H360M0 140H360" stroke="#DCE8FB" strokeWidth="1.5" />
      <Path d="M150 0V170" stroke="#F6D58A" strokeWidth="1.5" />
      {dots.map(([x, y]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r="3" fill="#DCE8FB" />)}
      <Circle cx="238" cy="124" r="5" fill="#F6D58A" />
      <Circle cx="305" cy="72" r="34" fill="#F4F8FF" stroke="#A9C8F5" strokeWidth="2.5" />
      <Path d="M305 50v22l14 9M286 136l6 6 12-13" stroke="#A9C8F5" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  </View>;
}

// Progress: rising steps over concentric rings, gold arc and arrow at the top.
function ProgressPattern() {
  return <View style={styles.surfaceArtwork}>
    <Svg width="100%" height="100%" viewBox="0 0 360 170" preserveAspectRatio="xMaxYMax slice">
      <Circle cx="360" cy="170" r="150" stroke="#E4EEFD" strokeWidth="14" fill="none" />
      <Circle cx="360" cy="170" r="115" stroke="#D3E3FB" strokeWidth="14" fill="none" />
      <Path d="M360 90A80 80 0 0 0 280 170" stroke="#F6D58A" strokeWidth="14" fill="none" strokeLinecap="round" />
      <Rect x="196" y="134" width="22" height="36" rx="5" fill="#DCE8FB" />
      <Rect x="224" y="114" width="22" height="56" rx="5" fill="#DCE8FB" />
      <Rect x="252" y="94" width="22" height="76" rx="5" fill="#DCE8FB" />
      <Rect x="280" y="70" width="22" height="100" rx="5" fill="#C7DBFA" />
      <Path d="M283 58l8-10 8 10" stroke="#E0B54A" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  </View>;
}

// Settings: a large gear with a gold centre and two small toggles beside it.
function SettingsPattern() {
  return <View style={styles.surfaceArtwork}>
    <Svg width="100%" height="100%" viewBox="0 0 360 170" preserveAspectRatio="xMaxYMid slice">
      <Path d="M290 8v18M290 144v18M206 85h18M356 85h18M231 26l13 13M336 131l13 13M349 26l-13 13M244 131l-13 13" stroke="#C7DBFA" strokeWidth="22" strokeLinecap="round" />
      <Circle cx="290" cy="85" r="56" fill="none" stroke="#C7DBFA" strokeWidth="22" />
      <Circle cx="290" cy="85" r="20" fill="#F6D58A" />
      <Rect x="120" y="50" width="56" height="22" rx="11" fill="#DCE8FB" />
      <Rect x="120" y="98" width="56" height="22" rx="11" fill="#DCE8FB" />
      <Circle cx="165" cy="61" r="7" fill="#A9C8F5" />
      <Circle cx="131" cy="109" r="7" fill="#FFFFFF" />
    </Svg>
  </View>;
}
