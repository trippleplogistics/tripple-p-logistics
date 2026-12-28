-- Tripple P Logistics: permanent and temporary vehicle crew assignments.
-- Additive migration: existing revenue, staff and vehicle records are left unchanged.

CREATE TABLE IF NOT EXISTS public.vehicle_crew_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES public.vehicles(id),
  staff_id uuid NOT NULL REFERENCES public.staff(id),
  crew_role text NOT NULL CHECK (crew_role IN ('driver', 'conductor')),
  assignment_type text NOT NULL CHECK (assignment_type IN ('permanent', 'temporary')),
  start_date date NOT NULL,
  end_date date,
  notes text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT vehicle_crew_assignments_dates_check
    CHECK (end_date IS NULL OR end_date >= start_date),
  CONSTRAINT vehicle_crew_assignments_temporary_end_required
    CHECK (assignment_type <> 'temporary' OR end_date IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS vehicle_crew_assignments_vehicle_role_dates_idx
  ON public.vehicle_crew_assignments (vehicle_id, crew_role, start_date DESC, end_date);

CREATE INDEX IF NOT EXISTS vehicle_crew_assignments_staff_idx
  ON public.vehicle_crew_assignments (staff_id, start_date DESC);

-- Validate role and active employment, and prevent overlapping assignments
-- of the same type for the same vehicle/crew role. Temporary assignments are
-- allowed to overlap permanent assignments because they intentionally override them.
CREATE OR REPLACE FUNCTION public.validate_vehicle_crew_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  selected_staff_type text;
  selected_employment_status text;
BEGIN
  -- Serialize assignment changes for the same vehicle to avoid concurrent overlaps.
  PERFORM 1 FROM public.vehicles WHERE id = NEW.vehicle_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'The selected vehicle does not exist.';
  END IF;

  SELECT staff_type, employment_status
    INTO selected_staff_type, selected_employment_status
  FROM public.staff
  WHERE id = NEW.staff_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The selected staff member does not exist.';
  END IF;

  IF selected_staff_type <> NEW.crew_role THEN
    RAISE EXCEPTION 'The selected staff member must have the % role.', NEW.crew_role;
  END IF;

  IF selected_employment_status <> 'active' THEN
    RAISE EXCEPTION 'Only active staff members can receive new vehicle assignments.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.vehicle_crew_assignments existing
    WHERE existing.vehicle_id = NEW.vehicle_id
      AND existing.crew_role = NEW.crew_role
      AND existing.assignment_type = NEW.assignment_type
      AND existing.id IS DISTINCT FROM NEW.id
      AND (existing.end_date IS NULL OR existing.end_date >= NEW.start_date)
      AND (NEW.end_date IS NULL OR existing.start_date <= NEW.end_date)
  ) THEN
    RAISE EXCEPTION 'This vehicle already has an overlapping % assignment for the selected dates. Close or adjust the existing assignment first.', NEW.assignment_type;
  END IF;

  RETURN NEW;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger
    WHERE tgname = 'vehicle_crew_assignments_validate_trigger'
      AND tgrelid = 'public.vehicle_crew_assignments'::regclass
      AND NOT tgisinternal
  ) THEN
    EXECUTE 'CREATE TRIGGER vehicle_crew_assignments_validate_trigger
      BEFORE INSERT OR UPDATE OF vehicle_id, staff_id, crew_role, assignment_type, start_date, end_date
      ON public.vehicle_crew_assignments
      FOR EACH ROW
      EXECUTE FUNCTION public.validate_vehicle_crew_assignment()';
  END IF;
END $$;

ALTER TABLE public.vehicle_crew_assignments ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.vehicle_crew_assignments TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'vehicle_crew_assignments'
      AND policyname = 'Authenticated users read vehicle crew assignments'
  ) THEN
    EXECUTE 'CREATE POLICY "Authenticated users read vehicle crew assignments"
      ON public.vehicle_crew_assignments
      FOR SELECT TO authenticated
      USING (true)';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'vehicle_crew_assignments'
      AND policyname = 'Managers manage vehicle crew assignments'
  ) THEN
    EXECUTE 'CREATE POLICY "Managers manage vehicle crew assignments"
      ON public.vehicle_crew_assignments
      FOR ALL TO authenticated
      USING (public.is_owner_or_manager())
      WITH CHECK (public.is_owner_or_manager())';
  END IF;
END $$;

COMMENT ON TABLE public.vehicle_crew_assignments IS
  'Historical permanent and temporary driver/conductor assignments. Temporary assignments take priority over permanent assignments on matching dates.';
