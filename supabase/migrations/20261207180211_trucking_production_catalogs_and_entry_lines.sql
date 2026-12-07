-- Normalized catalogs and detail lines for trucking production. Existing entry columns
-- remain in place during this migration so an app rollback never removes source data.
ALTER TABLE public.trucking_production_entries
  ADD COLUMN production_details_version smallint NOT NULL DEFAULT 1 CHECK (production_details_version IN (1, 2));

CREATE TABLE public.trucking_production_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  default_rate_per_ton numeric(10,4) NOT NULL CHECK (default_rate_per_ton BETWEEN 0 AND 99999),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX trucking_production_materials_name_idx
  ON public.trucking_production_materials (lower(btrim(name)));

CREATE TABLE public.trucking_production_dispatches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  default_load_goal integer NOT NULL CHECK (default_load_goal BETWEEN 0 AND 9999999),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX trucking_production_dispatches_name_idx
  ON public.trucking_production_dispatches (lower(btrim(name)));

CREATE TABLE public.trucking_production_workday_material_rates (
  work_date date NOT NULL REFERENCES public.trucking_production_days(work_date) ON DELETE CASCADE,
  material_id uuid NOT NULL REFERENCES public.trucking_production_materials(id),
  rate_per_ton numeric(10,4) NOT NULL CHECK (rate_per_ton BETWEEN 0 AND 99999),
  PRIMARY KEY (work_date, material_id)
);

CREATE TABLE public.trucking_production_workday_dispatch_goals (
  work_date date NOT NULL REFERENCES public.trucking_production_days(work_date) ON DELETE CASCADE,
  dispatch_id uuid NOT NULL REFERENCES public.trucking_production_dispatches(id),
  load_goal integer NOT NULL CHECK (load_goal BETWEEN 0 AND 9999999),
  PRIMARY KEY (work_date, dispatch_id)
);

CREATE TABLE public.trucking_production_entry_materials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES public.trucking_production_entries(id) ON DELETE CASCADE,
  material_id uuid NOT NULL REFERENCES public.trucking_production_materials(id),
  tons numeric(12,4) NOT NULL CHECK (tons BETWEEN 0 AND 9999999),
  UNIQUE (entry_id, material_id)
);
CREATE INDEX trucking_production_entry_materials_material_idx
  ON public.trucking_production_entry_materials (material_id, entry_id);

CREATE TABLE public.trucking_production_entry_dispatches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES public.trucking_production_entries(id) ON DELETE CASCADE,
  dispatch_id uuid NOT NULL REFERENCES public.trucking_production_dispatches(id),
  loads integer NOT NULL CHECK (loads BETWEEN 0 AND 9999999),
  UNIQUE (entry_id, dispatch_id)
);
CREATE INDEX trucking_production_entry_dispatches_dispatch_idx
  ON public.trucking_production_entry_dispatches (dispatch_id, entry_id);

CREATE TABLE public.trucking_production_entry_customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL REFERENCES public.trucking_production_entries(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.trucking_production_customers(id),
  tons numeric(12,4) NOT NULL CHECK (tons BETWEEN 0 AND 9999999),
  loads integer NOT NULL CHECK (loads BETWEEN 0 AND 9999999),
  rate_per_ton numeric(10,4) NOT NULL CHECK (rate_per_ton BETWEEN 0 AND 99999),
  UNIQUE (entry_id, customer_id)
);
CREATE INDEX trucking_production_entry_customers_customer_idx
  ON public.trucking_production_entry_customers (customer_id, entry_id);

CREATE TABLE public.trucking_production_suggestions (
  kind text NOT NULL CHECK (kind IN ('truck', 'equipment', 'driver', 'excavation')),
  value text NOT NULL CHECK (length(btrim(value)) BETWEEN 1 AND 120),
  normalized_value text GENERATED ALWAYS AS (lower(btrim(value))) STORED,
  PRIMARY KEY (kind, normalized_value)
);

ALTER TABLE public.trucking_production_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trucking_production_dispatches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trucking_production_workday_material_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trucking_production_workday_dispatch_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trucking_production_entry_materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trucking_production_entry_dispatches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trucking_production_entry_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trucking_production_suggestions ENABLE ROW LEVEL SECURITY;

CREATE POLICY production_materials_admin ON public.trucking_production_materials
  FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY production_dispatches_admin ON public.trucking_production_dispatches
  FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY production_workday_material_rates_admin ON public.trucking_production_workday_material_rates
  FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY production_workday_dispatch_goals_admin ON public.trucking_production_workday_dispatch_goals
  FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY production_entry_materials_admin ON public.trucking_production_entry_materials
  FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY production_entry_dispatches_admin ON public.trucking_production_entry_dispatches
  FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY production_entry_customers_admin ON public.trucking_production_entry_customers
  FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));
CREATE POLICY production_suggestions_admin ON public.trucking_production_suggestions
  FOR ALL TO authenticated USING ((SELECT public.is_admin())) WITH CHECK ((SELECT public.is_admin()));

GRANT SELECT, INSERT, UPDATE ON public.trucking_production_materials,
  public.trucking_production_dispatches, public.trucking_production_workday_material_rates,
  public.trucking_production_workday_dispatch_goals TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.trucking_production_entry_materials,
  public.trucking_production_entry_dispatches, public.trucking_production_entry_customers,
  public.trucking_production_suggestions TO authenticated;

INSERT INTO public.trucking_production_materials (name, default_rate_per_ton) VALUES
  ('Ashgrove', 10.50),
  ('Alumina shale', 5.95),
  ('Silica shale', 5.95),
  ('GP/ASG R.M.', 12.00);

INSERT INTO public.trucking_production_dispatches (name, default_load_goal) VALUES
  ('GP Ashgrove', 5),
  ('ASG R.M.', 5),
  ('Amrize Alumina / Silica', 8),
  ('Amrize US Lime', 5),
  ('Other / no dispatch goal', 0);

-- Preserve any historical free-text material as a zero-rate catalog item. It was
-- excluded from gross before this migration, so importing it at zero keeps totals.
INSERT INTO public.trucking_production_materials (name, default_rate_per_ton)
SELECT DISTINCT btrim(other_material), 0
FROM public.trucking_production_entries
WHERE btrim(other_material) <> ''
ON CONFLICT DO NOTHING;
INSERT INTO public.trucking_production_materials (name, default_rate_per_ton)
SELECT 'Other material (legacy)', 0
WHERE EXISTS (
  SELECT 1 FROM public.trucking_production_entries
  WHERE other_quantity > 0 AND btrim(other_material) = ''
)
ON CONFLICT DO NOTHING;

-- Snapshot the old per-day prices for every existing material. Alumina and silica
-- used the same historical shale rate; they become separately editable after this.
INSERT INTO public.trucking_production_workday_material_rates (work_date, material_id, rate_per_ton)
SELECT d.work_date, m.id,
  CASE m.name
    WHEN 'Ashgrove' THEN d.ashgrove_rate
    WHEN 'GP/ASG R.M.' THEN d.gp_rate
    WHEN 'Alumina shale' THEN d.shale_rate
    WHEN 'Silica shale' THEN d.shale_rate
    ELSE m.default_rate_per_ton
  END
FROM public.trucking_production_days d
CROSS JOIN public.trucking_production_materials m
WHERE m.name IN ('Ashgrove', 'Alumina shale', 'Silica shale', 'GP/ASG R.M.');

-- Existing workdays receive only dispatches already used on that day. The UI will
-- offer the admin a choice before adding any later catalog dispatch to an old day.
INSERT INTO public.trucking_production_workday_dispatch_goals (work_date, dispatch_id, load_goal)
SELECT DISTINCT e.work_date, dp.id, dp.default_load_goal
FROM public.trucking_production_entries e
JOIN public.trucking_production_dispatches dp ON dp.name = CASE e.dispatch_route
  WHEN 'ashgrove' THEN 'GP Ashgrove'
  WHEN 'asg_rm' THEN 'ASG R.M.'
  WHEN 'alumina_silica' THEN 'Amrize Alumina / Silica'
  WHEN 'us_lime' THEN 'Amrize US Lime'
  WHEN 'other' THEN 'Other / no dispatch goal'
END
WHERE e.dispatch_route IS NOT NULL;

-- Copy used material quantities so historical entries open with the materials that
-- were actually hauled instead of cluttering the new form with zero-value lines.
INSERT INTO public.trucking_production_entry_materials (entry_id, material_id, tons)
SELECT e.id, m.id, e.ashgrove_tons
FROM public.trucking_production_entries e JOIN public.trucking_production_materials m ON m.name = 'Ashgrove' WHERE e.ashgrove_tons > 0
UNION ALL
SELECT e.id, m.id, e.alumina_tons
FROM public.trucking_production_entries e JOIN public.trucking_production_materials m ON m.name = 'Alumina shale' WHERE e.alumina_tons > 0
UNION ALL
SELECT e.id, m.id, e.silica_tons
FROM public.trucking_production_entries e JOIN public.trucking_production_materials m ON m.name = 'Silica shale' WHERE e.silica_tons > 0
UNION ALL
SELECT e.id, m.id, e.gp_tons
FROM public.trucking_production_entries e JOIN public.trucking_production_materials m ON m.name = 'GP/ASG R.M.' WHERE e.gp_tons > 0;

INSERT INTO public.trucking_production_workday_material_rates (work_date, material_id, rate_per_ton)
SELECT DISTINCT e.work_date, m.id, m.default_rate_per_ton
FROM public.trucking_production_entries e
JOIN public.trucking_production_materials m
  ON m.name = CASE WHEN btrim(e.other_material) <> '' THEN btrim(e.other_material) ELSE 'Other material (legacy)' END
WHERE e.other_quantity > 0 OR btrim(e.other_material) <> ''
ON CONFLICT (work_date, material_id) DO NOTHING;

INSERT INTO public.trucking_production_entry_materials (entry_id, material_id, tons)
SELECT e.id, m.id, e.other_quantity
FROM public.trucking_production_entries e
JOIN public.trucking_production_materials m
  ON m.name = CASE WHEN btrim(e.other_material) <> '' THEN btrim(e.other_material) ELSE 'Other material (legacy)' END
WHERE e.other_quantity > 0 OR btrim(e.other_material) <> '';

INSERT INTO public.trucking_production_entry_dispatches (entry_id, dispatch_id, loads)
SELECT e.id, dp.id, COALESCE(e.dispatch_loads, 0)
FROM public.trucking_production_entries e
JOIN public.trucking_production_dispatches dp ON dp.name = CASE e.dispatch_route
  WHEN 'ashgrove' THEN 'GP Ashgrove'
  WHEN 'asg_rm' THEN 'ASG R.M.'
  WHEN 'alumina_silica' THEN 'Amrize Alumina / Silica'
  WHEN 'us_lime' THEN 'Amrize US Lime'
  WHEN 'other' THEN 'Other / no dispatch goal'
END
WHERE e.dispatch_route IS NOT NULL;

INSERT INTO public.trucking_production_entry_customers (entry_id, customer_id, tons, loads, rate_per_ton)
SELECT id, production_customer_id, customer_tons, customer_loads, customer_rate_per_ton
FROM public.trucking_production_entries
WHERE production_customer_id IS NOT NULL;

UPDATE public.trucking_production_entries SET production_details_version = 2;

INSERT INTO public.trucking_production_suggestions (kind, value)
SELECT 'truck', btrim(truck) FROM public.trucking_production_entries WHERE btrim(truck) <> ''
UNION SELECT 'equipment', btrim(equipment) FROM public.trucking_production_entries WHERE btrim(equipment) <> ''
UNION SELECT 'driver', btrim(driver) FROM public.trucking_production_entries WHERE btrim(driver) <> ''
UNION SELECT 'excavation', btrim(excavation) FROM public.trucking_production_entries WHERE btrim(excavation) <> ''
ON CONFLICT DO NOTHING;

CREATE FUNCTION public.add_trucking_workday_catalog_defaults(p_work_date date)
RETURNS TABLE (materials_added integer, dispatches_added integer)
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_materials integer;
  v_dispatches integer;
BEGIN
  IF NOT (SELECT public.is_admin()) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.trucking_production_days WHERE work_date = p_work_date) THEN
    RAISE EXCEPTION 'Production day does not exist' USING ERRCODE = '23503';
  END IF;

  INSERT INTO public.trucking_production_workday_material_rates (work_date, material_id, rate_per_ton)
  SELECT p_work_date, m.id, m.default_rate_per_ton
  FROM public.trucking_production_materials m
  WHERE m.active
  ON CONFLICT (work_date, material_id) DO NOTHING;
  GET DIAGNOSTICS v_materials = ROW_COUNT;

  INSERT INTO public.trucking_production_workday_dispatch_goals (work_date, dispatch_id, load_goal)
  SELECT p_work_date, d.id, d.default_load_goal
  FROM public.trucking_production_dispatches d
  WHERE d.active
  ON CONFLICT (work_date, dispatch_id) DO NOTHING;
  GET DIAGNOSTICS v_dispatches = ROW_COUNT;

  RETURN QUERY SELECT v_materials, v_dispatches;
END;
$$;
REVOKE ALL ON FUNCTION public.add_trucking_workday_catalog_defaults(date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_trucking_workday_catalog_defaults(date) TO authenticated;

CREATE FUNCTION public.snapshot_trucking_workday_catalog()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.trucking_production_workday_material_rates (work_date, material_id, rate_per_ton)
  SELECT NEW.work_date, id, default_rate_per_ton FROM public.trucking_production_materials WHERE active;
  INSERT INTO public.trucking_production_workday_dispatch_goals (work_date, dispatch_id, load_goal)
  SELECT NEW.work_date, id, default_load_goal FROM public.trucking_production_dispatches WHERE active;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trucking_production_snapshot_catalog
  AFTER INSERT ON public.trucking_production_days
  FOR EACH ROW EXECUTE FUNCTION public.snapshot_trucking_workday_catalog();

CREATE FUNCTION public.save_trucking_production_day(
  p_work_date date,
  p_revenue_goal numeric,
  p_material_rates jsonb,
  p_dispatch_goals jsonb
)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  IF NOT (SELECT public.is_admin()) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.trucking_production_days (work_date, revenue_goal, ashgrove_rate, gp_rate, shale_rate)
  VALUES (p_work_date, p_revenue_goal, 0, 0, 0)
  ON CONFLICT (work_date) DO UPDATE SET revenue_goal = EXCLUDED.revenue_goal;

  IF jsonb_typeof(COALESCE(p_material_rates, '[]'::jsonb)) <> 'array'
    OR jsonb_typeof(COALESCE(p_dispatch_goals, '[]'::jsonb)) <> 'array' THEN
    RAISE EXCEPTION 'Rates and goals must be arrays' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.trucking_production_workday_material_rates (work_date, material_id, rate_per_ton)
  SELECT p_work_date, (x->>'material_id')::uuid, (x->>'rate_per_ton')::numeric
  FROM jsonb_array_elements(COALESCE(p_material_rates, '[]'::jsonb)) x
  ON CONFLICT (work_date, material_id) DO UPDATE SET rate_per_ton = EXCLUDED.rate_per_ton;
  INSERT INTO public.trucking_production_workday_dispatch_goals (work_date, dispatch_id, load_goal)
  SELECT p_work_date, (x->>'dispatch_id')::uuid, (x->>'load_goal')::integer
  FROM jsonb_array_elements(COALESCE(p_dispatch_goals, '[]'::jsonb)) x
  ON CONFLICT (work_date, dispatch_id) DO UPDATE SET load_goal = EXCLUDED.load_goal;
END;
$$;
REVOKE ALL ON FUNCTION public.save_trucking_production_day(date, numeric, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_trucking_production_day(date, numeric, jsonb, jsonb) TO authenticated;

CREATE FUNCTION public.remember_trucking_production_suggestions()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.trucking_production_suggestions (kind, value)
  SELECT x.kind, btrim(x.value)
  FROM (VALUES ('truck', NEW.truck), ('equipment', NEW.equipment), ('driver', NEW.driver), ('excavation', NEW.excavation)) x(kind, value)
  WHERE btrim(x.value) <> ''
  ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trucking_production_remember_suggestions
  AFTER INSERT OR UPDATE OF truck, equipment, driver, excavation ON public.trucking_production_entries
  FOR EACH ROW EXECUTE FUNCTION public.remember_trucking_production_suggestions();

CREATE OR REPLACE VIEW public.trucking_production_results WITH (security_invoker = true) AS
SELECT e.id, e.work_date, e.truck, e.equipment, e.driver, e.loads, e.work_notes,
  e.ashgrove_tons, e.alumina_tons, e.silica_tons, e.gp_tons,
  e.other_material, e.other_quantity, e.excavation, e.customer_tons,
  e.customer_loads, e.adjustment, e.gross_override, e.driver_pay,
  COALESCE(e.gross_override,
    CASE WHEN e.production_details_version = 2 THEN
      COALESCE((SELECT sum(em.tons * wr.rate_per_ton)
        FROM public.trucking_production_entry_materials em
        JOIN public.trucking_production_workday_material_rates wr
          ON wr.material_id = em.material_id AND wr.work_date = e.work_date
        WHERE em.entry_id = e.id), 0)
      + COALESCE((SELECT sum(ec.tons * ec.rate_per_ton)
        FROM public.trucking_production_entry_customers ec WHERE ec.entry_id = e.id), 0)
      + e.adjustment
    ELSE e.ashgrove_tons * d.ashgrove_rate + e.gp_tons * d.gp_rate
      + (e.alumina_tons + e.silica_tons) * d.shale_rate
      + e.customer_tons * COALESCE(e.customer_rate_per_ton, 0) + e.adjustment
    END) AS gross,
  CASE WHEN btrim(e.driver) = '' THEN 0
    WHEN EXISTS (
      SELECT 1 FROM public.trucking_production_entry_dispatches ed
      JOIN public.trucking_production_workday_dispatch_goals wg
        ON wg.dispatch_id = ed.dispatch_id AND wg.work_date = e.work_date
      WHERE ed.entry_id = e.id AND wg.load_goal > 0
    ) THEN (SELECT max(wg.load_goal)
      FROM public.trucking_production_entry_dispatches ed
      JOIN public.trucking_production_workday_dispatch_goals wg
        ON wg.dispatch_id = ed.dispatch_id AND wg.work_date = e.work_date
      WHERE ed.entry_id = e.id)
    WHEN e.alumina_tons + e.silica_tons > 0 THEN 8
    WHEN e.ashgrove_tons + e.gp_tons > 0 THEN 5
    ELSE 0 END AS load_goal,
  e.production_customer_id, e.customer_rate_per_ton, e.dispatch_route, e.dispatch_loads
FROM public.trucking_production_entries e
JOIN public.trucking_production_days d USING (work_date);

CREATE OR REPLACE VIEW public.trucking_production_daily WITH (security_invoker = true) AS
SELECT d.*, COALESCE(t.gross, 0) AS gross, COALESCE(t.loads, 0) AS loads,
  COALESCE(t.target_rows, 0) AS target_rows, COALESCE(t.met_rows, 0) AS met_rows,
  COALESCE(t.missing_loads, 0) AS missing_loads
FROM public.trucking_production_days d
LEFT JOIN LATERAL (
  SELECT sum(r.gross) AS gross, sum(r.loads) AS loads,
    count(*) FILTER (WHERE r.load_goal > 0) AS target_rows,
    count(*) FILTER (WHERE r.load_goal > 0 AND r.loads >= r.load_goal) AS met_rows,
    sum(greatest(0, r.load_goal - r.loads)) AS missing_loads
  FROM public.trucking_production_results r WHERE r.work_date = d.work_date
) t ON true;

CREATE OR REPLACE VIEW public.trucking_driver_productivity WITH (security_invoker = true) AS
WITH assigned AS (
  SELECT e.work_date, lower(btrim(e.driver)) AS driver_key, btrim(e.driver) AS driver,
    dp.name AS route, ed.loads AS eligible_loads, wg.load_goal AS goal, false AS needs_review
  FROM public.trucking_production_entries e
  JOIN public.trucking_production_entry_dispatches ed ON ed.entry_id = e.id
  JOIN public.trucking_production_dispatches dp ON dp.id = ed.dispatch_id
  JOIN public.trucking_production_workday_dispatch_goals wg
    ON wg.work_date = e.work_date AND wg.dispatch_id = ed.dispatch_id
  WHERE btrim(e.driver) <> '' AND extract(isodow FROM e.work_date) <> 6 AND wg.load_goal > 0
), legacy_classified AS (
  SELECT e.work_date, btrim(e.driver) AS driver, e.loads, e.dispatch_loads, e.dispatch_route,
    CASE WHEN e.alumina_tons + e.silica_tons > 0 THEN 'Amrize Alumina / Silica'
         WHEN e.ashgrove_tons > 0 THEN 'GP Ashgrove'
         WHEN e.gp_tons > 0 THEN 'ASG R.M.'
         WHEN e.production_customer_id = '9b5bcdad-2814-42c8-86e6-7a7853441f3a' AND e.customer_tons > 0 THEN 'Amrize US Lime'
    END AS historical_route,
    (e.ashgrove_tons > 0)::int + (e.gp_tons > 0)::int + (e.alumina_tons + e.silica_tons > 0)::int
      + (e.customer_tons > 0 OR e.customer_loads > 0 OR e.production_customer_id IS NOT NULL)::int AS categories,
    e.other_quantity > 0 OR btrim(e.other_material) <> '' OR btrim(e.excavation) <> '' AS has_other_work
  FROM public.trucking_production_entries e
  WHERE btrim(e.driver) <> '' AND extract(isodow FROM e.work_date) <> 6
    AND NOT EXISTS (SELECT 1 FROM public.trucking_production_entry_dispatches ed WHERE ed.entry_id = e.id)
), legacy_scored AS (
  SELECT work_date, driver,
    COALESCE(CASE dispatch_route
      WHEN 'ashgrove' THEN 'GP Ashgrove'
      WHEN 'asg_rm' THEN 'ASG R.M.'
      WHEN 'alumina_silica' THEN 'Amrize Alumina / Silica'
      WHEN 'us_lime' THEN 'Amrize US Lime'
      WHEN 'other' THEN 'Other / no dispatch goal'
    END, historical_route) AS route,
    COALESCE(dispatch_loads, loads) AS eligible_loads,
    CASE WHEN dispatch_route = 'ashgrove' THEN 5
         WHEN dispatch_route = 'asg_rm' THEN 5
         WHEN dispatch_route = 'alumina_silica' THEN 8
         WHEN dispatch_route = 'us_lime' THEN 5
         WHEN dispatch_route = 'other' THEN 0
         WHEN historical_route = 'Amrize Alumina / Silica' THEN 8
         WHEN historical_route IS NOT NULL THEN 5
         ELSE 0 END AS goal,
    dispatch_route IS NULL AND historical_route IS NOT NULL AND (categories <> 1 OR has_other_work) AS needs_review
  FROM legacy_classified
), scored AS (
  SELECT work_date, driver_key, driver, route, eligible_loads, goal, needs_review FROM assigned
  UNION ALL
  SELECT work_date, lower(driver), driver, route, eligible_loads, goal, needs_review
  FROM legacy_scored WHERE route IS NOT NULL AND route <> 'Other / no dispatch goal' AND goal > 0
)
SELECT work_date, driver_key, min(driver) AS driver,
  array_agg(DISTINCT route ORDER BY route) AS routes,
  sum(eligible_loads)::bigint AS loads,
  max(goal) AS goal,
  bool_or(needs_review) AS needs_review
FROM scored
GROUP BY work_date, driver_key;

REVOKE ALL ON public.trucking_production_results, public.trucking_production_daily,
  public.trucking_driver_productivity FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.trucking_production_results, public.trucking_production_daily,
  public.trucking_driver_productivity TO authenticated;

CREATE FUNCTION public.save_trucking_production_entry(
  p_work_date date,
  p_id uuid,
  p_entry jsonb,
  p_materials jsonb,
  p_dispatches jsonb,
  p_customers jsonb
)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  v_id uuid;
  v_loads integer;
BEGIN
  IF NOT (SELECT public.is_admin()) THEN
    RAISE EXCEPTION 'Admin access required' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.trucking_production_days WHERE work_date = p_work_date) THEN
    RAISE EXCEPTION 'Production day does not exist' USING ERRCODE = '23503';
  END IF;
  IF jsonb_typeof(COALESCE(p_materials, '[]'::jsonb)) <> 'array'
    OR jsonb_typeof(COALESCE(p_dispatches, '[]'::jsonb)) <> 'array'
    OR jsonb_typeof(COALESCE(p_customers, '[]'::jsonb)) <> 'array' THEN
    RAISE EXCEPTION 'Entry details must be arrays' USING ERRCODE = '22023';
  END IF;
  v_loads := COALESCE((p_entry->>'loads')::integer, 0);
  IF (SELECT COALESCE(sum((x->>'loads')::integer), 0)
      FROM jsonb_array_elements(COALESCE(p_dispatches, '[]'::jsonb)) x) > v_loads THEN
    RAISE EXCEPTION 'Dispatch loads cannot exceed total loads' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(COALESCE(p_dispatches, '[]'::jsonb)) x
    JOIN public.trucking_production_workday_dispatch_goals wg
      ON wg.work_date = p_work_date AND wg.dispatch_id = (x->>'dispatch_id')::uuid
    WHERE wg.load_goal > 0
  ) AND NULLIF(btrim(p_entry->>'driver'), '') IS NULL THEN
    RAISE EXCEPTION 'Enter the driver assigned to this dispatch' USING ERRCODE = '23514';
  END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(COALESCE(p_materials, '[]'::jsonb)) x
    WHERE NOT EXISTS (
      SELECT 1 FROM public.trucking_production_workday_material_rates wr
      WHERE wr.work_date = p_work_date AND wr.material_id = (x->>'material_id')::uuid
    )
  ) THEN RAISE EXCEPTION 'Material is not configured for this workday' USING ERRCODE = '23503'; END IF;
  IF EXISTS (
    SELECT 1 FROM jsonb_array_elements(COALESCE(p_dispatches, '[]'::jsonb)) x
    WHERE NOT EXISTS (
      SELECT 1 FROM public.trucking_production_workday_dispatch_goals wg
      WHERE wg.work_date = p_work_date AND wg.dispatch_id = (x->>'dispatch_id')::uuid
    )
  ) THEN RAISE EXCEPTION 'Dispatch is not configured for this workday' USING ERRCODE = '23503'; END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.trucking_production_entries
      (work_date, truck, equipment, driver, loads, work_notes, excavation, adjustment, gross_override, driver_pay, production_details_version)
    VALUES (
      p_work_date, btrim(p_entry->>'truck'), COALESCE(btrim(p_entry->>'equipment'), ''),
      COALESCE(btrim(p_entry->>'driver'), ''), v_loads, COALESCE(btrim(p_entry->>'work_notes'), ''),
      COALESCE(btrim(p_entry->>'excavation'), ''), COALESCE((p_entry->>'adjustment')::numeric, 0),
      (p_entry->>'gross_override')::numeric, (p_entry->>'driver_pay')::numeric, 2
    ) RETURNING id INTO v_id;
  ELSE
    UPDATE public.trucking_production_entries SET
      truck = btrim(p_entry->>'truck'), equipment = COALESCE(btrim(p_entry->>'equipment'), ''),
      driver = COALESCE(btrim(p_entry->>'driver'), ''), loads = v_loads,
      work_notes = COALESCE(btrim(p_entry->>'work_notes'), ''),
      excavation = COALESCE(btrim(p_entry->>'excavation'), ''),
      adjustment = COALESCE((p_entry->>'adjustment')::numeric, 0),
      gross_override = (p_entry->>'gross_override')::numeric,
      driver_pay = (p_entry->>'driver_pay')::numeric,
      production_details_version = 2
    WHERE id = p_id AND work_date = p_work_date
    RETURNING id INTO v_id;
    IF v_id IS NULL THEN RAISE EXCEPTION 'Entry not found for this workday' USING ERRCODE = 'P0002'; END IF;
    DELETE FROM public.trucking_production_entry_materials WHERE entry_id = v_id;
    DELETE FROM public.trucking_production_entry_dispatches WHERE entry_id = v_id;
    DELETE FROM public.trucking_production_entry_customers ec
    WHERE ec.entry_id = v_id AND NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(COALESCE(p_customers, '[]'::jsonb)) x
      WHERE (x->>'customer_id')::uuid = ec.customer_id
    );
  END IF;

  INSERT INTO public.trucking_production_entry_materials (entry_id, material_id, tons)
  SELECT v_id, (x->>'material_id')::uuid, (x->>'tons')::numeric
  FROM jsonb_array_elements(COALESCE(p_materials, '[]'::jsonb)) x;
  INSERT INTO public.trucking_production_entry_dispatches (entry_id, dispatch_id, loads)
  SELECT v_id, (x->>'dispatch_id')::uuid, (x->>'loads')::integer
  FROM jsonb_array_elements(COALESCE(p_dispatches, '[]'::jsonb)) x;
  INSERT INTO public.trucking_production_entry_customers (entry_id, customer_id, tons, loads, rate_per_ton)
  SELECT v_id, (x->>'customer_id')::uuid, (x->>'tons')::numeric, (x->>'loads')::integer,
    COALESCE(saved.rate_per_ton, c.rate_per_ton)
  FROM jsonb_array_elements(COALESCE(p_customers, '[]'::jsonb)) x
  LEFT JOIN public.trucking_production_entry_customers saved
    ON saved.entry_id = v_id AND saved.customer_id = (x->>'customer_id')::uuid
  JOIN public.trucking_production_customers c ON c.id = (x->>'customer_id')::uuid
  ON CONFLICT (entry_id, customer_id) DO UPDATE SET tons = EXCLUDED.tons, loads = EXCLUDED.loads;
  RETURN v_id;
END;
$$;
REVOKE ALL ON FUNCTION public.save_trucking_production_entry(date, uuid, jsonb, jsonb, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_trucking_production_entry(date, uuid, jsonb, jsonb, jsonb, jsonb) TO authenticated;
