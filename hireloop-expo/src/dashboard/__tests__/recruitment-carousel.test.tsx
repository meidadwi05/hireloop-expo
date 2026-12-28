import {act, fireEvent, render} from '@testing-library/react-native';
import React from 'react';
import {Animated, AppState, PanResponder} from 'react-native';

import {RecruitmentCarousel} from '../components/RecruitmentCarousel';

jest.mock('expo-router', () => ({
  useFocusEffect: (callback: () => void) => jest.requireActual('react').useEffect(callback, [callback]),
}));

describe('RecruitmentCarousel', () => {
  it('menampilkan aset utuh dan menjaga ukuran titik aktif sama dengan titik lain', () => {
    const screen = render(<RecruitmentCarousel />);
    const frame = screen.getByTestId('recruitment-carousel');
    expect(frame).toHaveStyle({aspectRatio: 3});
    expect(screen.queryByText(/Rekrutmen di HireLoop/)).toBeNull();
    const dots = screen.getAllByTestId('carousel-dot');
    expect(dots).toHaveLength(4);
    expect(frame).not.toContainElement(dots[0]);
    expect(dots[0]).toHaveStyle({backgroundColor: '#9CA3AF'});
    fireEvent.press(screen.getAllByRole('button')[1]);
    expect(dots[0]).toHaveStyle({borderWidth: 1, borderColor: '#9CA3AF', backgroundColor: 'transparent'});
    expect(dots[1]).toHaveStyle({backgroundColor: '#9CA3AF'});
    dots.forEach(dot => expect(dot).toHaveStyle({width: 7, height: 7}));
  });

  const original = AppState.currentState;
  beforeEach(() => {
    jest.useFakeTimers();
    const timing = Animated.timing;
    jest.spyOn(Animated, 'timing').mockImplementation((value, config) => timing(value, {...config, useNativeDriver: false}));
    AppState.currentState = 'active';
  });
  afterEach(() => {
    AppState.currentState = original;
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('menampilkan empat indikator, berpindah setelah enam detik dan mengulang', () => {
    const screen = render(<RecruitmentCarousel />);
    const controls = screen.getAllByRole('button');
    expect(controls).toHaveLength(4);
    expect(controls[0].props.accessibilityState.selected).toBe(true);
    act(() => jest.advanceTimersByTime(6000));
    expect(controls[1].props.accessibilityState.selected).toBe(true);
    fireEvent.press(controls[3]);
    expect(controls[3].props.accessibilityState.selected).toBe(true);
    act(() => jest.advanceTimersByTime(6000));
    expect(controls[0].props.accessibilityState.selected).toBe(true);
  });

  it('mengabaikan scroll vertikal dan mengganti satu slide per swipe horizontal', () => {
    const create = jest.spyOn(PanResponder, 'create');
    const screen = render(<RecruitmentCarousel />);
    const handlers = create.mock.calls[0][0];
    const release = (dx: number, dy: number) => act(() => {
      handlers.onPanResponderRelease?.({} as never, {dx, dy} as never);
    });
    const selected = () => screen.getAllByRole('button').findIndex(button => button.props.accessibilityState.selected);
    release(-60, 120);
    release(-30, 0);
    expect(selected()).toBe(0);
    release(80, 5);
    expect(selected()).toBe(3);
    release(-80, 5);
    expect(selected()).toBe(0);
  });

  it('menjeda autoplay selama sentuhan', () => {
    const screen = render(<RecruitmentCarousel />);
    const frame = screen.getByTestId('recruitment-carousel');
    act(() => frame.props.onTouchStart());
    act(() => jest.advanceTimersByTime(7000));
    expect(screen.getAllByRole('button')[0].props.accessibilityState.selected).toBe(true);
    act(() => frame.props.onTouchEnd());
    act(() => jest.advanceTimersByTime(6000));
    expect(screen.getAllByRole('button')[1].props.accessibilityState.selected).toBe(true);
  });
});
