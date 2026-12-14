import { Suspense } from 'react';
import { Metadata } from 'next';
import SignupClient from './SignupClient';

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://oratii.in';

export const metadata: Metadata = {
  title: 'Create Free Account | Oratii AI Speech & Interview Coach',
  description: 'Create an optional free Oratii account to sync your speech coaching, vocal pacing, and AI mock interview progress across devices.',
  alternates: {
    canonical: `${siteUrl}/signup`,
  },
  openGraph: {
    title: 'Create Free Account | Oratii AI Speech & Interview Coach',
    description: 'Create an optional free Oratii account to sync your vocal pacing and mock interview practice across devices.',
    url: `${siteUrl}/signup`,
    siteName: 'Oratii',
    images: [
      {
        url: `${siteUrl}/og-image.png`,
        width: 1200,
        height: 630,
        alt: 'Create Free Account - Oratii AI Speech Coach',
      },
    ],
    locale: 'en_US',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Create Free Account | Oratii AI Speech Coach',
    description: 'Optional free account to save and sync your AI speech coaching and mock interview progress.',
    images: [`${siteUrl}/og-image.png`],
  },
};

const signupFaqSchema = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: [
    {
      '@type': 'Question',
      name: 'Is Oratii free to get started?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'Yes! Oratii is 100% free with no credits or payment required. You can practice as a guest right away or create an optional free account to sync your progress across devices.',
      },
    },
    {
      '@type': 'Question',
      name: 'What can I do with a free Oratii account?',
      acceptedAnswer: {
        '@type': 'Answer',
        text: 'You can practice real-time speech coaching with words-per-minute (WPM) tracking, filler word detection, daily speech habits, and video mock interviews.',
      },
    },
  ],
};

export default function SignupPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(signupFaqSchema) }}
      />
      <header className="sr-only">
        <h1>Create Your Free Oratii Account</h1>
        <p>Sign up to unlock real-time speech evaluation, vocal pacing audits, and AI mock interview practice.</p>
      </header>
      <Suspense fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center font-sans">
          <div className="w-8 h-8 border-4 border-slate-200 border-t-indigo-600 rounded-full animate-spin"></div>
        </div>
      }>
        <SignupClient />
      </Suspense>
    </>
  );
}
