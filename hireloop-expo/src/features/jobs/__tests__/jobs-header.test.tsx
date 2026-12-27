import {render} from '@testing-library/react-native';
import React from 'react';
import {StyleSheet} from 'react-native';

import {JobsHeader} from '../components/JobsHeader';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({top: 24, right: 0, bottom: 0, left: 0}),
}));

jest.mock('@expo/vector-icons/Ionicons', () => {
  const ReactModule = jest.requireActual<typeof import('react')>('react');
  const {View: MockView} = jest.requireActual<typeof import('react-native')>('react-native');

  return function MockIonicon(props: Record<string, unknown>) {
    return ReactModule.createElement(MockView, props);
  };
});

describe('JobsHeader', () => {
  it.each([320, 390, 430])('covers the header with right-aligned artwork at width %i', width => {
    const screen = render(<JobsHeader containerWidth={width} />);

    const header = screen.getByTestId('jobs-header-background');
    const artwork = screen.getByTestId('jobs-header-artwork');
    const content = screen.getByTestId('jobs-header-content');
    const backButton = screen.getByLabelText('Kembali ke Beranda');
    const headerStyle = StyleSheet.flatten(header.props.style);
    const artworkStyle = StyleSheet.flatten(artwork.props.style);
    const contentStyle = StyleSheet.flatten(content.props.style);
    const backButtonStyle = StyleSheet.flatten(backButton.props.style);

    expect(artwork.props.resizeMode).toBe('contain');
    expect(headerStyle.backgroundColor).toBe('#0044B9');
    const expectedHeight = Math.max(24 + 72, width * 1.4 * 416 / 1983);
    expect(headerStyle.height).toBeCloseTo(expectedHeight, 5);
    expect(contentStyle.paddingHorizontal).toBe(16);
    expect(artworkStyle.top).toBe(0);
    expect(artworkStyle.left + artworkStyle.width).toBeCloseTo(width, 5);
    expect(artworkStyle.width).toBeCloseTo(expectedHeight * 1983 / 416, 5);
    expect(artworkStyle.height).toBeCloseTo(expectedHeight, 5);
    expect(backButtonStyle.height).toBe(44);
    expect(backButtonStyle.width).toBe(44);
    expect(backButtonStyle.overflow).toBe('visible');
    expect(screen.queryByLabelText('Lowongan tersimpan')).toBeNull();
    expect(screen.queryByLabelText('Cari posisi, perusahaan, atau lokasi')).toBeNull();
  });
});
