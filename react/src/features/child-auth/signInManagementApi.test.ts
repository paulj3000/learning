import { describe, expect, it } from 'vitest';
import { ApiError } from '../../api/errors';
import { describeManagementError, parseOverview, parseSessions } from './signInManagementApi';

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

describe('parseOverview consent', () => {
  it('is unavailable unless the server sends the approved text', () => {
    expect(parseOverview({ consent: { available: true, version: 'v1' } }).consent).toMatchObject({
      available: false,
      text: null,
      given: false,
    });
  });

  it('keeps the text, version and policy address from the server', () => {
    const { consent } = parseOverview({
      consent: {
        given: false,
        available: true,
        version: 'v1',
        renewalRequired: true,
        privacyPolicyUrl: 'https://example.org/p',
        text: { title: 'T', paragraphs: ['a', 3, 'b'], checkboxLabel: 'C' },
      },
    });
    expect(consent).toEqual({
      given: false,
      available: true,
      version: 'v1',
      renewalRequired: true,
      privacyPolicyUrl: 'https://example.org/p',
      text: { title: 'T', paragraphs: ['a', 'b'], checkboxLabel: 'C' },
    });
  });

  it('explains the two new consent errors', () => {
    const tick = new ApiError('unavailable', {
      status: 400,
      code: 'consent_acknowledgement_required',
    });
    const changed = new ApiError('unavailable', { status: 409, code: 'consent_version_changed' });
    expect(describeManagementError(tick)).toMatch(/tick the box/i);
    expect(describeManagementError(changed)).toMatch(/wording has changed/i);
  });
});
