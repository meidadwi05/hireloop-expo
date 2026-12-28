import {useFocusEffect} from 'expo-router';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AccessibilityInfo, Animated, AppState, Image, PanResponder, Pressable, StyleSheet, View} from 'react-native';

import {recruitmentSlides} from '../recruitment-carousel.data';

const count = recruitmentSlides.length;
const wrap = (index: number) => (index + count) % count;

export function RecruitmentCarousel() {
  const [index, setIndex] = useState(0);
  const [touching, setTouching] = useState(false);
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [reduceMotion, setReduceMotion] = useState(false);
  const previous = useRef(0);
  const layers = useMemo(() => recruitmentSlides.map((_, i) => ({
    opacity: new Animated.Value(i === 0 ? 1 : 0),
    translateX: new Animated.Value(0),
  })), []);

  useEffect(() => {
    const state = AppState.addEventListener('change', value => setActive(value === 'active'));
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    return () => {
      state.remove();
      motion.remove();
    };
  }, []);

  useFocusEffect(useCallback(() => {
    if (!active || touching || reduceMotion) return;
    const timer = setTimeout(() => setIndex(wrap(index + 1)), 6000);
    return () => clearTimeout(timer);
  }, [active, index, touching, reduceMotion]));

  useEffect(() => {
    const from = previous.current;
    previous.current = index;
    const offset = wrap(from + 1) === index ? 48 : -48;
    layers.forEach((layer, i) => {
      layer.opacity.setValue(i === from ? 1 : 0);
      layer.translateX.setValue(i === index ? offset : 0);
    });
    if (reduceMotion || from === index) {
      layers[from].opacity.setValue(0);
      layers[index].opacity.setValue(1);
      layers[index].translateX.setValue(0);
      return;
    }
    const animate = (value: Animated.Value, toValue: number) =>
      Animated.timing(value, {toValue, duration: 300, useNativeDriver: true});
    const animation = Animated.parallel([
      animate(layers[from].opacity, 0),
      animate(layers[from].translateX, -offset),
      animate(layers[index].opacity, 1),
      animate(layers[index].translateX, 0),
    ]);
    animation.start();
    return () => animation.stop();
  }, [index, layers, reduceMotion]);

  const swipe = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, {dx, dy}) => Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy),
    onPanResponderGrant: () => setTouching(true),
    onPanResponderTerminate: () => setTouching(false),
    onPanResponderRelease: (_, {dx, dy}) => {
      setTouching(false);
      if (Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy)) {
        setIndex(current => wrap(current + (dx < 0 ? 1 : -1)));
      }
    },
  }), []);

  return (
    <View>
      <View
        {...swipe.panHandlers}
        testID="recruitment-carousel"
        style={styles.frame}
        onTouchStart={() => setTouching(true)}
        onTouchEnd={() => setTouching(false)}
        onTouchCancel={() => setTouching(false)}
      >
        {recruitmentSlides.map((slide, i) => (
          <Animated.View
            key={slide.label}
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, {opacity: layers[i].opacity, transform: [{translateX: layers[i].translateX}]}]}
          >
            <Image source={slide.image} accessible={false} resizeMode="contain" fadeDuration={0} style={styles.image} />
          </Animated.View>
        ))}
      </View>
      <View style={styles.controls}>
        {recruitmentSlides.map((slide, i) => (
          <Pressable
            key={slide.label}
            accessibilityRole="button"
            accessibilityLabel={'Banner ' + (i + 1) + ' dari ' + count + '. ' + slide.label}
            accessibilityState={{selected: index === i}}
            onPress={() => setIndex(i)}
            style={styles.target}
          >
            <View testID="carousel-dot" style={[styles.dot, i === index && styles.selected]} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {width: '100%', aspectRatio: 3, overflow: 'hidden', borderRadius: 14, backgroundColor: '#00554C', touchAction: 'pan-y'},
  image: {width: '100%', height: '100%'},
  controls: {alignSelf: 'center', flexDirection: 'row'},
  target: {width: 14, height: 24, alignItems: 'center', justifyContent: 'center'},
  dot: {width: 7, height: 7, borderRadius: 4, borderWidth: 1, borderColor: '#9CA3AF', backgroundColor: 'transparent'},
  selected: {backgroundColor: '#9CA3AF'},
});
