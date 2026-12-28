-- Tripple P Logistics Stage 3: commission history, budgets and payroll safeguards.
-- Additive migration: existing revenue, expenses and payroll records are retained.

CREATE TABLE IF NOT EXISTS public.manager_commission_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rate_percent numeric(5,2) NOT NULL CHECK (rate_percent >= 0 AND rate_percent <= 100),
  effective_from date NOT NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  notes text
);
CREATE INDEX IF NOT EXISTS manager_commission_rates_effective_idx
  ON public.manager_commission_rates (effective_from DESC, created_at DESC);

-- Seed 3% from the earliest date only if no rate history exists.
INSERT INTO public.manager_commission_rates (rate_percent, effective_from, notes)
SELECT 3.00, DATE '2000-01-01', 'Initial manager commission rate'
WHERE NOT EXISTS (SELECT 1 FROM public.manager_commission_rates);

ALTER TABLE public.manager_commission_rates ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.manager_commission_rates TO authenticated;
DROP POLICY IF EXISTS "Authenticated users read manager commission rates" ON public.manager_commission_rates;
CREATE POLICY "Authenticated users read manager commission rates"
  ON public.manager_commission_rates FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "Owner manages manager commission rates" ON public.manager_commission_rates;
CREATE POLICY "Owner manages manager commission rates"
  ON public.manager_commission_rates FOR INSERT TO authenticated
  WITH CHECK (public.current_user_role() = 'owner');

CREATE TABLE IF NOT EXISTS public.budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  budget_name text NOT NULL,
  category text NOT NULL,
  period_start date NOT NULL,
  period_end date NOT NULL,
  budget_amount numeric(12,2) NOT NULL CHECK (budget_amount >= 0),
  notes text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT budgets_valid_period CHECK (period_end >= period_start)
);
CREATE INDEX IF NOT EXISTS budgets_period_idx ON public.budgets (period_start, period_end);
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.budgets TO authenticated;
DROP POLICY IF EXISTS "Finance users read budgets" ON public.budgets;
CREATE POLICY "Finance users read budgets" ON public.budgets FOR SELECT TO authenticated USING (public.can_access_finances());
DROP POLICY IF EXISTS "Managers manage budgets" ON public.budgets;
CREATE POLICY "Managers manage budgets" ON public.budgets FOR ALL TO authenticated
  USING (public.is_owner_or_manager()) WITH CHECK (public.is_owner_or_manager());

-- This trigger runs after existing alphabetically earlier BEFORE INSERT triggers,
-- applying the effective manager rate and preserving the resulting amounts on the revenue row.
CREATE OR REPLACE FUNCTION public.apply_stage3_revenue_commissions()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE manager_rate numeric(5,2);
BEGIN
  SELECT rate_percent INTO manager_rate
  FROM public.manager_commission_rates
  WHERE effective_from <= NEW.revenue_date
  ORDER BY effective_from DESC, created_at DESC
  LIMIT 1;
  manager_rate := COALESCE(manager_rate, 3.00);
  NEW.driver_commission := ROUND(COALESCE(NEW.gross_amount,0) * 0.15, 2);
  NEW.conductor_commission := ROUND(COALESCE(NEW.gross_amount,0) * 0.08, 2);
  NEW.manager_commission := ROUND(COALESCE(NEW.gross_amount,0) * manager_rate / 100, 2);
  NEW.company_share := COALESCE(NEW.gross_amount,0) - NEW.driver_commission - NEW.conductor_commission - NEW.manager_commission;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS zzz_stage3_revenue_commissions ON public.daily_revenue;
CREATE TRIGGER zzz_stage3_revenue_commissions
BEFORE INSERT ON public.daily_revenue
FOR EACH ROW EXECUTE FUNCTION public.apply_stage3_revenue_commissions();

-- Existing RLS on payroll tables is retained. Add an index useful for period calculations.
CREATE INDEX IF NOT EXISTS daily_revenue_date_idx ON public.daily_revenue (revenue_date);
CREATE INDEX IF NOT EXISTS payroll_payments_period_staff_idx ON public.payroll_payments (payroll_period_id, staff_id);
