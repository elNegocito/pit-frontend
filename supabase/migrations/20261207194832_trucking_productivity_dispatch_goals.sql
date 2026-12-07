-- Score a driver's daily productivity against every dispatch goal, not only
-- the largest goal among the dispatches they worked.
CREATE OR REPLACE VIEW public.trucking_driver_productivity WITH (security_invoker = true) AS
WITH assigned_raw AS (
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
), scored_rows AS (
  SELECT work_date, driver_key, driver, route, eligible_loads, goal, needs_review FROM assigned_raw
  UNION ALL
  SELECT work_date, lower(driver), driver, route, eligible_loads, goal, needs_review
  FROM legacy_scored WHERE route IS NOT NULL AND route <> 'Other / no dispatch goal' AND goal > 0
), route_scored AS (
  -- A dispatch goal belongs to a route for the whole driver-day. Combine
  -- duplicate entries on that route before checking whether its goal was met.
  SELECT work_date, driver_key, min(driver) AS driver, route,
    sum(eligible_loads)::bigint AS dispatch_loads,
    max(goal)::integer AS dispatch_goal,
    bool_or(needs_review) AS needs_review
  FROM scored_rows
  GROUP BY work_date, driver_key, route
)
SELECT work_date, driver_key, min(driver) AS driver,
  array_agg(DISTINCT route ORDER BY route) AS routes,
  sum(dispatch_loads)::bigint AS loads,
  sum(dispatch_goal)::integer AS goal,
  bool_or(needs_review) AS needs_review,
  count(*) FILTER (WHERE NOT needs_review AND dispatch_loads >= dispatch_goal)::integer AS dispatches_met,
  count(*) FILTER (WHERE NOT needs_review)::integer AS dispatches_evaluated
FROM route_scored
GROUP BY work_date, driver_key;

REVOKE ALL ON public.trucking_driver_productivity FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.trucking_driver_productivity TO authenticated;
