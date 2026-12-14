import crypto from 'crypto';
import { signGuestToken, verifyGuestToken } from '../guestAuth';

describe('Guest Token Security & Verification', () => {
  const validGuestId = '550e8400-e29b-41d4-a716-446655440000';

  it('PASS: Signs and verifies a valid guest UUID token', () => {
    const token = signGuestToken(validGuestId, 3600);
    const verified = verifyGuestToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.guestId).toBe(validGuestId);
    expect(verified?.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it('PASS: Rejects tampered payload', () => {
    const token = signGuestToken(validGuestId, 3600);
    const [, sig] = token.split('.');
    const forgedPayload = Buffer.from(
      JSON.stringify({ guestId: '11111111-1111-4111-8111-111111111111', exp: Math.floor(Date.now() / 1000) + 3600 }),
      'utf8'
    ).toString('base64url');
    expect(verifyGuestToken(`${forgedPayload}.${sig}`)).toBeNull();
  });

  it('PASS: Rejects tampered signature', () => {
    const token = signGuestToken(validGuestId, 3600);
    const [payload] = token.split('.');
    const fakeSig = crypto.randomBytes(32).toString('base64url');
    expect(verifyGuestToken(`${payload}.${fakeSig}`)).toBeNull();
  });

  it('PASS: Rejects expired token', () => {
    const token = signGuestToken(validGuestId, -10);
    expect(verifyGuestToken(token)).toBeNull();
  });

  it('PASS: Rejects malformed or empty tokens', () => {
    expect(verifyGuestToken(null)).toBeNull();
    expect(verifyGuestToken(undefined)).toBeNull();
    expect(verifyGuestToken('')).toBeNull();
    expect(verifyGuestToken('not-a-valid-token')).toBeNull();
  });

  it('PASS: Rejects non-UUID guestId even if signed', () => {
    const token = signGuestToken('not-a-uuid', 3600);
    expect(verifyGuestToken(token)).toBeNull();
  });
});
