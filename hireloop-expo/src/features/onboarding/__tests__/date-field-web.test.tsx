import {fireEvent, render} from '@testing-library/react-native';
import React from 'react';
import {StyleSheet} from 'react-native';

import {DateField, isoToLocalDate} from '../components/DateField';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);

describe('DateField calendar', () => {
  it('menggunakan kalender custom putih dan menyimpan tanggal dalam format ISO', () => {
    const onChange = jest.fn();
    const screen = render(
      <DateField
        label="Mulai Pendidikan"
        value="2024-08-15"
        onChange={onChange}
        minimumDate={new Date(2020, 0, 1, 12)}
        maximumDate={new Date(2026, 9, 27, 12)}
      />,
    );

    fireEvent.press(screen.getByLabelText('Mulai Pendidikan. 15-08-2024'));

    expect(screen.getByTestId('date-picker-modal')).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByTestId('date-picker-card').props.style)).toMatchObject({
      backgroundColor: '#FFFFFF',
    });

    fireEvent.press(screen.getByTestId('date-picker-day-2024-08-17'));

    expect(onChange).toHaveBeenCalledWith('2024-08-17');
    expect(screen.queryByTestId('date-picker-modal')).toBeNull();
    expect(isoToLocalDate('2024-08-17')).toBeInstanceOf(Date);
  });

  it('menghormati batas minimum dan maksimum tanggal', () => {
    const onChange = jest.fn();
    const screen = render(
      <DateField
        label="Tanggal"
        value="2024-08-15"
        onChange={onChange}
        minimumDate={new Date(2024, 7, 10, 12)}
        maximumDate={new Date(2024, 7, 20, 12)}
      />,
    );

    fireEvent.press(screen.getByLabelText('Tanggal. 15-08-2024'));

    expect(screen.getByTestId('date-picker-day-2024-08-09').props.accessibilityState).toMatchObject({disabled: true});
    fireEvent.press(screen.getByTestId('date-picker-day-2024-08-09'));
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.press(screen.getByTestId('date-picker-day-2024-08-20'));
    expect(onChange).toHaveBeenCalledWith('2024-08-20');
  });

  it('dapat mengganti bulan dan tahun dari dropdown yang sama di semua platform', () => {
    const onChange = jest.fn();
    const screen = render(<DateField label="Tanggal Lahir" value="2024-08-15" onChange={onChange} />);

    fireEvent.press(screen.getByLabelText('Tanggal Lahir. 15-08-2024'));
    fireEvent.press(screen.getByTestId('date-picker-year-select'));
    fireEvent.press(screen.getByTestId('date-picker-year-option-2023'));
    fireEvent.press(screen.getByTestId('date-picker-month-select'));
    fireEvent.press(screen.getByTestId('date-picker-month-option-0'));
    fireEvent.press(screen.getByTestId('date-picker-day-2023-01-10'));

    expect(onChange).toHaveBeenCalledWith('2023-01-10');
  });
});
