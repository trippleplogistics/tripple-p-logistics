-- Tripple P Logistics: Vehicle servicing and odometer tracking
-- Safe, additive migration. Existing records are retained.

-- Add a single odometer reading to each new daily revenue record.
ALTER TABLE public.daily_revenue
  ADD COLUMN IF NOT EXISTS odometer_reading numeric(12,1);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'daily_revenue_odometer_reading_nonnegative'
      AND conrelid = 'public.daily_revenue'::regclass
  ) THEN
    ALTER TABLE public.daily_revenue
      ADD CONSTRAINT daily_revenue_odometer_reading_nonnegative
      CHECK (odometer_reading IS NULL OR odometer_reading >= 0);
  END IF;
END $$;

-- Each row represents a completed service. The next due date is calculated
-- by the website as service_date + 20 days, so service history is preserved.
CREATE TABLE IF NOT EXISTS public.vehicle_service_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id) ON DELETE RESTRICT,
  service_date date NOT NULL,
  service_description text NOT NULL,
  service_cost numeric(12,2),
  service_provider text,
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vehicle_service_records_cost_nonnegative
    CHECK (service_cost IS NULL OR service_cost >= 0)
);

CREATE INDEX IF NOT EXISTS vehicle_service_records_vehicle_date_idx
  ON public.vehicle_service_records (vehicle_id, service_date DESC);

ALTER TABLE public.vehicle_service_records ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vehicle_service_records TO authenticated;

-- All signed-in roles may view service history and dashboard reminders.
DROP POLICY IF EXISTS "Authenticated users read vehicle service records"
  ON public.vehicle_service_records;
CREATE POLICY "Authenticated users read vehicle service records"
  ON public.vehicle_service_records
  FOR SELECT TO authenticated
  USING (true);

-- Only the Owner and Managers may create or amend service records.
DROP POLICY IF EXISTS "Managers manage vehicle service records"
  ON public.vehicle_service_records;
CREATE POLICY "Managers manage vehicle service records"
  ON public.vehicle_service_records
  FOR ALL TO authenticated
  USING (public.is_owner_or_manager())
  WITH CHECK (public.is_owner_or_manager());
