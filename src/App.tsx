/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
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

function AppContent() {
  const { state } = useAppContext();

  const view = !state.user ? 'login' : !state.isSetupComplete ? 'setup' : 'dashboard';

  useEffect(() => {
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
    const canonicalUrl = origin + window.location.pathname;
    const absoluteOgImage = `${origin}/og-image.jpg`;

    setCanonicalUrl(canonicalUrl);
    setMetaTag('property', 'og:url', canonicalUrl);
    setMetaTag('property', 'og:image', absoluteOgImage);
    setMetaTag('name', 'twitter:image', absoluteOgImage);
  }, [view]);

  if (view === 'login') {
    return <Login />;
  }

  if (view === 'setup') {
    return <Setup />;
  }

  return <Dashboard />;
}

export default function App() {
  return (
    <AppProvider>
      <div className="min-h-screen bg-[#0a050f] text-gray-200 selection:bg-purple-500/30">
        <AppContent />
      </div>
    </AppProvider>
  );
}
