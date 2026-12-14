import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getServiceSupabase } from './supabaseClient';

export const GUEST_COOKIE_NAME = 'oratii_guest_token';
const GUEST_TOKEN_TTL_SECONDS = 60 * 60 * 24 * 90; // 90 days

export interface GuestTokenPayload {
  guestId: string;
  exp: number;
}

export interface GuestProfile {
  id: string;
  display_name: string;
  total_xp: number;
  current_streak: number;
  level: number;
  created_at: string;
  last_active_at: string;
}

function getSigningSecret(): string {
  const secret =
    process.env.GUEST_TOKEN_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXTAUTH_SECRET;

  if (secret && secret.length >= 16) {
    return secret;
  }

  // Deterministic development-only fallback when no server secret is configured locally
  if (process.env.NODE_ENV !== 'production') {
    return 'oratii-dev-guest-signing-secret-local-only';
  }

  throw new Error('Server guest signing secret is not configured.');
}

/**
 * Signs a guest payload using HMAC-SHA256.
 * Format: <base64url(payload)>.<base64url(hmac)>
 */
export function signGuestToken(guestId: string, ttlSeconds: number = GUEST_TOKEN_TTL_SECONDS): string {
  const payload: GuestTokenPayload = {
    guestId,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encodedPayload)
    .digest('base64url');
  return `${encodedPayload}.${signature}`;
}

/**
 * Verifies an HMAC-SHA256 guest token using constant-time comparison.
 * Returns null if malformed, tampered, or expired.
 */
export function verifyGuestToken(token: string | undefined | null): GuestTokenPayload | null {
  if (!token || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encodedPayload, providedSig] = parts;
  if (!encodedPayload || !providedSig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getSigningSecret())
      .update(encodedPayload)
      .digest('base64url');

    const providedBuf = Buffer.from(providedSig, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (providedBuf.length !== expectedBuf.length) return null;
    if (!crypto.timingSafeEqual(providedBuf, expectedBuf)) return null;

    const decoded = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as GuestTokenPayload;
    if (!decoded?.guestId || typeof decoded.guestId !== 'string') return null;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) return null;

    // Validate UUID v4 format
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuidRegex.test(decoded.guestId)) return null;

    return decoded;
  } catch {
    return null;
  }
}

export function attachGuestCookie(res: NextResponse, token: string): void {
  res.cookies.set(GUEST_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: GUEST_TOKEN_TTL_SECONDS,
  });
}

export function clearGuestCookie(res: NextResponse): void {
  res.cookies.set(GUEST_COOKIE_NAME, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

/**
 * Resolves an existing verified guest from the HTTP-only cookie,
 * or creates a new cryptographically random guest profile in Supabase.
 * Never trusts frontend-supplied guest IDs.
 */
export async function resolveOrCreateGuest(req: NextRequest): Promise<{
  guestId: string;
  token: string;
  isNew: boolean;
  profile: GuestProfile | null;
}> {
  const existingCookie = req.cookies.get(GUEST_COOKIE_NAME)?.value;
  const verified = verifyGuestToken(existingCookie);
  const db = getServiceSupabase();

  if (verified) {
    try {
      const { data: existingProfile } = await db
        .from('guest_profiles')
        .select('*')
        .eq('id', verified.guestId)
        .maybeSingle();

      if (existingProfile) {
        // Touch last_active_at asynchronously (non-blocking)
        db.from('guest_profiles')
          .update({ last_active_at: new Date().toISOString() })
          .eq('id', verified.guestId)
          .then(() => {}, () => {});

        return {
          guestId: verified.guestId,
          token: existingCookie!,
          isNew: false,
          profile: existingProfile as GuestProfile,
        };
      }
    } catch (err) {
      console.warn('[GuestAuth] Lookup failed, falling back to token identity:', err);
      return {
        guestId: verified.guestId,
        token: existingCookie!,
        isNew: false,
        profile: null,
      };
    }
  }

  // First visit (or expired/missing profile): create a fresh cryptographically random UUID
  const newGuestId = crypto.randomUUID();
  const newToken = signGuestToken(newGuestId);
  const nowIso = new Date().toISOString();

  let createdProfile: GuestProfile | null = {
    id: newGuestId,
    display_name: 'Guest Learner',
    total_xp: 0,
    current_streak: 0,
    level: 1,
    created_at: nowIso,
    last_active_at: nowIso,
  };

  try {
    const { data, error } = await db
      .from('guest_profiles')
      .insert({
        id: newGuestId,
        display_name: 'Guest Learner',
        total_xp: 0,
        current_streak: 0,
        level: 1,
        created_at: nowIso,
        last_active_at: nowIso,
      })
      .select()
      .single();

    if (!error && data) {
      createdProfile = data as GuestProfile;
    }
  } catch (err) {
    console.warn('[GuestAuth] Could not persist guest_profiles row (table may not be migrated yet):', err);
  }

  return {
    guestId: newGuestId,
    token: newToken,
    isNew: true,
    profile: createdProfile,
  };
}
