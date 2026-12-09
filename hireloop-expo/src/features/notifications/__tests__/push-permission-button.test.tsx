import {render} from '@testing-library/react-native';
import React from 'react';

import {RecruitmentPushPermissionButton} from '../components/RecruitmentPushPermissionButton';

jest.mock('@expo/vector-icons/Ionicons', () => () => null);
jest.mock('../push-notifications', () => ({
  enableRecruitmentPush: jest.fn().mockResolvedValue(undefined),
  getRecruitmentPushStatus: jest.fn().mockReturnValue('registered'),
  subscribeToRecruitmentPushStatus: jest.fn(() => () => undefined),
}));

describe('RecruitmentPushPermissionButton', () => {
  it('does not render the active recruitment notification label after registration', () => {
    const screen = render(<RecruitmentPushPermissionButton />);

    expect(screen.queryByText('Notifikasi rekrutmen aktif')).toBeNull();
    expect(screen.toJSON()).toBeNull();
  });
});
