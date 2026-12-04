-- Local demo only. Use psql -v ON_ERROR_STOP=1 after applying migrations.
-- Dates that already exist are left untouched (including on a second run).
BEGIN;

INSERT INTO public.trucking_production_customers (id, name, rate_per_ton)
VALUES ('ce2d5226-3217-43bc-bcef-80729210f703', 'Demo · Hill Country Materials', 13.25)
ON CONFLICT DO NOTHING;

WITH new_days AS (
  INSERT INTO public.trucking_production_days (work_date, revenue_goal, ashgrove_rate, gp_rate, shale_rate)
  VALUES
    ('2026-11-23', 3300, 10.50, 12, 5.95),
    ('2026-11-24', 3600, 10.50, 12, 5.95),
    ('2026-11-28',    0, 10.50, 12, 5.95),
    ('2026-11-30', 4000, 10.50, 12, 5.95),
    ('2026-12-01', 4000, 10.50, 12, 5.95),
    ('2026-12-02', 4000, 10.50, 12, 5.95)
  ON CONFLICT (work_date) DO NOTHING
  RETURNING work_date
),
demo AS (
  SELECT *
  FROM (VALUES
    -- Two trucks / routes for one driver; their daily goal is the higher one (8).
    ('2026-11-23', 'DEMO-01', 'Demo Alex',    5, 'ashgrove',          5, 124.5,   0,   0,   0, NULL,       0, 0,   0),
    ('2026-11-23', 'DEMO-02', 'Demo Alex',    4, 'alumina_silica',    3,     0,  72,   0,   0, NULL,       0, 0,   0),
    ('2026-11-23', 'DEMO-03', 'Demo Jordan',  4, 'asg_rm',            4,     0,   0,   0, 101, NULL,       0, 0,   0),
    ('2026-11-24', 'DEMO-01', 'Demo Alex',    7, 'alumina_silica',    7,     0,   0, 170,   0, NULL,       0, 0,  25),
    ('2026-11-24', 'DEMO-04', 'Demo Morgan',  5, 'us_lime',           5,     0,   0,   0,   0, 'Amrize US Lime', 121, 5, 0),
    ('2026-11-24', 'DEMO-03', 'Demo Jordan',  6, 'ashgrove',          6,   148,   0,   0,   0, NULL,       0, 0,   0),
    -- Saturday gross counts in production, but the day is not scored for productivity.
    ('2026-11-28', 'DEMO-04', 'Demo Morgan',  3, 'us_lime',           3,     0,   0,   0,   0, 'Amrize US Lime', 72, 3, 0),
    ('2026-11-30', 'DEMO-01', 'Demo Alex',    6, 'ashgrove',          6,   155,   0,   0,   0, NULL,       0, 0,   0),
    ('2026-11-30', 'DEMO-03', 'Demo Jordan',  4, 'asg_rm',            4,     0,   0,   0, 102, NULL,       0, 0,   0),
    -- Historical mixed dispatch is flagged as needing review.
    ('2026-11-30', 'DEMO-05', 'Demo Taylor',  6, NULL,             NULL,    63,   0,   0,  90, NULL,       0, 0,   0),
    ('2026-12-01', 'DEMO-02', 'Demo Alex',    8, 'alumina_silica',    8,     0, 100,  94,   0, NULL,       0, 0,   0),
    ('2026-12-01', 'DEMO-04', 'Demo Morgan',  5, 'us_lime',           5,     0,   0,   0,   0, 'Amrize US Lime', 124, 5, 0),
    ('2026-12-01', 'DEMO-06', 'Demo Casey',   3, 'other',          NULL,     0,   0,   0,   0, 'Demo · Hill Country Materials', 75, 3, 0),
    ('2026-12-02', 'DEMO-01', 'Demo Alex',    5, 'ashgrove',          5,   125,   0,   0,   0, NULL,       0, 0,   0),
    ('2026-12-02', 'DEMO-03', 'Demo Jordan',  0, 'asg_rm',            0,     0,   0,   0,   0, NULL,       0, 0,   0),
    ('2026-12-02', 'DEMO-04', 'Demo Morgan',  6, 'us_lime',           6,     0,   0,   0,   0, 'Amrize US Lime', 150, 6, -15)
  ) AS v(day, truck, driver, loads, route, dispatch_loads, ashgrove, alumina, silica, gp, customer, customer_tons, customer_loads, adjustment)
)
INSERT INTO public.trucking_production_entries
  (work_date, truck, equipment, driver, loads, work_notes, dispatch_route, dispatch_loads,
   ashgrove_tons, alumina_tons, silica_tons, gp_tons, production_customer_id, customer_tons, customer_loads, adjustment)
SELECT n.work_date, d.truck, 'End dump', d.driver, d.loads, 'Local demo', d.route, d.dispatch_loads,
  d.ashgrove, d.alumina, d.silica, d.gp, c.id, d.customer_tons, d.customer_loads, d.adjustment
FROM demo d
JOIN new_days n ON n.work_date = d.day::date
LEFT JOIN public.trucking_production_customers c ON c.name = d.customer;

COMMIT;
