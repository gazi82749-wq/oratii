# 🚀 Oratii — Complete Project Context & System Architecture

> **Oratii** is an AI-powered communication, public speaking, presentation, and interview coaching platform built with Next.js 14 (App Router). It provides real-time speech evaluation, multimodal slide deck audits, interactive AI mock interviews, viva defense practice, gamified daily challenge tracks, and a full-featured live Admin Panel.

---

## 📑 Table of Contents
1. [Tech Stack & Infrastructure](#tech-stack--infrastructure)
2. [Database Schema & Supabase Models](#database-schema--supabase-models)
3. [Multi-AI Fallback & Waterfall Architecture](#multi-ai-fallback--waterfall-architecture)
4. [Live Site Core Modules & Endpoints](#live-site-core-modules--endpoints)
5. [Admin Panel Architecture & Capabilities](#admin-panel-architecture--capabilities)
6. [Agent Guidelines for Maintaining Context](#agent-guidelines-for-maintaining-context)

---

## 🛠 Tech Stack & Infrastructure

| Layer | Technology |
| :--- | :--- |
| **Framework** | Next.js 14.2.1 (App Router, React 18, Server & Client Components) |
| **Language** | TypeScript (ES2017+) |
| **Styling** | Tailwind CSS 3.4.1, Vanilla CSS Keyframes, Glassmorphism, Dark Mode |
| **Database & Auth** | Supabase (PostgreSQL, Row Level Security, Auth Triggers, Service Role Admin) |
| **Primary AI Models** | Google Gemini 1.5 / 2.5 Flash (Multimodal Text/Vision), Deepgram Nova-2 (STT) |
| **Fallback Cascade** | Cerebras (`llama-3.3-70b`), Groq, OpenAI GPT-4o, OpenRouter (`free` fallback) |
| **Client ML Vision** | MediaPipe Tasks Vision (GPU in-browser eye contact & posture tracking) |
| **Payments** | Razorpay Checkout SDK & Webhook verification (Pro: ₹499/mo, Enterprise: ₹1,999/mo) |
| **Notifications** | VAPID Web Push Notifications (`web-push`) & Resend Transactional Email |
| **Analytics & SEO** | Google Analytics 4 (`G-VP7GYTQVVB` via `@next/third-parties/google`), OpenGraph, JSON-LD Schema |
| **File Processing** | `pdf.js` (client), `JSZip` (PPTX parsing), `pdf-parse` (server), ConvertAPI |
| **Media Recording** | `react-webcam`, `RecordRTC` (WebM/WAV audio blob recording), IndexedDB |
| **Data Viz & PDF** | Recharts (Responsive charts), `jsPDF` + `html2canvas` (PDF Export) |

---

## 🗄 Database Schema & Supabase Models

* **`profiles`**: User account metadata (`id`, `email`, `full_name`, `avatar_url`, `role` [`user`|`trainer`|`admin`], `current_plan`, `credits`, `streak`, `xp`, `created_at`, `updated_at`).
* **`guest_profiles`**: Anonymous guest learner profiles (`id`, `display_name`, `total_xp`, `current_streak`, `level`, `created_at`, `last_active_at`) — protected by RLS and accessed only via HMAC-signed HTTP-only cookie (`oratii_guest_token`).
* **`guest_sessions`**: Anonymous guest practice history (`id`, `guest_id`, `session_type`, `score`, `session_data`, `created_at`) — strictly isolated by verified `guest_id`.
* **`session_reports`**: Speech, PPT, and Interview session logs (`id`, `user_id`, `session_type` [`speech`|`ppt`|`interview`|`viva`], `scores` JSON, `transcript`, `wpm`, `filler_words`, `duration`, `created_at`).
* **`payments`**: Razorpay transaction logs (`id`, `user_id`, `user_email`, `amount`, `plan`, `razorpay_payment_id`, `status` [`completed`|`failed`|`refunded`], `method`, `created_at`).
* **`viva_questions`**: Question bank items (`id`, `question`, `subject`, `category`, `difficulty` [`easy`|`medium`|`hard`], `times_used`, `created_at`).
* **`user_feedback`**: User feedback submissions (`id`, `user_id`, `user_name`, `user_email`, `type` [`bug`|`feature`|`general`|`complaint`], `rating`, `message`, `created_at`).
* **`support_tickets`**: Support desk tickets (`id`, `user_id`, `user_name`, `subject`, `status` [`open`|`in_progress`|`resolved`|`closed`], `priority`, `created_at`, `updated_at`).
* **`system_logs`**: System event logs (`id`, `timestamp`, `severity` [`info`|`warning`|`error`|`critical`], `category`, `message`, `source`, `details`).
* **`ai_settings`**: Prompt engineering configurations (`feature_key`, `prompt_text`, `model_name`, `temperature`, `max_tokens`).
* **`push_subscriptions`**: VAPID push notification device registrations (`id`, `user_id`, `endpoint`, `keys`, `created_at`).

---

## 🛡 Multi-AI Fallback & Waterfall Architecture

Located in `src/lib/aiFallback.ts`, the multi-AI waterfall ensures 99.9% uptime by automatically retrying failed or rate-limited requests across providers:
1. **Groq**: High-throughput primary text/eval models with circuit-breaker protection.
2. **Google Gemini 1.5 / 2.5 Flash**: Multimodal vision & structured evaluation (priority 1 if PDF).
3. **OpenRouter**: Secondary multi-model safety net.
4. **Cerebras**: High-speed text reasoning fallback.

---

## 🌐 Live Site Core Modules & Endpoints

| Route | Feature Description | API Endpoints Used |
| :--- | :--- | :--- |
| `/` | Landing page with dynamic headline, audience tabs, interactive AI demo preview (`HeroShowcase`), full FAQ accordion, trust & privacy badges, and SaasHub approval seal | - |
| `/speech-coach` | 100% free speech practice studio with STT, WPM counter, filler word detection, AI feedback, "Microphone Active" live session telemetry, & Topic Speech generator (supports both anonymous guests and registered learners with no credit limits) | `/api/speech-writer`, `/api/speech-analyzer`, `/api/speech-analyzer-deep` |
| `/presentation` | Slide deck analyzer supporting PPTX/PDF uploads, slide audit, and live presentation mode | `/api/convert-pptx`, `/api/presentations/*`, `/api/analyze-body-language` |
| `/interview` | 100% free Live AI Video Mock Interview Studio (supports both anonymous guests and registered learners): Left pane AI interviewer; Right pane candidate webcam; STAR pacing cues, and automated evaluation reports | `/api/viva`, `/api/interview-eval`, `/api/interview/reminder` |
| `/viva` | Academic viva defense examiner for thesis and technical subject Q&A | `/api/viva` |
| `/challenge` | 100% free Daily Communication Challenge with 7-Day progressive vocal habit journey (`SEVEN_DAY_JOURNEY`), daily prompt cards, and streak tracking (open to guests) | `/api/cron/streak-reminder` |
| `/dashboard` | Dual-mode performance dashboard (supports both Anonymous Guest Mode via `/api/guest/*` and Registered Learner accounts) showing XP, streak, First Practice 60s activation card, embedded 7-Day Practice Journey, & session history | `/api/guest/session`, `/api/guest/sessions` |
| `/reports` & `/reports/[id]` | Detailed breakdown reports with 4-part Actionable Coaching Framework (Strengths, Weaknesses, How to improve, What to practice next), Recharts visual graphs & jsPDF export | `/api/guest/sessions` |
| `/pricing` & `/dashboard/billing` | Legacy routes permanently redirected (`/` and `/dashboard`) as Oratii is 100% free with no credits or paid plans | - |
| `/feedback` & `/support` | Help desk ticket submission and platform rating form | `/api/contact`, `/api/admin/feedback` |
| `/trainer` | Trainer Academy for cohort management, batch assignments, & code joins | `/api/trainer/*`, `/join/[code]` |
| `/campus-placement-interview` | SEO Pillar: Engineering & graduate campus placement guide, round breakdowns, 5 common questions & readiness checklist | - |
| `/hr-interview-questions-freshers` | SEO Pillar: Top 10 fresher HR interview questions, model answers, traps, and 1-click AI mock practice | - |
| `/star-method-practice` | SEO Pillar: STAR method behavioral framework, 50% Action Rule, before/after teardowns, & AI scoring | - |
| `/tell-me-about-yourself` | SEO Pillar: 60-Second Present-Past-Future introduction formula, scripts by experience level, & WPM speedometer test | - |
| `/tools/speech-speed-wpm-calculator` | Public Utility Tool: Free browser Speech Speed (WPM) Calculator with live Web Speech mic speedometer, benchmark passages, filler word tracking, & interview cadence guides | - |
| `/tools/elevator-pitch-timer` | Public Utility Tool: Free Elevator Pitch Timer & Structurer (30s / 60s / 90s) with milestone roadmap pacing, Web Audio transition chimes, live Web Speech STT, teleprompter, and modular pitch builder | - |

---

## 👑 Admin Panel Architecture & Capabilities (`/admin`)

All Admin routes bypass client RLS policies using `verifyAdminCaller` and `SUPABASE_SERVICE_ROLE_KEY`.

### 🔐 Admin Authentication & Access Control Policy (`src/lib/adminAuth.ts`):
* **Authorized Admin Accounts**: Centralized in `src/lib/adminAuth.ts` via `ADMIN_EMAILS = ['gazi827@gmail.com', 'gazi82749@gmail.com']` and `isAuthorizedAdminEmail(email)`.
* **Multi-Layer Enforcement**:
  1. **Server Middleware (`src/middleware.ts`)**: Authenticated non-admin visitors navigating to `/admin/*` are instantly redirected to `/` (home page). Unauthenticated requests redirect to `/admin/login`.
  2. **Client Gatekeeper (`src/app/admin/layout.tsx`)**: Re-validates active session and confirms `isAuthorizedAdminEmail(session.user.email) || profile?.role === 'admin'`. Unauthorized users are securely routed to `/` (home page).
  3. **Backend API Route Handlers (`src/app/api/admin/*`)**: Every admin endpoint invokes `verifyAdminCaller(req)` to validate bearer tokens/cookies against authorized admin emails or `profile.role === 'admin'`.
  4. **Login Redirection (`src/components/AdminLogin.tsx`)**: Successfully authenticated admin accounts are routed to `/admin`, while any non-admin credential attempts are dismissed to `/`.

| Admin Route | Module Name | Features & Real-Time Sync |
| :--- | :--- | :--- |
| `/admin` | **Dashboard Overview** | Live KPI cards (dynamic MoM growth, 30-day active user rate, conversion %), 6-month dual-mode user growth chart (Monthly New Registrations vs Cumulative Total), MRR revenue chart, past 7-day Daily Active Users (DAU) bar chart, live user signup & session activity feed. |
| `/admin/users` | **All Users** | User search, pagination, plan upgrade (`free`/`pro`/`enterprise`), role toggling (`admin`/`user`), credit allocation, CSV export. |
| `/admin/users/[id]` | **User Profile Detail** | Detailed profile view with user joined date, active plan, individual speech/PPT history, and payment transactions. |
| `/admin/users/premium` | **Premium Users** | Filtered view of active Pro and Enterprise subscribers. |
| `/admin/speech` & `.../analytics` | **Speech Coach Admin** | Speech report logs (WPM, tone, clarity, fluency) and aggregated score trends. |
| `/admin/interview` | **Mock Interview (v1)** | Session logs, score distribution, average interview duration. |
| `/admin/interview/questions` | **Question Bank** | Add, edit, and delete viva and mock interview questions by subject/difficulty. |
| `/admin/interview/analytics` | **Interview Analytics** | Candidate performance distribution and score trends over time. |
| `/admin/ppt` | **PPT Presentations** | Presentation audit reports, slide count, category breakdowns, content/delivery scores. |
| `/admin/viva` | **Viva Defense (Coming Soon)** | Roadmap view badged under Presentation Practice integration. |
| `/admin/challenge` | **Daily Habits Admin** | Platform-wide user streak distribution and habit retention stats. |
| `/admin/subscriptions` | **Plans & Allocations** | Pay-as-you-go credit pack manager (Starter Free 10 Cr/mo, Pro ₹149 for 40 Cr, Premium ₹499 for 200 Cr) and B2B campus licensing. |
| `/admin/revenue` | **Revenue Dashboard** | Financial metrics, gross platform revenue, active credit pack purchasers, and live payment transaction table. |
| `/admin/subscriptions/payments` | **Payment History** | Transaction log in INR (₹) with status filters (`completed`, `captured`, `failed`, `refunded`, `pending`) & CSV export. |
| `/admin/feedback` | **User Feedback** | Review user feedback submissions, star ratings, and bug reports. |
| `/admin/feedback/tickets` | **Support Tickets** | Ticket queue management, priority badges, and resolution status. |
| `/admin/ai-settings` | **AI Health & Limits** | Real-time token usage monitor for Gemini/Cerebras/Groq, daily limits, and system prompt editor. |
| `/admin/notifications` | **Push Notifications** | Broadcast VAPID Web Push notification form, active subscriptions, and streak reminder cron trigger. |
| `/admin/logs` | **System Logs** | Real-time Supabase event stream, log severity filtering, CSV/JSON export, and error simulation. |
| `/admin/settings` | **Platform Settings** | Site title, logo, contact/support emails, UPI ID for QR payments, and 2FA settings. |

---

## ⚡ Network Resilience & Service Worker Architecture (`/public/sw.js` & `src/app/error.tsx`)

* **Service Worker v4 (`CACHE_NAME = 'oratii-pwa-v4'`)**:
  - Strictly ignores API (`/api/*`), Next.js RSC data (`_rsc`, `_next/data`), and development HMR requests.
  - For Next.js dynamic JS chunks (`/_next/static/*`) and static assets: never returns HTML documents on network failures, preventing fatal `SyntaxError: Unexpected token '<'` (script compiling/execution errors).
  - Only serves HTML offline fallback when `event.request.mode === 'navigate'`.
  - Automatically flushes obsolete caches (`v1`, `v2`, `v3`) on activation.
  - Eliminated duplicate secondary "O" logo header from `HomeClient.tsx`; unified navbar in `SidebarLayout.tsx` is now consistently `sticky top-0` across all pages (both online and during offline shell playback).
* **Error Boundaries (`src/app/error.tsx` & `src/app/global-error.tsx`)**:
  - Network and ChunkLoadError detection (`ChunkLoadError`, `Failed to fetch`, `Unexpected token '<'`, offline status).
  - Displays polished "Connection Interrupted" card with automatic `online` event listener for seamless auto-reconnect.
  - Safe error reporting wrapped in try/catch to prevent Sentry telemetry failures from crashing recovery UI.
  - Provides dual recovery actions: **"Reload & Reconnect"** (`window.location.reload()`) for clearing failed module caches, and **"Try Again"** (`reset()`).

* **SEO & Webmaster Tools Optimization**:
  - `next.config.mjs` configures an automatic 308 Permanent Redirect from `ppt-analyzer.vercel.app` to `https://oratii.in` and `X-Robots-Tag: noindex` on Vercel preview URLs.
  - Multi-resolution favicon support: SVG vector (`/oratii-logo-square.svg`), transparent Oratii speech bubble emblem with prominent gold/emerald soundwaves, multi-resolution ICO (`/favicon.ico` 16x16, 32x32, 48x48), `/icon-192.png`, and `/icon-512.png` eliminating black box artifact in browser URL bars.
  - Added `rel="nofollow"` to links pointing to private/disallowed routes (`/dashboard`, `/reports`, `/admin`) to prevent "Blocked by robots.txt" crawl errors in Bing Webmaster Tools.
  - Eliminated client bailouts during SSR for `/feedback`, `/support`, and `/challenge` to ensure all pages render with clean, crawlable `<h1>` tags in static server HTML.
  - Upgraded Google Analytics 4 integration to bulletproof `next/script` `afterInteractive` gtag.js tags inside `<body>` with automatic `G-` prefix normalization to prevent missing measurement ID issues.
  - Added official Google Tag Manager container (`GTM-TFNFSSKK`) script and noscript iframe in `src/app/layout.tsx`.

* **Trainer Portal v1 (Performance, Access Control & Landing Page Showcase)**:
  - **High-Speed Loading & Parallel Fetching**: Eliminated multi-hop waterfalls by parallelizing `profiles` & `academies` queries in `TrainerLayout` (`Promise.all`), parallelizing `/api/trainer/academy` and `/api/trainer/batches` in `page.tsx`, and parallelizing member/submission counts in `/api/trainer/batches/route.ts`. Added instant animated dashboard skeleton loader.
  - **Strict Normal User Protection Gate**: Guarded `/trainer` routes in `TrainerLayout` against normal student accounts (`role !== 'trainer' && role !== 'admin'`). Renders a dedicated "Instructor Access Only" gate with quick return to `/dashboard` or upgrade via `EducatorSwitchModal`.
  - **Landing Page Showcase Section (`#trainer-portal`)**: Added dedicated Educator Studio showcase on `HomeClient.tsx` with header nav link, interactive academy batch simulation, WhatsApp leaderboard preview, and instant CTAs. Dynamically targeted to only display for users who signed up as a trainer or admin (`role === 'trainer' || role === 'admin'`), keeping normal learner views uncluttered.
  - Harmonized with Oratii website theme (deep midnight navy `#0F1426`, gold `#F2A93B` accents, emerald badges, and rounded-3xl cards).

* **Authentication & Instant Email Signup Architecture (`/api/auth/signup` & `SignupClient.tsx`)**:
  - **Instant Account Activation & Rate-Limit Immunity**: Replaced standard client-side `supabase.auth.signUp()` with backend `adminClient.auth.admin.createUser({ email, password, email_confirm: true })`. This bypasses Supabase's strict 3-email/hour default SMTP limit (`over_email_send_rate_limit` 429 error) that previously caused infinite loading and blocked new email signups.
  - **Immediate Session Creation**: Automatically signs in newly created users on the server (`supabase.auth.signInWithPassword`), returning full auth session tokens and cookies so users land in `/dashboard` instantly without waiting for confirmation emails, matching Google OAuth speed.
  - **Welcome Emails via Resend**: Asynchronously dispatches transactional welcome emails using Resend (`sendWelcomeEmail`), completely decoupling email delivery from Supabase auth.
  - **Rate Limiter Circuit Breaker & Timeout (`src/lib/rateLimit.ts`)**: Added an 800ms race timeout and a 10-minute circuit-breaker to Upstash Redis. If Redis is unreachable or DNS resolution fails (`ENOTFOUND`), it immediately falls back to in-memory sliding window rate limiting in 0ms without freezing requests for 4.5+ seconds.
  - **PostgreSQL Enum Alignment**: Aligned `profiles.role` to valid `user_role` enum values (`user` | `admin`), while safely storing user selection (`student` / `trainer`) in user metadata, preventing PostgreSQL `22P02: invalid input value for enum user_role` aborts.
  - **Client AbortController Safeguards**: Added 15-second client timeouts with `AbortController` in both `SignupClient.tsx` and `LoginClient.tsx` so buttons never stay frozen on "Creating account..." or "Logging in...".

* **Technical SEO, Indexability & Structured Data Optimization (Site Audit Resolution)**:
  - **Self-Referencing Canonicals**: Removed root-level canonical override in `src/app/layout.tsx` so child routes do not inherit `https://oratii.in`. Explicitly configured self-referencing canonicals (`alternates: { canonical: 'https://oratii.in/...' }`) across all public pages (`/`, `/speech-coach`, `/interview`, `/challenge`, `/about`, `/pricing`, `/contact`, `/feedback`, `/support`, `/login`, `/signup`, `/terms`, `/privacy`, `/refund-policy`, `/security`).
  - **OpenGraph & Social Sharing Compliance**: Added dedicated `openGraph.images` (1200x630 `/og-image.png`) and `openGraph.url` to every page metadata object to prevent OpenGraph property inheritance stripping in Next.js App Router.
  - **Orphan Page Elimination & SSR Discovery**: Rendered `/login` and `/signup` navigational links in initial server-side HTML in `SidebarLayout.tsx` and `Footer.tsx` so crawlers consistently discover account access routes without requiring JavaScript hydration.
  - **Redirect URL & Crawl Waste Prevention**: Added `rel="nofollow"` to all `/trainer` navigational links, pointed footer trainer links to `/#trainer-portal`, and added `/trainer` to `robots.ts` disallow rules, preventing external crawlers from hitting `/login?redirectedFrom=%2Ftrainer`.
  - **Server Components & Semantic H1 Architecture**: Refactored `/interview` and `/challenge` into Server Components housing lightweight client interactive modules, rendering semantic `<h1>` tags and pre-rendered feature copy to eliminate "Thin content" and "Page has no H1 tag" crawler warnings.
  - **AI Readiness & FAQ Structured Data**: Injected `FAQPage` JSON-LD schema into `/interview`, `/challenge`, `/signup`, and `/contact` to enhance Google Rich Results and AI citation indexability.
  - **Accessibility**: Added explicit `aria-label` attributes to microphone and session recording buttons in `src/app/speech-coach/page.tsx`.
  - **SERP Snippet Optimization**: Shortened meta descriptions to under 155 characters (~920px) across `/interview`, `/challenge`, `/signup`, `/about`, and `/pricing` to prevent Google SERP truncation.

* **Brand Entity, Backlink Foundation & Citation Architecture (Competitive Benchmarking)**:
  - **Entity Knowledge Graph Schema (`src/app/layout.tsx`)**: Upgraded `Organization` schema with official `sameAs` profile entities (X/Twitter, LinkedIn, GitHub, Product Hunt), explicit `ContactPoint` (`support@oratii.in`), and enriched `WebApplication` schema with multi-OS support (`Web, iOS, Android, macOS, Windows`), browser requirements, and feature lists.
  - **PWA Store Readiness (`src/app/manifest.ts`)**: Injected rich `screenshots` (desktop and mobile `form_factor` previews) and extended app categories (`education`, `productivity`, `utilities`) required for Google Play Store TWA (Trusted Web Activity) and Microsoft Store catalog inclusion.
  - **Authoritative Citation Asset (`/research`)**: Launched the official *AI Speech & Interview Communication Benchmark Report 2026* (`src/app/research/page.tsx`) with vocal pacing standards (130-155 WPM), filler word distribution, and STAR 50% action rule metrics. Features an embeddable APA/MLA/Markdown citation box for bloggers and universities to cite and backlink to Oratii. Linked in `src/app/sitemap.ts` and `Footer.tsx`.

---

## 📝 Agent Guidelines for Maintaining Context

> **IMPORTANT MANDATE FOR AGENTS:**
> 1. **Read `PROJECT_CONTEXT.md`** at the beginning of tasks involving architecture, new features, or Admin Panel updates.
> 2. **Update `PROJECT_CONTEXT.md`** whenever a new route, database table, API endpoint, or major configuration change is made.
> 3. **Ensure Zero Dummy Data**: Always connect Admin views to live Supabase DB queries or `/api/admin/*` endpoints.

*Last Updated: 2026-11-02 (Brand Entity & Backlink Foundation: /research citation benchmark report, Organization sameAs entity profiles, PWA store screenshots, and sitemap/footer links)*
