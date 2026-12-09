import React, {type ReactNode, useCallback, useState} from 'react';
import {type LayoutChangeEvent, ScrollView, StyleSheet} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';

import type {IntroSlide} from '../intro.types';

type ResponsiveContainerProps = {
  children: ReactNode;
  pageWidth: number;
  theme: IntroSlide['theme'];
  testID: string;
};

export function ResponsiveContainer({children, pageWidth, theme, testID}: ResponsiveContainerProps) {
  const [viewportHeight, setViewportHeight] = useState(0);
  const [contentHeight, setContentHeight] = useState(0);
  const scrollEnabled = viewportHeight > 0 && contentHeight > viewportHeight + 1;

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const nextHeight = event.nativeEvent.layout.height;
    setViewportHeight(current => Math.abs(current - nextHeight) < 1 ? current : nextHeight);
  }, []);

  const handleContentSizeChange = useCallback((_width: number, nextHeight: number) => {
    setContentHeight(current => Math.abs(current - nextHeight) < 1 ? current : nextHeight);
  }, []);

  return (
    <SafeAreaView
      edges={['top', 'right', 'bottom', 'left']}
      style={[styles.container, {backgroundColor: theme === 'light' ? '#FFFFFF' : '#050D49', width: pageWidth}]}
      testID={testID}
    >
      <ScrollView
        alwaysBounceVertical={false}
        bounces={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled={scrollEnabled}
        onContentSizeChange={handleContentSizeChange}
        onLayout={handleLayout}
        scrollEnabled={scrollEnabled}
        showsVerticalScrollIndicator={false}
        testID="intro-vertical-scroll"
      >
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {flex: 1, overflow: 'hidden'},
  scrollContent: {flexGrow: 1},
});
