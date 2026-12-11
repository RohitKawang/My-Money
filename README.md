# Money Tracker

A small, responsive money tracker inspired by the supplied dark dashboard design. It records income and expenses, calculates the current balance, and stores each signed-in user's ledger in Supabase.

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local` and add your Supabase project URL and publishable (or legacy anon) key.
3. In the Supabase SQL Editor, run [`supabase/schema.sql`](./supabase/schema.sql).
4. Enable email/password sign-in in your Supabase project's Authentication settings.
5. Start the app with `npm run dev`.

The app uses Supabase Auth and row-level security. Each transaction is tied to its owner's user ID; users cannot read or insert another user's transactions. Do not put a Supabase `service_role` key in this frontend.

Without Supabase environment variables, the app opens in a clearly labeled demo preview. Demo transactions only live in memory and are not saved.
