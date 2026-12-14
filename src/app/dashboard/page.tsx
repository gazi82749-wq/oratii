'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Edit3,
  LogOut,
  Flame,
  X,
  ShieldAlert,
  BarChart2,
  Sparkles,
  ArrowRight,
  Tv,
  Mic,
  FileText,
  Award,
  CheckCircle2,
  TrendingUp,
  Clock,
  Zap,
  Play,
  Trophy,
  Star,
  ChevronRight,
  BookOpen,
  Briefcase,
  GraduationCap,
  KeyRound
} from 'lucide-react';
import { supabase } from '@/lib/supabaseClient';
import { getHistory, getStatistics, getProfile, saveProfile, getSettings, saveSettings } from '@/lib/storage';
import { getGamificationSummary } from '@/lib/gamification';
import { getChallengeState } from '@/lib/challenge';
import EmptyState from '@/components/EmptyState';
import DailyPracticeJourney from '@/components/DailyPracticeJourney';
import ReferralCard from '@/components/ReferralCard';
import NotificationPrompt from '@/components/NotificationPrompt';
import SetPasswordModal from '@/components/SetPasswordModal';
import Footer from '@/components/Footer';

function AnimatedNumber({ value, duration = 800 }: { value: number; duration?: number }) {
  const [display, setDisplay] = useState(0);
  const ref = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const num = parseInt(String(value)) || 0;
    if (num === 0) {
      setDisplay(0);
      return;
    }

    let start = 0;
    const step = (timestamp: number) => {
      if (!start) start = timestamp;
      const progress = Math.min((timestamp - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(eased * num));
      if (progress < 1) requestAnimationFrame(step);
    };

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        requestAnimationFrame(step);
        observer.disconnect();
      }
    }, { threshold: 0.3 });

    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, [value, duration]);

  return <span ref={ref}>{display}</span>;
}

function generateInsight(scoreTrend: number[], streak: number) {
  if (scoreTrend.length < 2) return "Complete your first speech coach analysis or voice mock interview to unlock AI coaching insights!";
  const latest = scoreTrend[scoreTrend.length - 1];
  const previous = scoreTrend[scoreTrend.length - 2];
  const average = scoreTrend.reduce((a, b) => a + b, 0) / scoreTrend.length;
  if (latest > previous + 5) return `Outstanding growth! Your vocal performance score jumped by +${latest - previous}%!`;
  if (streak >= 3) return `Keep your ${streak}-day speech practice streak alive!`;
  if (latest >= 90) return `Master tier performance! You scored ${latest}%, placing you in the top 5% of speakers.`;
  if (latest > average) return `Consistent growth! Your latest score of ${latest}% is above your recent average.`;
  return `Every speech and interview practice session brings you closer to mastery.`;
}

export default function ProfessionalDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [isGuestMode, setIsGuestMode] = useState(false);
  const [clearingGuest, setClearingGuest] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [hasHistory, setHasHistory] = useState(false);

  // User Profile State
  const [profile, setProfileState] = useState<{ name: string; email: string; avatar: string | null }>({
    name: '',
    email: '',
    avatar: null,
  });

  // Performance & Gamification
  const [stats, setStats] = useState({
    xp: 0,
    streak: 0,
    recentScore: 0,
    level: 1,
    nextThreshold: 200,
    freezes: 0,
    totalSessions: 0,
    averageScore: 0,
    memberSince: 'Aug 2026',
  });

  const [recentSessions, setRecentSessions] = useState<any[]>([]);
  const [scoreTrend, setScoreTrend] = useState<number[]>([]);
  const [settings, setSettingsState] = useState({ notifications: true, theme: 'light' });
  const [challengeState, setChallengeState] = useState<any>(null);

  // Modals & Role state
  const [userRole, setUserRole] = useState<string | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSetPasswordModalOpen, setIsSetPasswordModalOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editAvatar, setEditAvatar] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isEditModalOpen) {
        setIsEditModalOpen(false);
      }
      if (e.key === 'Escape' && isSetPasswordModalOpen) {
        setIsSetPasswordModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isEditModalOpen, isSetPasswordModalOpen]);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        const { data: { user } } = await supabase.auth.getUser();

        const activeUser = user || session?.user;

        if (!activeUser) {
          // Path A: Anonymous Guest Learner Mode
          setIsGuestMode(true);
          setUser(null);

          let guestDisplayName = 'Guest Learner';
          let guestMemberSince = new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
          let guestXp = 0;
          let guestStreak = 0;
          let guestLevel = 1;

          try {
            const [guestRes, guestSessionsRes] = await Promise.all([
              fetch('/api/guest/session', { cache: 'no-store' }),
              fetch('/api/guest/sessions', { cache: 'no-store' }),
            ]);

            if (guestRes.ok) {
              const gData = await guestRes.json();
              if (gData?.guest) {
                guestDisplayName = gData.guest.displayName || 'Guest Learner';
                guestXp = gData.guest.totalXp || 0;
                guestStreak = gData.guest.currentStreak || 0;
                guestLevel = gData.guest.level || 1;
                if (gData.guest.createdAt) {
                  guestMemberSince = new Date(gData.guest.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
                }
              }
            }

            let history: any[] = getHistory() || [];
            const gamification: any = getGamificationSummary() || { xp: 0, streak: 0, level: 1, nextThreshold: 200, freezes: 0 };
            const statistics: any = getStatistics() || { totalSessions: 0, averageScore: 0 };
            const cState: any = getChallengeState() || { streak_count: 0 };
            setChallengeState(cState);

            if (guestSessionsRes.ok) {
              const gsData = await guestSessionsRes.json();
              if (Array.isArray(gsData?.sessions) && gsData.sessions.length > 0 && history.length === 0) {
                history = gsData.sessions.map((s: any) => {
                  const payload = s.session_data || {};
                  const sType = s.session_type || payload.type || 'speech';
                  return {
                    id: s.id,
                    type: sType,
                    topic: payload.topic || payload.roleTitle || (sType === 'interview' ? 'AI Voice Interview' : 'Speech Coach Analysis'),
                    timestamp: s.created_at,
                    scores: { overall: s.score || payload.scores?.overall || 85 },
                    ...payload,
                  };
                });
              }
            }

            setProfileState({
              name: guestDisplayName,
              email: 'Anonymous Guest Session (Cookie-Preserved)',
              avatar: null,
            });

            let recentScore = 0;
            if (history.length > 0) {
              recentScore = history[0]?.scores?.overall || 0;
              setHasHistory(true);
              setRecentSessions(history.slice(0, 5));
              setScoreTrend([...history].slice(0, 10).reverse().map((s: any) => s?.scores?.overall || 0));

              const allScores = history.map((s: any) => s?.scores?.overall || 0).filter((sc: number) => sc > 0);
              if (allScores.length > 0) {
                statistics.averageScore = Math.round(allScores.reduce((a: number, b: number) => a + b, 0) / allScores.length);
                statistics.totalSessions = Math.max(statistics.totalSessions || 0, history.length);
              }
            }

            setStats({
              xp: Math.max(gamification.xp || 0, guestXp),
              streak: Math.max(cState.streak_count || 0, gamification.streak || 0, guestStreak),
              recentScore,
              level: Math.max(gamification.level || 1, guestLevel),
              nextThreshold: gamification.nextThreshold || 200,
              freezes: gamification.freezes || 0,
              totalSessions: statistics.totalSessions || 0,
              averageScore: statistics.averageScore || 0,
              memberSince: guestMemberSince,
            });
            setSettingsState(getSettings() || { notifications: true, theme: 'light' });
          } catch (guestErr) {
            console.warn('[Dashboard] Guest initialization notice:', guestErr);
          }
          return;
        }

        setIsGuestMode(false);
        setUser(activeUser);

        // Load Profile from Local Storage & Supabase
        const storedProfile = getProfile() || {};
        let fullName = storedProfile.name || activeUser.user_metadata?.full_name || activeUser.user_metadata?.name || activeUser.email?.split('@')[0] || 'User';
        let userEmail = activeUser.email || storedProfile.email || '';
        let userAvatar = storedProfile.avatar || activeUser.user_metadata?.avatar_url || null;

        try {
          const { data: dbProfile } = await supabase
            .from('profiles')
            .select('full_name, email, avatar_url, role')
            .eq('id', activeUser.id)
            .maybeSingle();

          if (dbProfile) {
            if (dbProfile.full_name) fullName = dbProfile.full_name;
            if (dbProfile.email) userEmail = dbProfile.email;
            if (dbProfile.avatar_url) userAvatar = dbProfile.avatar_url;
            if (dbProfile.role) setUserRole(dbProfile.role);
          }
        } catch (profileErr) {
          console.warn('[Dashboard] Supabase profile fetch notice:', profileErr);
        }

        setProfileState({
          name: fullName,
          email: userEmail,
          avatar: userAvatar,
        });

        // Save back to local storage for fast cached rendering
        saveProfile({ name: fullName, email: userEmail, avatar: userAvatar });

        const createdAt = activeUser.created_at ? new Date(activeUser.created_at) : new Date();
        const formattedDate = createdAt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });

        // Session History & Gamification safely (localStorage + Supabase DB)
        let history: any[] = [];
        let gamification: any = { xp: 0, streak: 0, level: 1, nextThreshold: 200, freezes: 0 };
        let statistics: any = { totalSessions: 0, averageScore: 0 };
        let cState: any = { streak_count: 0 };

        try {
          history = getHistory() || [];
          gamification = getGamificationSummary() || gamification;
          statistics = getStatistics() || statistics;
          cState = getChallengeState() || cState;
          setChallengeState(cState);
        } catch (storageErr) {
          console.warn('[Dashboard] Local storage load notice:', storageErr);
        }

        // Fetch user stats from Supabase user_stats table
        try {
          const { data: dbStats } = await supabase
            .from('user_stats')
            .select('total_xp, current_streak, level')
            .eq('user_id', activeUser.id)
            .maybeSingle();

          if (dbStats) {
            gamification.xp = Math.max(gamification.xp || 0, dbStats.total_xp || 0);
            gamification.streak = Math.max(gamification.streak || 0, dbStats.current_streak || 0);
            gamification.level = Math.max(gamification.level || 1, dbStats.level || 1);
          }
        } catch (statsErr) {
          console.warn('[Dashboard] Supabase stats fetch notice:', statsErr);
        }

        // Fetch sessions from Supabase sessions table if local history is empty
        try {
          const { data: dbSessions } = await supabase
            .from('sessions')
            .select('*')
            .eq('user_id', activeUser.id)
            .order('created_at', { ascending: false })
            .limit(10);

          if (dbSessions && dbSessions.length > 0) {
            const mappedSessions = dbSessions.map(s => {
              const payload = s.session_data || {};
              const sType = s.session_type || payload.type || 'speech';
              let topicName = payload.topic || payload.roleTitle || payload.situation;
              if (!topicName) {
                if (sType === 'speech') topicName = 'Speech Coach Analysis';
                else if (sType === 'interview') topicName = payload.roleTitle ? `Interview: ${payload.roleTitle}` : 'AI Voice Interview';
                else if (sType === 'viva') topicName = 'Academic Viva Defense';
                else if (sType === 'challenge') topicName = 'Daily Habit Drill';
                else if (sType === 'presentation') topicName = 'Presentation Deck Audit';
                else topicName = 'Practice Session';
              }

              return {
                id: s.id,
                type: sType,
                topic: topicName,
                timestamp: s.created_at,
                scores: { overall: s.score || payload.scores?.overall || 85 },
                ...payload
              };
            });

            if (history.length === 0) {
              history = mappedSessions;
            }
          }
        } catch (sessionsErr) {
          console.warn('[Dashboard] Supabase sessions fetch notice:', sessionsErr);
        }

        let recentScore = 0;
        if (history.length > 0) {
          recentScore = history[0]?.scores?.overall || 0;
          setHasHistory(true);
          setRecentSessions(history.slice(0, 5));
          setScoreTrend([...history].slice(0, 10).reverse().map(s => s?.scores?.overall || 0));

          const allScores = history.map(s => s?.scores?.overall || 0).filter(sc => sc > 0);
          if (allScores.length > 0) {
            const scoreSum = allScores.reduce((a, b) => a + b, 0);
            statistics.averageScore = Math.round(scoreSum / allScores.length);
            statistics.totalSessions = Math.max(statistics.totalSessions || 0, history.length);
          }
        }

        setStats({
          xp: gamification.xp || 0,
          streak: cState.streak_count || gamification.streak || 0,
          recentScore,
          level: gamification.level || 1,
          nextThreshold: gamification.nextThreshold || 200,
          freezes: gamification.freezes || 0,
          totalSessions: statistics.totalSessions || 0,
          averageScore: statistics.averageScore || 0,
          memberSince: formattedDate,
        });

        setSettingsState(getSettings() || { notifications: true, theme: 'light' });
      } catch (authErr) {
        console.error('[Dashboard] Auth check error:', authErr);
      } finally {
        setLoaded(true);
      }
    };

    checkAuth();
  }, [router]);

  const getInitials = (nameStr: string) => {
    if (!nameStr) return 'U';
    const parts = nameStr.trim().split(' ');
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return nameStr.substring(0, 2).toUpperCase();
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const updated = { ...profile, name: editName, avatar: editAvatar || null };
      setProfileState(updated);
      saveProfile(updated);

      if (user) {
        await supabase.auth.updateUser({
          data: {
            full_name: editName,
            name: editName,
            avatar_url: editAvatar || null,
          }
        });
      }
      setIsEditModalOpen(false);
    } catch (err) {
      console.error('Failed to update profile:', err);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleOpenEditModal = () => {
    setEditName(profile.name);
    setEditAvatar(profile.avatar || '');
    setIsEditModalOpen(true);
  };

  const coreModules = [
    {
      num: '01',
      title: 'Speech Delivery Coach',
      desc: 'Record live speech or audio clips for instant AI vocal pacing (WPM), filler word detection, tone analysis, and automated rewrites.',
      href: '/speech-coach',
      icon: <Mic size={22} className="text-white" />,
      badge: 'Vocal Pacing & Filler Analysis',
      gradient: 'from-rose-500 to-pink-600',
      badgeBg: 'bg-rose-50 text-rose-800 border-rose-200',
      features: ['Live WPM & Pause Meter', 'Filler Word Detection & Rewrites']
    },
    {
      num: '02',
      title: 'AI Voice Mock Interviewer',
      desc: 'Upload your Resume/CV or target role for an unscripted 4-round technical interview in an interactive voice window.',
      href: '/interview',
      icon: <Briefcase size={22} className="text-white" />,
      badge: 'Resume PDF & Voice AI Mode',
      gradient: 'from-amber-500 to-orange-600',
      badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
      features: ['Resume PDF & Role Upload', 'STAR Method & Tech Scoring']
    },
    {
      num: '03',
      title: 'Daily Challenge & Streaks',
      desc: 'Daily 2-to-5 minute adaptive speech exercises to fix vocal crutches, track streaks, and earn XP badges.',
      href: '/challenge',
      icon: <Flame size={22} className="text-white" />,
      badge: 'Daily Micro-Drills & XP',
      gradient: 'from-emerald-500 to-teal-600',
      badgeBg: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      features: ['Streak & XP Level-Up', 'PDF Completion Certificate']
    },
  ];

  if (!loaded) {
    return (
      <div className="w-full flex flex-col gap-6 bg-[#F8FAFC] min-h-[85vh] p-6 animate-pulse font-sans">
        <div className="h-44 bg-slate-200/80 rounded-3xl"></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-32 bg-slate-200/80 rounded-3xl"></div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col bg-[#F8FAFC] text-slate-900 font-sans relative min-h-screen">
      {/* Landing Page Ambient Background Lighting */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[85vw] h-[500px] bg-gradient-to-b from-indigo-100/40 via-amber-100/25 to-transparent blur-[140px] pointer-events-none -z-10 rounded-full" />

      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8 flex-1">
      
      {/* Push Notification Opt-In (non-intrusive, shows on 2nd+ visit) */}
      <NotificationPrompt />

      {/* 1. HERO PROFILE CARD (Landing Page Executive Palette) */}
      <div className="relative bg-[#0F1426] text-white rounded-3xl p-6 sm:p-10 shadow-2xl overflow-hidden border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-6">

        {/* Soft Warm Radial Backdrop Glow */}
        <div className="absolute -top-20 -right-20 w-96 h-96 bg-[#F2A93B]/15 blur-3xl rounded-full pointer-events-none"></div>
        <div className="absolute -bottom-20 -left-20 w-80 h-80 bg-indigo-500/10 blur-3xl rounded-full pointer-events-none"></div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 z-10">
          {profile.avatar ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={profile.avatar}
              alt={profile.name}
              className="w-18 h-18 sm:w-22 sm:h-22 rounded-2xl object-cover border-2 border-[#F2A93B] shadow-xl shrink-0"
            />
          ) : (
            <div className="w-18 h-18 sm:w-22 sm:h-22 rounded-2xl bg-[#F2A93B] text-[#0F1426] font-black text-2xl sm:text-3xl flex items-center justify-center shadow-lg shrink-0 border-2 border-amber-300">
              {getInitials(profile.name)}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {isGuestMode ? `Welcome, ${profile.name}!` : `Welcome back, ${profile.name}!`}
              </h1>
              <span className="px-3 py-1 bg-[#F2A93B] text-[#0F1426] text-[11px] font-bold uppercase rounded-full shadow-sm flex items-center gap-1">
                <Sparkles size={12} /> {isGuestMode ? 'Free Guest Access' : 'Free Unlimited'}
              </span>
            </div>
            <p className="text-xs sm:text-sm font-normal text-slate-300 flex flex-wrap items-center gap-3">
              <span>{profile.email}</span>
              <span className="text-slate-500">•</span>
              <span>{isGuestMode ? `Session since ${stats.memberSince}` : `Member since ${stats.memberSince}`}</span>
            </p>
            {isGuestMode && (
              <p className="text-[11px] text-slate-400 pt-1 max-w-xl">
                Clearing browser cookies or switching devices may result in loss of anonymous guest history. Create an optional free account anytime to sync across devices.
              </p>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-3 shrink-0 z-10">
          {isGuestMode ? (
            <>
              <Link
                href="/signup"
                className="px-4 py-2.5 bg-[#F2A93B] hover:bg-amber-400 text-[#0F1426] text-xs font-extrabold rounded-2xl transition-all cursor-pointer shadow-sm flex items-center gap-2"
              >
                <Sparkles size={15} />
                <span>Save Progress (Optional Sign Up)</span>
              </Link>
              <button
                disabled={clearingGuest}
                onClick={async () => {
                  setClearingGuest(true);
                  try {
                    await fetch('/api/guest/session', { method: 'DELETE' });
                    if (typeof window !== 'undefined') {
                      localStorage.removeItem('Oratii_sessions');
                      localStorage.removeItem('Oratii_20day_challenge_state');
                    }
                    window.location.reload();
                  } finally {
                    setClearingGuest(false);
                  }
                }}
                className="px-4 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/20 text-rose-300 text-xs font-bold rounded-2xl transition-all cursor-pointer shadow-sm flex items-center gap-2 disabled:opacity-50"
                title="Delete anonymous guest profile and history"
              >
                <LogOut size={15} />
                <span>{clearingGuest ? 'Clearing...' : 'Clear Guest Data'}</span>
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => setIsSetPasswordModalOpen(true)}
                className="px-4 py-2.5 bg-[#F2A93B]/20 hover:bg-[#F2A93B]/30 border border-[#F2A93B]/40 text-[#F2A93B] text-xs font-bold rounded-2xl transition-all cursor-pointer shadow-sm flex items-center gap-2"
                title="Create or update your email login password"
              >
                <KeyRound size={15} />
                <span>Set Password</span>
              </button>

              <button
                onClick={handleOpenEditModal}
                className="px-4 py-2.5 bg-white/10 hover:bg-white/15 border border-white/10 text-white text-xs font-bold rounded-2xl transition-all cursor-pointer shadow-sm flex items-center gap-2"
              >
                <Edit3 size={15} className="text-[#F2A93B]" />
                <span>Edit Profile</span>
              </button>

              <button
                onClick={async () => {
                  if (typeof document !== 'undefined') {
                    document.cookie = "Oratii_logged_in=; path=/; max-age=0;";
                  }
                  await supabase.auth.signOut();
                  window.location.href = '/login';
                }}
                className="px-4 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/20 text-rose-300 text-xs font-bold rounded-2xl transition-all cursor-pointer shadow-sm flex items-center gap-2"
                title="Sign Out"
              >
                <LogOut size={15} />
                <span>Sign Out</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* 2. PERFORMANCE METRICS (Landing Page Soft Cards) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
            <BarChart2 size={20} className="text-indigo-600" /> Performance Overview
          </h2>
          <span className="text-xs text-slate-500 font-semibold bg-white border border-slate-200 px-3 py-1 rounded-full shadow-2xs">
            Updated Realtime
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {/* Card 1: Average Presentation Rating */}
          <div className="mobile-card-vibrant vibrant-border-indigo p-5 sm:p-6 flex flex-col justify-between active-touch-scale">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">Overall Rating</span>
              <div className="w-9 h-9 rounded-xl bg-indigo-100/90 text-indigo-900 flex items-center justify-center shadow-xs">
                <TrendingUp size={18} />
              </div>
            </div>
            <div className="my-3">
              <p className="text-4xl font-black text-slate-950 tabular-nums tracking-tight">
                <AnimatedNumber value={stats.averageScore || stats.recentScore} /><span className="text-xl font-bold text-indigo-600 ml-1">%</span>
              </p>
            </div>
            <span className="text-xs font-bold text-emerald-800 flex items-center gap-1.5 bg-emerald-100/80 border border-emerald-300 px-2.5 py-1 rounded-full w-fit">
              <CheckCircle2 size={13} className="text-emerald-700" /> {stats.totalSessions} sessions completed
            </span>
          </div>

          {/* Card 2: Active Habit Streak */}
          <div className="mobile-card-vibrant vibrant-border-amber p-5 sm:p-6 flex flex-col justify-between active-touch-scale">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">Practice Streak</span>
              <div className="w-9 h-9 rounded-xl bg-amber-100/90 text-amber-900 flex items-center justify-center shadow-xs">
                <Flame size={20} className="fill-amber-500 text-amber-600" />
              </div>
            </div>
            <div className="my-3">
              <p className="text-4xl font-black text-slate-950 tabular-nums tracking-tight">
                <AnimatedNumber value={stats.streak} /> <span className="text-xl font-bold text-slate-600">Days</span>
              </p>
            </div>
            <span className="text-xs font-extrabold text-amber-900 bg-amber-100/90 border border-amber-300 px-2.5 py-1 rounded-full w-fit">
              Keep your daily habit active
            </span>
          </div>

          {/* Card 3: Presenter Level & XP */}
          <div className="mobile-card-vibrant vibrant-border-rose p-5 sm:p-6 flex flex-col justify-between active-touch-scale">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">Presenter Level</span>
              <span className="text-xs font-extrabold text-rose-900 bg-rose-100/90 border border-rose-300 px-2.5 py-0.5 rounded-full">
                Level {stats.level}
              </span>
            </div>
            <div className="my-3">
              <p className="text-4xl font-black text-slate-950 tabular-nums tracking-tight">
                <AnimatedNumber value={stats.xp} /> <span className="text-xl font-bold text-slate-600">XP</span>
              </p>
            </div>
            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
              <div
                className="h-full bg-gradient-to-r from-rose-500 via-amber-500 to-indigo-600"
                style={{ width: `${Math.min(100, (stats.xp % 1000) / 10)}%` }}
              />
            </div>
          </div>

          {/* Card 4: Total Sessions Analyzed */}
          <div className="mobile-card-vibrant vibrant-border-emerald p-5 sm:p-6 flex flex-col justify-between active-touch-scale">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-800">Total Audits</span>
              <div className="w-9 h-9 rounded-xl bg-purple-100/90 text-purple-900 flex items-center justify-center shadow-xs">
                <Zap size={18} className="fill-purple-300 text-purple-800" />
              </div>
            </div>
            <div className="my-3">
              <p className="text-4xl font-black text-slate-950 tabular-nums tracking-tight">
                <AnimatedNumber value={stats.totalSessions} />
              </p>
            </div>
            <span className="text-xs font-bold text-purple-900 bg-purple-100/80 border border-purple-200 px-2.5 py-0.5 rounded-full w-fit">
              Speech, Interview &amp; Drills
            </span>
          </div>
        </div>
      </div>

      {/* VIRAL REFERRAL PROGRAM CARD */}
      <div>
        <ReferralCard />
      </div>

      {/* 7-DAY COMMUNICATION PRACTICE ROADMAP */}
      <div>
        <DailyPracticeJourney challengeState={challengeState} />
      </div>

      {/* 3. CORE AI MODULES GRID (Vibrant Landing Page Cards) */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
            <Sparkles size={20} className="text-indigo-600" /> AI Practice & Presentation Studio
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {coreModules.map((m, idx) => (
            <div
              key={idx}
              onClick={() => {
                const itemAny = m as any;
                if (!itemAny.isComingSoon) router.push(m.href);
              }}
              className={`group bg-white border border-slate-200/90 rounded-3xl p-6 transition-all duration-300 shadow-sm relative overflow-hidden flex flex-col justify-between gap-5 ${(m as any).isComingSoon ? 'opacity-50 blur-[0.5px] cursor-not-allowed pointer-events-none select-none grayscale-[0.3]' : 'hover:border-indigo-400 hover:shadow-xl transform hover:-translate-y-1 cursor-pointer'}`}
            >
              {/* Card Top Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${m.gradient} shadow-md flex items-center justify-center shrink-0`}>
                    {m.icon}
                  </div>
                  <div>
                    <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${m.badgeBg}`}>
                      {m.badge}
                    </span>
                    <h3 className="text-xl font-black text-slate-950 group-hover:text-indigo-600 transition-colors mt-1">
                      {m.title}
                    </h3>
                  </div>
                </div>

                <div className="w-9 h-9 rounded-2xl bg-slate-100 border border-slate-200 text-slate-600 group-hover:bg-indigo-600 group-hover:border-indigo-600 group-hover:text-white flex items-center justify-center transition-all shrink-0 shadow-2xs">
                  <ArrowRight size={18} />
                </div>
              </div>

              {/* Card Body */}
              <p className="text-xs sm:text-sm text-slate-600 font-medium leading-relaxed">
                {m.desc}
              </p>

              {/* Feature Tags */}
              {m.features && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {m.features.map((feat, fIdx) => (
                    <span key={fIdx} className="text-[10px] font-extrabold text-indigo-900 bg-indigo-50/80 border border-indigo-100 px-2.5 py-1 rounded-lg">
                      {feat}
                    </span>
                  ))}
                </div>
              )}

              {/* Card Footer CTA */}
              <div className="pt-3.5 border-t border-slate-100 flex items-center text-xs font-bold text-indigo-600 group-hover:text-indigo-700">
                <span className="flex items-center gap-1">
                  Launch Studio <ChevronRight size={14} />
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 4. AI COACHING INSIGHTS & RECENT LOG (Landing Palette) */}
      {hasHistory ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 fade-up-scroll">
          
          {/* Smart AI Coaching Banner */}
          <div className="lg:col-span-2 bg-gradient-to-br from-indigo-50/90 via-purple-50/50 to-white border border-indigo-200/80 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col justify-between gap-6 fade-up-scroll stagger-1">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-600 text-white text-[11px] font-black uppercase tracking-widest mb-3 shadow-xs">
                <Sparkles size={12} fill="currentColor" /> AI Vocal &amp; Interview Coach
              </div>
              <p className="text-lg sm:text-xl font-black text-slate-950 leading-relaxed">
                {generateInsight(scoreTrend, stats.streak)}
              </p>
            </div>
          </div>

          {/* Recent Activity Log */}
          <div className="bg-white border border-slate-200/90 rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-4 fade-up-scroll stagger-2">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-xs font-black text-slate-950 uppercase tracking-wider flex items-center gap-2">
                <Clock size={15} className="text-indigo-600" /> Recent Audits
              </h3>
              <Link href="/reports" rel="nofollow" className="text-xs font-extrabold text-indigo-600 hover:underline">
                View All
              </Link>
            </div>

            <div className="space-y-3 flex-1">
              {recentSessions.map((session, idx) => (
                <div key={idx} className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 flex items-center justify-between text-xs">
                  <div>
                    <p className="font-extrabold text-slate-900 truncate max-w-[140px]">{session.topic || (session.type === 'interview' ? 'Voice Interview' : session.type === 'speech' ? 'Speech Analysis' : session.type === 'viva' ? 'AI Viva Defense' : session.type === 'challenge' ? 'Daily Drill' : 'Practice Session')}</p>
                    <p className="text-[10px] text-slate-500 font-medium">{new Date(session.timestamp).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-indigo-700 font-mono bg-indigo-100/80 border border-indigo-200 px-2.5 py-0.5 rounded-full text-[11px]">
                      {session.scores?.overall || 85}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-gradient-to-br from-indigo-50/90 via-purple-50/40 to-white border border-indigo-200/90 rounded-3xl p-6 sm:p-8 shadow-sm text-left space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-indigo-100/80 pb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-600 text-white text-[11px] font-black uppercase tracking-wider mb-2 shadow-2xs">
                <Sparkles size={12} />
                <span>Ready for Your First Session</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Try Your First 60-Second Speech Check
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 font-medium mt-1 max-w-xl">
                Get an instant baseline of your speaking pace (WPM), filler words, and vocal clarity. Zero preparation required.
              </p>
            </div>
            <Link
              href="/speech-coach?topic=Introduce+Yourself&duration=60"
              className="py-3 px-6 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs sm:text-sm rounded-2xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
            >
              <span>Start 60s Check (Free)</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="p-4 rounded-2xl bg-white/80 border border-indigo-100 space-y-1.5">
              <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 text-xs font-black flex items-center justify-center">1</span>
              <h4 className="text-xs font-extrabold text-slate-900">Choose a Prompt</h4>
              <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                Start with a simple self-introduction or pick from placement and everyday conversation prompts.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white/80 border border-indigo-100 space-y-1.5">
              <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 text-xs font-black flex items-center justify-center">2</span>
              <h4 className="text-xs font-extrabold text-slate-900">Speak Naturally</h4>
              <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                Allow microphone access and speak freely for 60 seconds directly in your browser.
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-white/80 border border-indigo-100 space-y-1.5">
              <span className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 text-xs font-black flex items-center justify-center">3</span>
              <h4 className="text-xs font-extrabold text-slate-900">Instant AI Feedback</h4>
              <p className="text-[11px] text-slate-500 font-medium leading-relaxed">
                Receive real-time WPM pacing feedback, filler word counts, and your CEFR/IELTS benchmark.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* EDIT PROFILE MODAL (PORTAL TO DOCUMENT BODY) */}
      {mounted && isEditModalOpen && createPortal(
        <div 
          className="fixed inset-0 z-[99999] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setIsEditModalOpen(false)}
        >
          <div 
            className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 text-slate-900 space-y-5 shadow-2xl relative"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
                  <Edit3 size={18} />
                </div>
                <h3 className="text-lg font-black text-slate-950">Edit Profile</h3>
              </div>
              <button 
                type="button"
                onClick={() => setIsEditModalOpen(false)} 
                className="text-slate-400 hover:text-slate-700 p-1.5 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
                title="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Live Profile Header Preview */}
            <div className="flex items-center gap-4 p-3 bg-slate-50 border border-slate-200/80 rounded-2xl">
              {editAvatar ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={editAvatar}
                  alt="Avatar Preview"
                  className="w-14 h-14 rounded-2xl object-cover border-2 border-amber-400 shadow-md shrink-0"
                  onError={() => setEditAvatar('')}
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-500 text-[#1E1B4B] font-black text-xl flex items-center justify-center shadow-md shrink-0 border-2 border-amber-300">
                  {getInitials(editName || profile.name)}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="font-extrabold text-sm text-slate-900 truncate">{editName || profile.name || 'User'}</p>
                <p className="text-xs text-slate-500 truncate">{profile.email || 'user@example.com'}</p>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
              <div>
                <label className="font-extrabold text-slate-700 block mb-1">Full Name</label>
                <input
                  type="text"
                  value={editName}
                  onChange={e => setEditName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 text-slate-900 font-medium focus:outline-none focus:border-indigo-600 focus:bg-white transition-all"
                  placeholder="Enter full name"
                  required
                />
              </div>

              <div>
                <label className="font-extrabold text-slate-700 block mb-1">Avatar Image URL (Optional)</label>
                <input
                  type="url"
                  value={editAvatar}
                  onChange={e => setEditAvatar(e.target.value)}
                  placeholder="https://images.unsplash.com/photo-..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl p-3 text-slate-900 font-medium focus:outline-none focus:border-indigo-600 focus:bg-white transition-all"
                />
              </div>

              {/* Quick Avatar Presets */}
              <div>
                <label className="font-extrabold text-slate-700 block mb-1.5">Or Choose an Avatar Preset</label>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {[
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
                    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80',
                    'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80',
                    'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80',
                    'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80'
                  ].map((url, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setEditAvatar(url)}
                      className={`w-10 h-10 rounded-xl overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${editAvatar === url ? 'border-indigo-600 ring-2 ring-indigo-300 scale-105' : 'border-slate-200 hover:border-indigo-400'}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={url} alt={`Preset ${i + 1}`} className="w-full h-full object-cover" />
                    </button>
                  ))}
                  {editAvatar && (
                    <button
                      type="button"
                      onClick={() => setEditAvatar('')}
                      className="px-2.5 py-2 text-[10px] font-bold text-rose-600 hover:bg-rose-50 rounded-xl border border-rose-200 cursor-pointer shrink-0"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="flex-1 py-3 rounded-2xl bg-slate-100 text-slate-700 font-extrabold hover:bg-slate-200 cursor-pointer transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="flex-1 py-3 rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-extrabold shadow-md hover:from-indigo-500 cursor-pointer transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* SET PASSWORD MODAL FOR EMAIL LOGIN */}
      <SetPasswordModal
        isOpen={isSetPasswordModalOpen}
        onClose={() => setIsSetPasswordModalOpen(false)}
        userEmail={profile.email}
      />
      </div>
      <Footer />
    </div>
  );
}
