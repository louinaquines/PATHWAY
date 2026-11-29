// components/GhostIcon.js
// One giant, very pale outline of what a card is about, cut off at the bottom-right corner.
import React from 'react';
import { StyleSheet, View } from 'react-native';

export default function GhostIcon({ Icon, color = '#E3EDFC', size = 120 }) {
  if (!Icon) return null;
  return <View pointerEvents="none" accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={[styles.wrap, { right: -size * 0.18, bottom: -size * 0.22 }]}>
    <Icon size={size} color={color} />
  </View>;
}

const styles = StyleSheet.create({ wrap: { position: 'absolute', transform: [{ rotate: '-12deg' }] } });
