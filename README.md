# AI Career OS

An AI-powered career operating system that helps students discover career paths, close skill gaps with structured learning roadmaps, publish shareable project portfolios, and track internships and jobs.

## Tech Stack
- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide Icons
- **Backend**: Node.js + Express REST API (`/api/*`) with Zod validation, CORS, and rate limiting
- **AI**: Google Gemini API (`@google/genai` on the server only)
- **Database & Auth**: Firebase Firestore (real-time `onSnapshot` listeners) & Firebase Authentication (Google + Email/Password)

## Setup Instructions

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and populate:
   - `GEMINI_API_KEY`: Server-side Gemini API key
   - `APP_URL`: Public URL of your deployed app
   - Optional live jobs enrichers: `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, `JSEARCH_API_KEY` (Remotive public feed works out of the box with no key)
   - Firebase config is automatically loaded from `firebase-applet-config.json` (or overridden via `VITE_FIREBASE_*` env vars)

3. **Firebase Authentication Providers**:
   - Google Sign-In is ready immediately.
   - To use Email/Password sign-up and sign-in, ensure **Email/Password** is enabled in **Firebase Console → Authentication → Sign-in method**.

4. **Run in development**:
   ```bash
   npm run dev
   ```
   Starts the full-stack Express + Vite server on `http://localhost:3000`.

5. **Build & Run in production**:
   ```bash
   npm run build
   npm start
   ```
