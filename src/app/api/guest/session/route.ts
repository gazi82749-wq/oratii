import { NextRequest, NextResponse } from 'next/server';
import { getServiceSupabase, supabase } from '@/lib/supabaseClient';
import {
  GUEST_COOKIE_NAME,
  attachGuestCookie,
  clearGuestCookie,
  resolveOrCreateGuest,
  verifyGuestToken,
} from '@/lib/guestAuth';

export const dynamic = 'force-dynamic';

/**
 * GET /api/guest/session
 * Returns the authenticated learner if signed in, or resolves/creates
 * a secure HTTP-only anonymous guest identity.
 */
export async function GET(req: NextRequest) {
  try {
    // Check if an authenticated Supabase user is present
    const authHeader = req.headers.get('authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7).trim();
      const { data: { user } } = await supabase.auth.getUser(token);
      if (user) {
        return NextResponse.json({
          authenticated: true,
          isGuest: false,
          userId: user.id,
        });
      }
    }

    const guest = await resolveOrCreateGuest(req);
    const res = NextResponse.json({
      authenticated: false,
      isGuest: true,
      isNew: guest.isNew,
      guest: {
        id: guest.guestId,
        displayName: guest.profile?.display_name || 'Guest Learner',
        totalXp: guest.profile?.total_xp || 0,
        currentStreak: guest.profile?.current_streak || 0,
        level: guest.profile?.level || 1,
        createdAt: guest.profile?.created_at || new Date().toISOString(),
      },
    });

    if (guest.isNew || !req.cookies.get(GUEST_COOKIE_NAME)?.value) {
      attachGuestCookie(res, guest.token);
    }

    return res;
  } catch (error: any) {
    console.error('[Guest Session GET] Error:', error?.message || error);
    return NextResponse.json(
      { error: 'Failed to initialize guest session' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/guest/session
 * Permanently deletes the verified anonymous guest profile and all associated
 * guest session records from Supabase, then clears the HTTP-only guest cookie.
 */
export async function DELETE(req: NextRequest) {
  try {
    const token = req.cookies.get(GUEST_COOKIE_NAME)?.value;
    const verified = verifyGuestToken(token);

    if (verified) {
      const db = getServiceSupabase();
      // Cascade delete removes guest_sessions via FK ON DELETE CASCADE
      await db.from('guest_sessions').delete().eq('guest_id', verified.guestId);
      await db.from('guest_profiles').delete().eq('id', verified.guestId);
    }

    const res = NextResponse.json({ success: true, deleted: true });
    clearGuestCookie(res);
    return res;
  } catch (error: any) {
    console.error('[Guest Session DELETE] Error:', error?.message || error);
    return NextResponse.json(
      { error: 'Failed to delete guest profile' },
      { status: 500 }
    );
  }
}
