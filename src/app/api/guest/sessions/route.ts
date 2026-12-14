import { NextRequest, NextResponse } from 'next/server';
import { getServiceSupabase } from '@/lib/supabaseClient';
import {
  GUEST_COOKIE_NAME,
  attachGuestCookie,
  resolveOrCreateGuest,
  verifyGuestToken,
} from '@/lib/guestAuth';

export const dynamic = 'force-dynamic';

/**
 * GET /api/guest/sessions
 * Retrieves practice sessions strictly scoped to the verified HTTP-only guest cookie.
 */
export async function GET(req: NextRequest) {
  try {
    const token = req.cookies.get(GUEST_COOKIE_NAME)?.value;
    const verified = verifyGuestToken(token);

    if (!verified) {
      return NextResponse.json({ sessions: [] });
    }

    const db = getServiceSupabase();
    const { data, error } = await db
      .from('guest_sessions')
      .select('id, session_type, score, session_data, created_at')
      .eq('guest_id', verified.guestId)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      console.warn('[Guest Sessions GET] Query notice:', error.message);
      return NextResponse.json({ sessions: [] });
    }

    return NextResponse.json({ sessions: data || [] });
  } catch (error: any) {
    console.error('[Guest Sessions GET] Error:', error?.message || error);
    return NextResponse.json({ sessions: [] });
  }
}

/**
 * POST /api/guest/sessions
 * Saves a practice session under the verified guest identity (never trusting client guestId).
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { sessionType = 'speech', score = 0, sessionData = {} } = body || {};

    const allowedTypes = ['speech', 'interview', 'challenge', 'presentation', 'viva'];
    const safeType = allowedTypes.includes(sessionType) ? sessionType : 'speech';
    const safeScore = Math.max(0, Math.min(100, Number(score) || 0));

    const guest = await resolveOrCreateGuest(req);
    const db = getServiceSupabase();

    const { data, error } = await db
      .from('guest_sessions')
      .insert({
        guest_id: guest.guestId,
        session_type: safeType,
        score: safeScore,
        session_data: sessionData && typeof sessionData === 'object' ? sessionData : {},
      })
      .select('id, session_type, score, created_at')
      .single();

    if (error) {
      console.warn('[Guest Sessions POST] Insert notice:', error.message);
      return NextResponse.json({ saved: false, localOnly: true });
    }

    // Increment guest XP lightly on server
    if (guest.profile) {
      const nextXp = (guest.profile.total_xp || 0) + 25;
      const nextLevel = Math.max(1, Math.floor(nextXp / 200) + 1);
      await db
        .from('guest_profiles')
        .update({
          total_xp: nextXp,
          level: nextLevel,
          last_active_at: new Date().toISOString(),
        })
        .eq('id', guest.guestId);
    }

    const res = NextResponse.json({ saved: true, session: data });
    if (guest.isNew || !req.cookies.get(GUEST_COOKIE_NAME)?.value) {
      attachGuestCookie(res, guest.token);
    }
    return res;
  } catch (error: any) {
    console.error('[Guest Sessions POST] Error:', error?.message || error);
    return NextResponse.json({ saved: false }, { status: 500 });
  }
}

/**
 * DELETE /api/guest/sessions?id=<sessionId>
 * Deletes a single session (or all sessions if no id provided) for the verified guest only.
 */
export async function DELETE(req: NextRequest) {
  try {
    const token = req.cookies.get(GUEST_COOKIE_NAME)?.value;
    const verified = verifyGuestToken(token);

    if (!verified) {
      return NextResponse.json({ error: 'No active guest session' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get('id');
    const db = getServiceSupabase();

    if (sessionId) {
      // Enforce guest_id ownership to prevent IDOR
      await db
        .from('guest_sessions')
        .delete()
        .eq('id', sessionId)
        .eq('guest_id', verified.guestId);
    } else {
      await db
        .from('guest_sessions')
        .delete()
        .eq('guest_id', verified.guestId);
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('[Guest Sessions DELETE] Error:', error?.message || error);
    return NextResponse.json({ error: 'Failed to delete guest sessions' }, { status: 500 });
  }
}
