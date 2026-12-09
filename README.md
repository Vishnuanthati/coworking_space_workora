# Coworking IQ

A workspace discovery application with member access, city and amenity filters, comparisons, saved spaces, hourly requests, venue tours and team inquiries.

## Run locally

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and configure Supabase Auth and PostgreSQL.
3. Run `npm run dev` and open http://localhost:3000.

With `FASTAPI_URL` blank, discovery uses the Next.js data layer directly; the Python service does not need to be running. If PostgreSQL is unreachable during `npm run dev`, discovery uses existing local listings with a visible warning. It still applies the selected city and filters and does not generate listings unless `ALLOW_DEMO_DATA=true`. Production continues to require a working PostgreSQL connection.

Authentication is required for discovery, comparisons, favorites, preferences, workspace details and bookings. The public home page introduces the product. There is no demo password or email-based admin shortcut.

## Authentication

Enable Email authentication in your Supabase project. Configure the Site URL and allow the `/auth/callback` redirect on your local and deployed origins. Password recovery uses `/auth/callback?next=/reset-password`. Google login requires the Google provider and its OAuth credentials to be configured in Supabase.

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` before building. Admin access requires `app_metadata.role` set to `admin` by a trusted administrator. User-editable metadata never grants admin access.

## Database and deployment

Production uses PostgreSQL through Prisma. Set `DATABASE_URL` to your server-side database connection; never expose it with a NEXT_PUBLIC prefix. Apply the schema and the SQL in `supabase/rls_policies.sql` before launch.

The migration in `prisma/migrations/20261208_hourly_requests` upgrades an existing application database; it assumes the original tables already exist. For an existing database without Prisma migration history, baseline its original schema before using `npm run db:deploy`. Do not apply this incremental migration directly to an empty database. For a new empty development database, `npx prisma db push` creates the current schema.

Browser Data API access is read-only for authenticated members. Writes go through authenticated server actions so booking totals, capacity, status and ownership are checked by the server. The Prisma database role needs server-side access to these tables. The policy script has been prepared locally and must be applied to the target Supabase database separately.

Run `npm run check`, `npm run build` and then `npm start`. Production disables file-backed sample storage. Add actual operator listings through the admin interface before offering workspace discovery.

## Rates and requests

Rates display per hour, with an explicit billing unit of seat or room. Existing daily prices are preserved as data; hourly rates must be entered separately by an operator. Missing rates show **Price on request**. No daily-to-hourly conversion is invented.

Tours, hourly requests and team inquiries start pending. No payment is collected. Confirmation, availability, taxes and final terms require the venue's approval. Confirmed requests can be exported to a calendar.

City aliases include Vizag/Visakhapatnam, Bangalore/Bengaluru and Delhi/NCR. An empty result stays empty rather than showing another city's spaces.

## Optional services

- `GROQ_API_KEY`: server-only Groq chat, review summaries and recommendation explanations. `GROQ_MODEL` defaults to `openai/gpt-oss-20b`. Grounded local assistance remains available during provider failures.
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`: browser map key, restricted to your domains.
- `GOOGLE_MAPS_API_KEY`: server-only key for Places photos and local development discovery. Enable Places API (New); restrict this key separately.
- `FASTAPI_URL`: optional local file-backed service. Start with `python -m pip install -r backend/requirements.txt` and `python -m uvicorn main:app --app-dir backend --reload`. It verifies Supabase bearer tokens and is disabled with `APP_ENV=production`. Leave FASTAPI_URL blank in production.
- `ALLOW_DEMO_DATA=true`: explicitly permits generated sample data in local development. Keep false for real listings.

## Validation

The authenticated chatbot searches stored and published offices without waiting for Google Places. It recognizes Hitech/HITEC City aliases and remembers city, budget, billing period and team size across follow-ups. Budgets without a billing period prompt a clarification. Unpublished prices require venue confirmation. Recommendation cards preserve hourly, daily or monthly units. Groq errors or invalid recommendation IDs fall back to local results.

`npm run check` runs ESLint, TypeScript, Node regression tests and Python backend tests. Coverage includes anonymous access rejection, admin metadata, city aliases, photo resolution, hourly billing, booking validation, calendar export and new-account profile creation. Live signup, OAuth, database policies and venue data also require verification against configured services.

## Office directory and discovery performance

Discovery combines PostgreSQL listings with 48 sourced public office entries (44 Hyderabad including 24 Awfis centres, 4 Visakhapatnam). Each directory entry includes its source and check date; it is not a booking partnership or a live availability feed. Rates, capacity, exact map coordinates and facilities that are not published stay unknown. Daily or monthly prices are never converted to hourly rates. Update public facts in `lib/workspace-catalog.ts` when operators change them.

Published offices appear immediately when a city changes. The authenticated `/api/workspaces` GET endpoint loads database updates in the background. Requests are cancellable, repeated searches have a 60-second browser cache, and concurrent database reads share a bounded 60-second server cache. Only public office data is shared; session checks and favorites are never shared. Favorites load once for the dashboard, rather than once per card. More offices load in groups of 12.

Saving or requesting a directory office creates its database row on demand without overwriting existing operator data. Published source links are provided for checking details directly. In-app requests remain pending and require confirmation. Database access is still required for saving favorites, reviews and requests.

## Nearby discovery, maps and images

The dashboard requests browser location permission and defaults to nearest-first ordering. A manual city selection is preserved. Denying location leaves city and neighborhood browsing available. Exact office coordinates take priority; published offices without a precise point can use cached neighborhood centers for distance estimates, which are explicitly marked as approximate. Neighborhood data is attributed to OpenStreetMap contributors in the interface. The cached locality data was prepared once; the app does not call the public Nominatim service at runtime.

The authenticated discovery route combines stored and published offices with live Places API (New) results when authorized. It reads up to three city-wide pages and an additional nearby result page. Results are deduplicated, numbered centres stay distinct, and provider failures leave the published directory available. Location-based searches use a coarsened cache bucket; user coordinates are not stored in the database or logged.

For live coverage, enable Places API (New) and billing in the Google Cloud project, and set `GOOGLE_MAPS_API_KEY` to a server-side key authorized for that API. A browser key restricted by HTTP referrers is intended for Maps JavaScript and may reject server requests. Keep the browser map key in `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`. HTTP 403 from Places is an account/key permission issue; it does not mean the selected city has no offices.

Maps render an address-based Google map when exact coordinates or the browser SDK are unavailable. Exact office markers show a pin emoji and the office name, without pricing labels. Vizag aliases use the same Visakhapatnam results. The IKSANA image and Works9to9 website image are bundled locally; imagery whose venue is not confirmed and general Unsplash fallback images are labelled illustrative. Published operator photos retain source attribution.

The login inputs start empty, discourage automatic population and become editable on focus. Browser password managers or extensions can override site autocomplete preferences; saved credentials are managed by the browser, not hard-coded in this project.
