# Attendance Tracker

A web application for college and school students to scan or create a weekly class timetable, track daily and subject-wise attendance, and monitor progress toward a personal attendance goal.

**Live Demo:** [https://attendance-jess.vercel.app/](https://attendance-jess.vercel.app/)

## Screenshots

<!-- Replace these placeholders with actual screenshots -->
![Login & Landing Page](docs/screenshots/login.png)
![Timetable Setup Wizard](docs/screenshots/setup.png)
![Attendance Dashboard](docs/screenshots/dashboard.png)

## Features

- **Authentication & User Accounts**
  - Sign in with Google, username and password (create account or sign in), or anonymous guest session fallback when calling protected endpoints (requires Anonymous Auth enabled in Firebase).
  - Profile management panel to edit your username, full name, college, avatar photo, academic details (field, semester, year, division, batch), and attendance goal percentage.
  - Change password panel for username/password accounts.
- **3-Step Setup Wizard**
  - Configure academic details and target attendance percentage.
  - **Upload Timetable Photo:** Client-side image compression and AI OCR via Gemini (`/api/parse-timetable`) that validates whether the uploaded image is an actual timetable and rejects non-timetable images.
  - **Auto-Generate with AI:** Generate a sample weekly schedule tailored to your profile (`/api/generate-timetable`), with field-based fallback presets if the AI request cannot complete.
  - **Manual Entry:** Skip AI and build or edit subjects and weekly class slots with a 12-hour time picker.
- **Attendance Dashboard & Calendar**
  - Track present, absent, and cancelled lectures with overall and per-subject attendance percentages.
  - Switch between weekly and daily schedule views.
  - Interactive calendar view with holiday indicators, off-day toggles, and daily notes.
  - Edit permanent timetable slots, add one-off daily slot overrides, and upload additional timetable photos from the dashboard.
  - Start a new semester or reset saved data and sign out.
- **Protected AI API & Rate Limiting**
  - Both `/api/parse-timetable` and `/api/generate-timetable` require a valid Firebase ID token (`Authorization: Bearer <token>`), verified server-side with `firebase-admin`.
  - Transactional Firestore rate limiting enforces **10 AI requests/day per user** and **200 AI requests/day total** across all users using UTC calendar days.
  - Counters are stored in a top-level `rateLimits` collection that is blocked from direct client read/write access in `firestore.rules`.
  - Both the client and Express/Vercel handlers return and display friendly `429` messages when limits are reached.
- **SEO & Metadata**
  - OpenGraph and Twitter share metadata, Schema.org JSON-LD (`WebApplication` and `FAQPage`), favicon, `site.webmanifest`, and dynamic `robots.txt`/`sitemap.xml` routes on the Express server.
- **Custom 404 Page**
  - Responsive dark purple `"This page bunked class"` 404 view for unknown paths (any pathname other than `/` or `/index.html`), without a routing library.
  - Sets `document.title` to `Page Not Found – Attendance Tracker` and adds `<meta name="robots" content="noindex">`.

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, `lucide-react`, `date-fns`, `motion`, `clsx`, `tailwind-merge`, `uuid`
- **Backend / Serverless:** Express 4 (`server.ts` for local and standalone Node hosting) and Vercel Serverless Functions (`api/parse-timetable.ts`, `api/generate-timetable.ts`, shared helper `api/_auth.ts`)
- **AI:** `@google/genai` (Gemini models: `gemini-3.6-flash`, `gemini-3.7-flash`, `gemini-2.5-flash`, `gemini-flash-latest`)
- **Auth & Database:** Firebase Authentication, Cloud Firestore, and `firebase-admin`

## Local Setup

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and fill in your values:
   ```bash
   cp .env.example .env
   ```

3. **Run the development server**
   ```bash
   npm run dev
   ```
   The app runs on `http://localhost:3000`.

4. **Build and run for production**
   ```bash
   npm run build
   npm start
   ```

5. **Type-check**
   ```bash
   npm run lint
   ```

## Environment Variables

| Variable | Required | Description |
| --- | --- | --- |
| `GEMINI_API_KEY` | Yes | Server-side Google Gemini API key for timetable photo OCR and AI timetable generation. |
| `FIREBASE_SERVICE_ACCOUNT_KEY` | Yes | Single-line JSON string of your Firebase service account key, used server-side by `firebase-admin` for Firestore transactional rate limiting and token verification. Never expose with `VITE_` or commit to Git. |
| `APP_URL` | Optional | Public base URL of the deployed app (used by `server.ts` for canonical links, `robots.txt`, and `sitemap.xml`). |

## Firebase Setup

- Client Firebase configuration lives in `firebase-applet-config.json`. The server reads `firestoreDatabaseId` from this file (using the default database when set to `"(default)"`).
- Deploy `firestore.rules` to your Firebase project so users can only access their own `/users/{userId}` data and clients cannot read or write `/rateLimits/{docId}`.
- In Firebase Console, enable the sign-in providers you want to support (**Google**, **Email/Password** for username/password accounts, and **Anonymous** if you want unauthenticated visitors to use AI endpoints without signing in first).

## Deploying to Vercel

1. Push your repository to GitHub/GitLab/Bitbucket and import it into [Vercel](https://vercel.com/).
2. Vercel detects Vite and uses `vercel.json` to run `api/parse-timetable.ts` and `api/generate-timetable.ts` as serverless functions (`maxDuration: 60`) and rewrite SPA routes to `/index.html`.
3. In **Vercel Project Settings -> Environment Variables**, add:
   - `GEMINI_API_KEY`
   - `FIREBASE_SERVICE_ACCOUNT_KEY` (paste the Firebase service account JSON as a single-line string)
   - `APP_URL` (optional, e.g. `https://attendance-jess.vercel.app`)
4. Trigger a deploy (or redeploy after adding/updating environment variables).
5. Ensure your Vercel domain (`attendance-jess.vercel.app`) is added under **Firebase Console -> Authentication -> Settings -> Authorized domains**.

### Deployment Notes

- Because `package.json` sets `"type": "module"`, relative imports in server-side files (`api/parse-timetable.ts`, `api/generate-timetable.ts`, and `server.ts`) use `.js` extensions (for example, `./_auth.js`).
- `package.json` pins `"overrides": { "jwks-rsa": "3.2.0" }` to prevent `ERR_REQUIRE_ESM` errors with `firebase-admin` in Vercel's serverless runtime.
- Install dependencies with `npm install` (`package-lock.json` is used; `bun.lock` was removed so Vercel respects npm overrides).
