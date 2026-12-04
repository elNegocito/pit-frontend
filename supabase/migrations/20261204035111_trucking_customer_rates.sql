CREATE TABLE public.trucking_production_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  rate_per_ton numeric(10,4) NOT NULL CHECK (rate_per_ton BETWEEN 0 AND 99999)
);
CREATE UNIQUE INDEX trucking_production_customers_name_idx
  ON public.trucking_production_customers (lower(btrim(name)));

ALTER TABLE public.trucking_production_customers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.trucking_production_customers FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.trucking_production_customers TO authenticated;
CREATE POLICY production_customers_admin ON public.trucking_production_customers
  FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));

INSERT INTO public.trucking_production_customers (id, name, rate_per_ton)
VALUES ('9b5bcdad-2814-42c8-86e6-7a7853441f3a', 'Amrize US Lime', 11);

ALTER TABLE public.trucking_production_entries
  ADD COLUMN production_customer_id uuid REFERENCES public.trucking_production_customers (id),
  ADD COLUMN customer_rate_per_ton numeric(10,4),
  ADD CONSTRAINT production_customer_rate_snapshot CHECK (
    (production_customer_id IS NULL AND customer_rate_per_ton IS NULL)
    OR (production_customer_id IS NOT NULL AND customer_rate_per_ton IS NOT NULL)
  );
CREATE INDEX trucking_production_entries_customer_idx
  ON public.trucking_production_entries (production_customer_id)
  WHERE production_customer_id IS NOT NULL;

CREATE FUNCTION public.snapshot_trucking_customer_rate()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.production_customer_id IS NOT DISTINCT FROM OLD.production_customer_id THEN
    NEW.customer_rate_per_ton := OLD.customer_rate_per_ton;
  ELSE
    SELECT rate_per_ton INTO NEW.customer_rate_per_ton
    FROM public.trucking_production_customers WHERE id = NEW.production_customer_id;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trucking_customer_rate_snapshot
  BEFORE INSERT OR UPDATE ON public.trucking_production_entries
  FOR EACH ROW EXECUTE FUNCTION public.snapshot_trucking_customer_rate();

CREATE OR REPLACE VIEW public.trucking_production_results WITH (security_invoker = true) AS
SELECT e.id, e.work_date, e.truck, e.equipment, e.driver, e.loads, e.work_notes,
  e.ashgrove_tons, e.alumina_tons, e.silica_tons, e.gp_tons,
  e.other_material, e.other_quantity, e.excavation, e.customer_tons,
  e.customer_loads, e.adjustment, e.gross_override, e.driver_pay,
  COALESCE(e.gross_override,
    e.ashgrove_tons * d.ashgrove_rate + e.gp_tons * d.gp_rate
    + (e.alumina_tons + e.silica_tons) * d.shale_rate
    + e.customer_tons * COALESCE(e.customer_rate_per_ton, 0) + e.adjustment) AS gross,
  CASE WHEN btrim(e.driver) = '' THEN 0
    WHEN e.alumina_tons + e.silica_tons > 0 THEN 8
    WHEN e.ashgrove_tons + e.gp_tons > 0 THEN 5
    ELSE 0 END AS load_goal,
  e.production_customer_id, e.customer_rate_per_ton
FROM public.trucking_production_entries e
JOIN public.trucking_production_days d USING (work_date);
