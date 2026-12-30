import {render} from '@testing-library/react-native';
import React from 'react';
import {StyleSheet} from 'react-native';

import {IdentityFeedback, identityFeedback} from '../components/IdentityFeedback';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);

it.each([
  ['fresh', false, true, 'valid', '#5EE2AE'],
  ['reused_deleted', false, true, 'info', '#93C5FD'],
  ['reused_deleted', true, true, 'warning', '#FACC15'],
  ['active_user', true, false, 'invalid', '#FF8B93'],
] as const)('uses the correct status and text color for %s (blacklist %s)', (status, hasBlacklist, available, expected, color) => {
  const feedback = identityFeedback({status, hasBlacklist, available, message: 'Pesan server'});
  expect(feedback.status).toBe(expected);
  const screen = render(<IdentityFeedback feedback={feedback} />);
  expect(StyleSheet.flatten(screen.getByText('Pesan server').props.style).color).toBe(color);
});
