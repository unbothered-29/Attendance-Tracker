/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';
import { AppProvider, useAppContext } from './context/AppContext';
import { Login } from './views/Login';
import { Setup } from './views/Setup';
import { Dashboard } from './views/Dashboard';

const DEFAULT_TITLE = 'Attendance Tracker – AI Timetable & College Attendance App';
const DEFAULT_DESCRIPTION =
  'Track college attendance subject-wise with AI timetable OCR scanning. Set attendance goals, plan classes, and sync progress across devices.';

function setMetaTag(attr: 'name' | 'property', key: string, content: string) {
  let tag = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, key);
    document.head.appendChild(tag);
  }
  tag.setAttribute('content', content);
}

function setCanonicalUrl(url: string) {
  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  declare props: { children: React.ReactNode };
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('App crashed:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0a050f] text-gray-200 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-white/[0.03] border border-white/10 p-6 text-center space-y-4">
            <h1 className="text-xl font-bold text-white">Something went wrong</h1>
            <p className="text-sm text-gray-400">
              Please reload the page to try again.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppContent() {
  const { state } = useAppContext();

  const view = !state.user ? 'login' : !state.isSetupComplete ? 'setup' : 'dashboard';

  useEffect(() => {
    try {
      const title =
        view === 'login'
          ? DEFAULT_TITLE
          : view === 'setup'
            ? 'Setup Timetable – Attendance Tracker'
            : 'Dashboard – Attendance Tracker';

      document.title = title;
      setMetaTag('name', 'description', DEFAULT_DESCRIPTION);
      setMetaTag('property', 'og:title', title);
      setMetaTag('name', 'twitter:title', title);

      const origin = window.location.origin;
      if (origin && origin !== 'null') {
        const canonicalUrl = origin + window.location.pathname;
        const absoluteOgImage = `${origin}/og-image.jpg`;

        setCanonicalUrl(canonicalUrl);
        setMetaTag('property', 'og:url', canonicalUrl);
        setMetaTag('property', 'og:image', absoluteOgImage);
        setMetaTag('name', 'twitter:image', absoluteOgImage);
      }
    } catch (e) {
      console.warn('Could not update document metadata:', e);
    }
  }, [view]);

  if (view === 'login') {
    return <Login />;
  }

  if (view === 'setup') {
    return <Setup />;
  }

  return <Dashboard />;
}

function NotFound() {
  useEffect(() => {
    try {
      document.title = 'Page Not Found – Attendance Tracker';
      setMetaTag('name', 'robots', 'noindex');
    } catch (e) {
      console.warn('Could not update document metadata:', e);
    }
  }, []);

  return (
    <main className="relative min-h-screen bg-[#0a050f] text-gray-200 flex items-center justify-center px-4 py-12 sm:px-6 overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[32rem] h-[32rem] rounded-full bg-purple-600/15 blur-3xl"
      />
      <section className="relative max-w-lg w-full rounded-3xl bg-white/[0.03] border border-white/10 backdrop-blur-sm p-8 sm:p-10 text-center shadow-2xl shadow-purple-950/30">
        <p className="font-display text-7xl sm:text-8xl md:text-9xl font-extrabold tracking-tight leading-none bg-gradient-to-b from-purple-300 via-purple-500 to-fuchsia-600 bg-clip-text text-transparent select-none">
          404
        </p>
        <h1 className="mt-4 font-display text-2xl sm:text-3xl font-bold text-white">
          This page bunked class
        </h1>
        <p className="mt-3 text-sm sm:text-base text-gray-400 leading-relaxed max-w-md mx-auto">
          The page you&apos;re looking for doesn&apos;t exist or may have been moved. Don&apos;t worry — this one won&apos;t hurt your attendance.
        </p>
        <div className="mt-8">
          <a
            href="/"
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-500 active:bg-purple-700 text-white text-sm sm:text-base font-medium shadow-lg shadow-purple-600/25 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </a>
        </div>
      </section>
    </main>
  );
}

export default function App() {
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
  const isNotFound = pathname !== '/' && pathname !== '/index.html';

  return (
    <AppErrorBoundary>
      {isNotFound ? (
        <NotFound />
      ) : (
        <AppProvider>
          <div className="min-h-screen bg-[#0a050f] text-gray-200 selection:bg-purple-500/30">
            <AppContent />
          </div>
        </AppProvider>
      )}
    </AppErrorBoundary>
  );
}
