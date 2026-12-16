import { describe, expect, it } from 'vitest';
import { ApiError } from '../../api/errors';
import { describeManagementError } from './signInManagementApi';

describe('describeManagementError', () => {
  it('explains the daily pause on taken usernames', () => {
    const error = new ApiError('unavailable', { status: 429, code: 'login_name_checks_paused' });
    expect(describeManagementError(error)).toMatch(/try again tomorrow/i);
  });

  it('does not claim nothing changed when the sign-in service fails', () => {
    const error = new ApiError('unavailable', { status: 503, code: 'child_identity_unavailable' });
    const text = describeManagementError(error);
    expect(text).not.toMatch(/nothing was changed/i);
    expect(text).toMatch(/signed out everywhere/i);
  });
});
