# Calendar Planner

A React + TypeScript calendar app with Supabase authentication and user-scoped routine/event data.

## Local setup

1. Copy `.env.example` to `.env`.
2. Fill in your Supabase values:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Run the app:

```bash
npm install
npm run dev
```

## Database setup

Run the SQL in `supabase/schema.sql` in your Supabase SQL editor.

This creates:
- `public.routines`
- `public.routine_completions`
- `public.events`
- `public.date_backgrounds`

It also enables Row Level Security and user-only access policies.

## Cloudflare Pages deployment

1. Install Cloudflare CLI if needed:

```bash
npm install -D wrangler
```

2. Build the app:

```bash
npm run build
```

3. Deploy with Wrangler:

```bash
npx wrangler pages deploy dist --project-name calendar-app
```

Or use the convenience script:

```bash
npm run deploy:cloudflare
```

## Notes

- User authentication uses email magic links.
- RLS ensures each account can only access its own rows.
- The app keeps local fallback demo data when Supabase is not configured.
