// components/GuideFace.js
// One pose per progress mood, shared by the dashboard Progress tab and the OJT
// Progress screen so the same student data can never show two different faces.
// The face crossfades when the mood changes instead of popping.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { useReducedMotion } from './Motion';

const FACES = {
  graduate: require('../assets/pathway-guide-graduate.png'),
  happy: require('../assets/pathway-guide-progress.png'),
  focused: require('../assets/pathway-guide-books.png'),
  worried: require('../assets/pathway-guide-worried.png'),
};

export default function GuideFace({ mood, style, resizeMode = 'contain' }) {
  const reduced = useReducedMotion();
  const opacity = useRef(new Animated.Value(1)).current;
  const [shown, setShown] = useState(mood);

  useEffect(() => {
    if (mood === shown) {
      if (reduced) { opacity.setValue(1); return undefined; }
      const fadeIn = Animated.timing(opacity, { toValue: 1, duration: 150, easing: Easing.out(Easing.cubic), useNativeDriver: true });
      fadeIn.start();
      return () => fadeIn.stop();
    }
    if (reduced) { setShown(mood); return undefined; }
    const fadeOut = Animated.timing(opacity, { toValue: 0, duration: 90, easing: Easing.out(Easing.quad), useNativeDriver: true });
    fadeOut.start(({ finished }) => { if (finished) setShown(mood); });
    return () => fadeOut.stop();
  }, [mood, shown, reduced, opacity]);

  return <Animated.Image source={FACES[shown] || FACES.happy} style={[style, { opacity }]} resizeMode={resizeMode} accessible={false} />;
}
