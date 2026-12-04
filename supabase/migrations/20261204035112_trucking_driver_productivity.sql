ALTER TABLE public.trucking_production_entries
  ADD COLUMN dispatch_route text CHECK (dispatch_route IN ('ashgrove', 'asg_rm', 'alumina_silica', 'us_lime', 'other')),
  ADD COLUMN dispatch_loads integer,
  ADD CONSTRAINT production_dispatch_load_count CHECK (
    CASE WHEN dispatch_route IS NULL OR dispatch_route = 'other' THEN dispatch_loads IS NULL
    ELSE dispatch_loads IS NOT NULL AND dispatch_loads BETWEEN 0 AND loads END
  );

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
  e.production_customer_id, e.customer_rate_per_ton, e.dispatch_route, e.dispatch_loads
FROM public.trucking_production_entries e
JOIN public.trucking_production_days d USING (work_date);

CREATE VIEW public.trucking_driver_productivity WITH (security_invoker = true) AS
WITH classified AS (
  SELECT work_date, btrim(driver) AS driver, loads, dispatch_loads, dispatch_route,
    CASE WHEN alumina_tons + silica_tons > 0 THEN 'alumina_silica'
         WHEN ashgrove_tons > 0 THEN 'ashgrove'
         WHEN gp_tons > 0 THEN 'asg_rm'
         WHEN production_customer_id = '9b5bcdad-2814-42c8-86e6-7a7853441f3a' AND customer_tons > 0 THEN 'us_lime'
    END AS historical_route,
    (ashgrove_tons > 0)::int + (gp_tons > 0)::int + (alumina_tons + silica_tons > 0)::int
      + (customer_tons > 0 OR customer_loads > 0 OR production_customer_id IS NOT NULL)::int AS categories,
    other_quantity > 0 OR btrim(other_material) <> '' OR btrim(excavation) <> '' AS has_other_work
  FROM public.trucking_production_entries
  WHERE btrim(driver) <> '' AND extract(isodow FROM work_date) <> 6
), scored AS (
  SELECT work_date, driver,
    COALESCE(dispatch_route, historical_route) AS route,
    COALESCE(dispatch_loads, loads) AS eligible_loads,
    dispatch_route IS NULL AND historical_route IS NOT NULL AND (categories <> 1 OR has_other_work) AS needs_review
  FROM classified
)
SELECT work_date, lower(driver) AS driver_key, min(driver) AS driver,
  array_agg(DISTINCT route ORDER BY route) AS routes,
  sum(eligible_loads)::bigint AS loads,
  max(CASE WHEN route = 'alumina_silica' THEN 8 ELSE 5 END) AS goal,
  bool_or(needs_review) AS needs_review
FROM scored
WHERE route IS NOT NULL AND route <> 'other'
GROUP BY work_date, lower(driver);

REVOKE ALL ON public.trucking_driver_productivity FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.trucking_driver_productivity TO authenticated;
