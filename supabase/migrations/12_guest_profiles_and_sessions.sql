-- 12_guest_profiles_and_sessions.sql
-- Secure Anonymous Guest Identity & Session History Schema
-- Preserves all existing learner, trainer, and payment records.

-- 1. Anonymous Guest Profiles
CREATE TABLE IF NOT EXISTS public.guest_profiles (
  id UUID PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT 'Guest Learner',
  total_xp INTEGER NOT NULL DEFAULT 0,
  current_streak INTEGER NOT NULL DEFAULT 0,
  level INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Anonymous Guest Sessions
CREATE TABLE IF NOT EXISTS public.guest_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_id UUID NOT NULL REFERENCES public.guest_profiles(id) ON DELETE CASCADE,
  session_type TEXT NOT NULL DEFAULT 'speech',
  score NUMERIC DEFAULT 0,
  session_data JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_guest_profiles_last_active ON public.guest_profiles(last_active_at DESC);
CREATE INDEX IF NOT EXISTS idx_guest_sessions_guest_id ON public.guest_sessions(guest_id);
CREATE INDEX IF NOT EXISTS idx_guest_sessions_created_at ON public.guest_sessions(guest_id, created_at DESC);

-- 4. Strict Row Level Security (RLS)
-- All guest access is mediated by server-side API routes after HMAC-signed HTTP-only cookie verification.
-- Direct anon/client access is denied by default to prevent IDOR and unauthorized profile enumeration.
ALTER TABLE public.guest_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_sessions ENABLE ROW LEVEL SECURITY;

-- No public SELECT/INSERT/UPDATE/DELETE policies for anon or authenticated roles.
-- Server routes using SUPABASE_SERVICE_ROLE_KEY bypass RLS safely after verifying the signed guest token.
