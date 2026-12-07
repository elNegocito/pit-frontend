-- Run against a local database after applying migrations; fixtures roll back.
BEGIN;
INSERT INTO auth.users (id, email) VALUES
  ('b5000000-0000-0000-0000-000000000001', 'test-trucking-admin@example.invalid'),
  ('b5000000-0000-0000-0000-000000000002', 'test-trucking-operator@example.invalid');
INSERT INTO public.profiles (id, role) VALUES
  ('b5000000-0000-0000-0000-000000000001', 'admin'),
  ('b5000000-0000-0000-0000-000000000002', 'operator');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'b5000000-0000-0000-0000-000000000001', true);

INSERT INTO public.trucking_production_days VALUES
  ('2088-10-01', 300, 10.5, 12, 5.95),
  ('2088-10-02', 0, 10.5, 12, 5.95);

INSERT INTO public.trucking_production_entries
  (work_date, truck, driver, loads, dispatch_route, dispatch_loads, ashgrove_tons, gp_tons, silica_tons)
VALUES
  ('2088-10-01', 'A', ' First Driver ', 8, 'ashgrove', 3, 20, 0, 0),
  ('2088-10-01', 'B', 'first driver', 4, 'alumina_silica', 4, 0, 0, 20),
  ('2088-10-01', 'C', 'First Driver', 12, 'other', NULL, 0, 0, 0),
  ('2088-10-01', 'D', 'Lime Driver', 0, 'us_lime', 0, 0, 0, 0),
  ('2088-10-01', 'E', 'Legacy RM', 5, NULL, NULL, 0, 20, 0),
  ('2088-10-01', 'F', 'Legacy Mixed', 8, NULL, NULL, 20, 20, 0),
  ('2088-10-02', 'G', 'First Driver', 4, 'ashgrove', 4, 20, 0, 0);

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM public.trucking_driver_productivity WHERE driver_key = 'first driver'
      AND loads = 7 AND goal = 13 AND dispatches_met = 0 AND dispatches_evaluated = 2 AND NOT needs_review)
    OR (SELECT count(*) FROM public.trucking_driver_productivity WHERE driver_key = 'first driver') <> 1
    OR NOT EXISTS (SELECT FROM public.trucking_driver_productivity WHERE driver_key = 'lime driver' AND loads = 0 AND goal = 5 AND dispatches_met = 0 AND dispatches_evaluated = 1)
    OR NOT EXISTS (SELECT FROM public.trucking_driver_productivity WHERE driver_key = 'legacy rm' AND loads = 5 AND goal = 5 AND dispatches_met = 1 AND dispatches_evaluated = 1)
    OR NOT EXISTS (SELECT FROM public.trucking_driver_productivity WHERE driver_key = 'legacy mixed' AND needs_review)
    OR EXISTS (SELECT FROM public.trucking_driver_productivity WHERE work_date = '2088-10-02')
    OR NOT EXISTS (SELECT FROM public.trucking_production_daily WHERE work_date = '2088-10-02' AND loads = 4 AND gross = 210) THEN
    RAISE EXCEPTION 'Unexpected scored loads, goals, or Saturday production';
  END IF;
  BEGIN
    UPDATE public.trucking_production_entries SET dispatch_loads = 9 WHERE truck = 'A';
    RAISE EXCEPTION 'Dispatch count greater than total was accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;

SELECT set_config('request.jwt.claim.sub', 'b5000000-0000-0000-0000-000000000002', true);
DO $$
BEGIN
  IF EXISTS (SELECT FROM public.trucking_driver_productivity) THEN
    RAISE EXCEPTION 'Non-admin can read driver productivity';
  END IF;
END $$;
ROLLBACK;
