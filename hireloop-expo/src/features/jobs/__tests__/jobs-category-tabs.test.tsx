import {fireEvent, render} from '@testing-library/react-native';
import React, {useState} from 'react';
import {StyleSheet} from 'react-native';

import {JobsCategoryTabs} from '../components/JobsCategoryTabs';
import type {CandidateJobQuery} from '../jobs.types';

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({children, testID}: {children: React.ReactNode; testID?: string}) => {
    const react = jest.requireActual('react') as typeof React;
    const {View: MockView} = jest.requireActual('react-native') as typeof import('react-native');
    return react.createElement(MockView, {testID}, children);
  },
}));

type Priority = NonNullable<CandidateJobQuery['priority']>;

function ControlledTabs({onChange}: {onChange: (value: Priority) => void}) {
  const [value, setValue] = useState<Priority>('all');
  return (
    <JobsCategoryTabs
      value={value}
      onChange={nextValue => {
        onChange(nextValue);
        setValue(nextValue);
      }}
    />
  );
}

describe('JobsCategoryTabs', () => {
  it('mempertahankan kedua tombol ketika tab aktif berganti', () => {
    const onChange = jest.fn();
    const screen = render(<ControlledTabs onChange={onChange} />);
    const allTab = () => screen.getByTestId('jobs-category-tab-all');
    const highTab = () => screen.getByTestId('jobs-category-tab-high');

    expect(allTab().props.accessibilityState).toEqual({selected: true});
    expect(highTab().props.accessibilityState).toEqual({selected: false});
    expect(screen.getByText('Semua Lowongan')).toBeTruthy();
    expect(screen.getByText('Dibutuhkan Segera')).toBeTruthy();

    fireEvent.press(highTab());

    expect(allTab()).toBeTruthy();
    expect(highTab()).toBeTruthy();
    expect(screen.getByText('Semua Lowongan')).toBeTruthy();
    expect(screen.getByText('Dibutuhkan Segera')).toBeTruthy();
    expect(allTab().props.accessibilityState).toEqual({selected: false});
    expect(highTab().props.accessibilityState).toEqual({selected: true});

    fireEvent.press(allTab());

    expect(allTab().props.accessibilityState).toEqual({selected: true});
    expect(highTab().props.accessibilityState).toEqual({selected: false});
    expect(onChange).toHaveBeenNthCalledWith(1, 'high');
    expect(onChange).toHaveBeenNthCalledWith(2, 'all');
  });

  it('menggunakan dua kolom fleksibel dengan fallback visual pada tombol aktif', () => {
    const screen = render(<JobsCategoryTabs value="high" onChange={jest.fn()} />);
    const rowStyle = StyleSheet.flatten(screen.getByTestId('jobs-category-tabs').props.style);
    const allStyle = StyleSheet.flatten(screen.getByTestId('jobs-category-tab-all').props.style);
    const highStyle = StyleSheet.flatten(screen.getByTestId('jobs-category-tab-high').props.style);

    expect(rowStyle).toMatchObject({width: '100%', flexDirection: 'row'});
    expect(allStyle).toMatchObject({flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0});
    expect(highStyle).toMatchObject({flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0, backgroundColor: '#0051FD'});
  });
});
