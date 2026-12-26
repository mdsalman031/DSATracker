# DSA 45 — Striver A2Z + Codeforces Tracker

A clean, dark-themed 45-day DSA progress tracker with user accounts and a live shared leaderboard.

- **423 unique Striver A2Z problems** (Days 1–45; Day 40 has 8 unique problems because `"Assign Cookies"` is scheduled once under Greedy on Day 24)
- **90 Codeforces slots** (2 per day with exact tag/rating filter links and inline problem logging)
- **513 total trackable items**
- **Live leaderboard** ranked by total solved, days completed, and current streak
- **Guest preview mode** (`localStorage`) when signed out or before Supabase is configured

## 1. Supabase Setup

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New Query**, paste the contents of `supabase/schema.sql`, and click **Run**.
3. For instant username/email signup without email verification friction, go to **Authentication → Providers → Email** and toggle off **Confirm email** (optional).
4. Copy your **Project URL** and **anon public key** from **Project Settings → API**.

## 2. Local Development

Create `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
```

Then run:

```bash
npm install
npm run dev
```

## 3. Deploy to Vercel

1. Push this repo to GitHub (`https://github.com/mdsalman031/DSATracker`).
2. Import the repo in Vercel and add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in **Environment Variables**.
3. Deploy!
