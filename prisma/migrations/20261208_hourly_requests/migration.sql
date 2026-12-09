-- Existing day rates stay intact. Hourly rates must be entered by an operator.
ALTER TABLE "workspaces" ADD COLUMN "price_per_hour" DOUBLE PRECISION,
  ADD COLUMN "hourly_rate_unit" TEXT,
  ADD COLUMN "space_type" TEXT,
  ADD COLUMN "locality" TEXT;
ALTER TABLE "workspaces" ADD CONSTRAINT "workspace_hourly_rate_valid"
  CHECK ("price_per_hour" IS NULL OR ("price_per_hour" > 0 AND "hourly_rate_unit" IN ('seat', 'room')));
ALTER TABLE "bookings" ADD COLUMN "duration_hours" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "request_type" TEXT NOT NULL DEFAULT 'Tour',
  ADD COLUMN "quoted_total" DOUBLE PRECISION;
ALTER TABLE "bookings" ADD CONSTRAINT "booking_duration_valid" CHECK ("duration_hours" BETWEEN 1 AND 8);
CREATE INDEX "bookings_user_date_idx" ON "bookings" ("user_id", "date");
