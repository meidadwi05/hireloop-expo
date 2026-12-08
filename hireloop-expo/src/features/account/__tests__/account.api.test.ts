import {httpClient} from '../../../core/api/http-client';
import {accountApi} from '../api/account.api';

jest.mock('../../../core/api/http-client', () => ({
  httpClient: {post: jest.fn()},
}));

describe('accountApi.changePassword', () => {
  it('uses the authenticated backend contract without changing its payload', async () => {
    jest.mocked(httpClient.post).mockResolvedValue({data: {success: true}});

    await accountApi.changePassword({
      current_password: 'CurrentPassword1!',
      new_password: 'NewHireloop1!',
      new_password_confirmation: 'NewHireloop1!',
    });

    expect(httpClient.post).toHaveBeenCalledWith('/account/change-password', {
      current_password: 'CurrentPassword1!',
      new_password: 'NewHireloop1!',
      new_password_confirmation: 'NewHireloop1!',
    });
  });
});
