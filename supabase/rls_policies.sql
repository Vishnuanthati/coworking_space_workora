-- CoWorking Spaces (coworking-iq) Row Level Security (RLS) Policies
-- Run this in your Supabase Dashboard -> SQL Editor
-- Apply after the Prisma schema exists. Re-running replaces these named policies.
BEGIN;

DROP POLICY IF EXISTS "Workspaces are viewable by everyone" ON public.workspaces;
DROP POLICY IF EXISTS "Admins can manage workspaces" ON public.workspaces;
DROP POLICY IF EXISTS "Users can view own profile" ON public.users;
DROP POLICY IF EXISTS "Users can update own profile" ON public.users;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.users;
DROP POLICY IF EXISTS "Users manage own favorites" ON public.favorites;
DROP POLICY IF EXISTS "Users view own bookings" ON public.bookings;
DROP POLICY IF EXISTS "Users create own bookings" ON public.bookings;
DROP POLICY IF EXISTS "Users or admins update bookings" ON public.bookings;
DROP POLICY IF EXISTS "Reviews are viewable by everyone" ON public.reviews;
DROP POLICY IF EXISTS "Authenticated users can create reviews" ON public.reviews;
DROP POLICY IF EXISTS "Users can delete own reviews" ON public.reviews;

-- Enable RLS on all user-facing tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.amenities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workspace_amenities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.locations ENABLE ROW LEVEL SECURITY;

-- Browser clients use server actions for writes. Keep the Data API read-only;
-- this prevents bypassing quote, capacity, ownership and booking-status checks.
REVOKE ALL ON public.users, public.workspaces, public.reviews, public.bookings,
  public.favorites, public.amenities, public.workspace_amenities, public.locations
  FROM anon, authenticated;
GRANT SELECT ON public.users, public.workspaces, public.reviews, public.bookings,
  public.favorites, public.amenities, public.workspace_amenities, public.locations
  TO authenticated;

-- 1. WORKSPACES: Publicly readable, only authenticated admins can modify
CREATE POLICY "Workspaces are viewable by everyone"
  ON public.workspaces FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Admins can manage workspaces"
  ON public.workspaces FOR ALL TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- 2. USERS: Users can view and update only their own profile
CREATE POLICY "Users can view own profile"
  ON public.users FOR SELECT TO authenticated
  USING (auth.uid()::text = id);

CREATE POLICY "Users can update own profile"
  ON public.users FOR UPDATE TO authenticated
  USING (auth.uid()::text = id);

CREATE POLICY "Users can insert own profile"
  ON public.users FOR INSERT TO authenticated
  WITH CHECK (auth.uid()::text = id);

-- 3. FAVORITES: Users can only read/add/remove their own favorites
CREATE POLICY "Users manage own favorites"
  ON public.favorites FOR ALL TO authenticated
  USING (auth.uid()::text = user_id)
  WITH CHECK (auth.uid()::text = user_id);

-- 4. BOOKINGS: Users see and create their own bookings; admins see all
CREATE POLICY "Users view own bookings"
  ON public.bookings FOR SELECT TO authenticated
  USING (auth.uid()::text = user_id OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

CREATE POLICY "Users create own bookings"
  ON public.bookings FOR INSERT TO authenticated
  WITH CHECK (auth.uid()::text = user_id);

CREATE POLICY "Users or admins update bookings"
  ON public.bookings FOR UPDATE TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

-- 5. REVIEWS: Publicly readable, authenticated users can post/delete their own
CREATE POLICY "Reviews are viewable by everyone"
  ON public.reviews FOR SELECT TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create reviews"
  ON public.reviews FOR INSERT TO authenticated
  WITH CHECK (auth.uid()::text = user_id);

CREATE POLICY "Users can delete own reviews"
  ON public.reviews FOR DELETE TO authenticated
  USING (auth.uid()::text = user_id OR (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');

DROP POLICY IF EXISTS "Members read amenities" ON public.amenities;
CREATE POLICY "Members read amenities" ON public.amenities FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Members read workspace amenities" ON public.workspace_amenities;
CREATE POLICY "Members read workspace amenities" ON public.workspace_amenities FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Members read locations" ON public.locations;
CREATE POLICY "Members read locations" ON public.locations FOR SELECT TO authenticated USING (true);

COMMIT;
