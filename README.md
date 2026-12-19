# LifeArch

A personal React and TypeScript dashboard using Tailwind CSS, Lucide and Supabase Auth.

## Run locally

Use Node 24 and run `npm ci`. On a new machine, copy `.env.example` to `.env.local` and add your Supabase publishable key and owner UID. Run `npm run dev`. Use `npm run build` to type-check and build the app.

## Personal access

1. In [Supabase Auth](https://supabase.com/dashboard/project/jwtupijulayhzfwmtkfi/auth/users), create your user with an email and password if needed. Confirm the email or select Auto Confirm when creating your own account.
2. Disable new user signups in Supabase Authentication settings and check the user list for unexpected accounts.
3. Set `VITE_OWNER_ID` to your Auth user UID and restart Vite. Sign-in is disabled if this value is missing.

The owner check controls the UI only. Enforce ownership on future tables with Row Level Security policies using `auth.uid()` for reads and writes. All VITE_ values are visible to browsers. Never put a password or service-role key there.

## Structure

`src/api/auth.ts` accepts a Supabase client and contains no browser or React dependencies. A future mobile client can supply its own session storage. The browser setup lives in `src/client.ts`. Keep me signed in uses local storage for the Supabase session. Clearing it before sign-in uses tab storage. Sign out ends the current session only.
