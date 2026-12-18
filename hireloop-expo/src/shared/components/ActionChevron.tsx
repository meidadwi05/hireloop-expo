import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import {StyleSheet} from 'react-native';

export function ActionChevron({color, size}: {color: string; size: number}) {
  return (
    <Ionicons
      name="chevron-forward"
      color={color}
      size={size}
      style={[styles.icon, {lineHeight: size}]}
    />
  );
}

const styles = StyleSheet.create({
  // Align the Ionicons glyph with the visual center of Plus Jakarta Sans.
  icon: {includeFontPadding: false, textAlignVertical: 'center', transform: [{translateY: 1}]},
});
