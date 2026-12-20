import { describe, expect, it } from 'vitest';
import { ApiError } from '../../api/errors';
import { describeManagementError, parseSessions } from './signInManagementApi';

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

describe('parseSessions', () => {
  it('keeps only the fields the list shows and treats unknown statuses as expired', () => {
    const rows = parseSessions({
      sessions: [
        { id: 'a', status: 'ACTIVE', clientLabel: 'Chrome on Linux', signedInAt: 't', token: 'x' },
        { id: 'b', status: 'WEIRD', remembered: true },
        'nope',
      ],
    });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({
      id: 'a',
      status: 'ACTIVE',
      clientLabel: 'Chrome on Linux',
      signedInAt: 't',
      lastActiveAt: null,
      remembered: false,
    });
    expect(rows[1].status).toBe('EXPIRED');
    expect(rows[1].remembered).toBe(true);
  });

  it('answers an empty list for a malformed body', () => {
    expect(parseSessions(null)).toEqual([]);
    expect(parseSessions({ sessions: 'x' })).toEqual([]);
  });
});
