import {fireEvent, render} from '@testing-library/react-native';
import React from 'react';
import {StyleSheet} from 'react-native';
import {IdentityNotice, NikWarning} from '../../IdentityNotice';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);

it.each(['personal', 'edit', 'onboarding', 'apply'] as const)('shows the short bordered notice in %s', variant => {
  const screen = render(<IdentityNotice variant={variant} />);
  const box = StyleSheet.flatten(screen.getByTestId('identity-notice').props.style);
  expect(box).toMatchObject({borderWidth: 1, borderColor: '#BFDBFE', borderRadius: 12});
  const text = screen.getByText(/silah?kan lengkapi NIK dan unggah KTP apabila sudah tersedia/i);
  expect(StyleSheet.flatten(text.props.style)).toMatchObject({color: '#1E3A8A', fontSize: 12});
});

it('opens the identity editor from the profile notice', () => {
  const onEdit = jest.fn();
  const screen = render(<IdentityNotice variant="profile" onEdit={onEdit} />);
  expect(screen.getByText('Lengkapi Data NIK & KTP')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', {name: 'Lengkapi NIK / KTP'}));
  expect(onEdit).toHaveBeenCalledTimes(1);
});

it('distinguishes the permanent NIK warning from the information notice', () => {
  const screen = render(<NikWarning />);
  expect(StyleSheet.flatten(screen.getByText('Perhatian').props.style).color).toBe('#78350F');
});
