-- Run on a migrated local clone. All catalog/workday/entry fixtures are rolled back.
BEGIN;
INSERT INTO auth.users (id, email) VALUES
  ('b6000000-0000-0000-0000-000000000001', 'test-production-catalog-admin@example.invalid'),
  ('b6000000-0000-0000-0000-000000000002', 'test-production-catalog-operator@example.invalid');
INSERT INTO public.profiles (id, role) VALUES
  ('b6000000-0000-0000-0000-000000000001', 'admin'),
  ('b6000000-0000-0000-0000-000000000002', 'operator');
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', 'b6000000-0000-0000-0000-000000000001', true);

INSERT INTO public.trucking_production_days (work_date, revenue_goal, ashgrove_rate, gp_rate, shale_rate)
VALUES ('2088-10-01', 300, 0, 0, 0);

INSERT INTO public.trucking_production_materials (name, default_rate_per_ton)
VALUES ('Catalog test sand', 9.25);
INSERT INTO public.trucking_production_dispatches (name, default_load_goal)
VALUES ('Catalog test route', 6);

DO $$
DECLARE
  v_old_date date := '2088-10-01';
  v_new_material uuid;
  v_new_dispatch uuid;
  v_ashgrove uuid;
  v_gp uuid;
  v_rm uuid;
  v_alumina uuid;
  v_customer_a uuid;
  v_customer_b uuid;
  v_saved uuid;
  v_fulfilled uuid;
  v_partial uuid;
BEGIN
  SELECT id INTO v_new_material FROM public.trucking_production_materials WHERE name = 'Catalog test sand';
  SELECT id INTO v_new_dispatch FROM public.trucking_production_dispatches WHERE name = 'Catalog test route';
  IF EXISTS (SELECT 1 FROM public.trucking_production_workday_material_rates WHERE work_date = v_old_date AND material_id = v_new_material)
    OR EXISTS (SELECT 1 FROM public.trucking_production_workday_dispatch_goals WHERE work_date = v_old_date AND dispatch_id = v_new_dispatch) THEN
    RAISE EXCEPTION 'Adding catalog items must not silently change an existing workday';
  END IF;

  PERFORM * FROM public.add_trucking_workday_catalog_defaults(v_old_date);
  IF NOT EXISTS (SELECT 1 FROM public.trucking_production_workday_material_rates WHERE work_date = v_old_date AND material_id = v_new_material AND rate_per_ton = 9.25)
    OR NOT EXISTS (SELECT 1 FROM public.trucking_production_workday_dispatch_goals WHERE work_date = v_old_date AND dispatch_id = v_new_dispatch AND load_goal = 6) THEN
    RAISE EXCEPTION 'Opting in to missing catalog defaults did not copy their values';
  END IF;

  INSERT INTO public.trucking_production_days (work_date, revenue_goal, ashgrove_rate, gp_rate, shale_rate)
  VALUES ('2088-10-02', 300, 0, 0, 0);
  IF NOT EXISTS (SELECT 1 FROM public.trucking_production_workday_material_rates WHERE work_date = '2088-10-02' AND material_id = v_new_material AND rate_per_ton = 9.25)
    OR NOT EXISTS (SELECT 1 FROM public.trucking_production_workday_dispatch_goals WHERE work_date = '2088-10-02' AND dispatch_id = v_new_dispatch AND load_goal = 6) THEN
    RAISE EXCEPTION 'A newly created workday did not snapshot current catalog defaults';
  END IF;

  SELECT id INTO v_ashgrove FROM public.trucking_production_materials WHERE name = 'Ashgrove';
  SELECT id INTO v_gp FROM public.trucking_production_materials WHERE name = 'GP/ASG R.M.';
  SELECT id INTO v_rm FROM public.trucking_production_dispatches WHERE name = 'ASG R.M.';
  SELECT id INTO v_alumina FROM public.trucking_production_dispatches WHERE name = 'Amrize Alumina / Silica';
  SELECT id INTO v_customer_a FROM public.trucking_production_customers ORDER BY name LIMIT 1;
  INSERT INTO public.trucking_production_customers (name, rate_per_ton) VALUES ('Catalog test customer', 4) RETURNING id INTO v_customer_b;
  PERFORM public.save_trucking_production_day(
    v_old_date, 300,
    jsonb_build_array(jsonb_build_object('material_id', v_ashgrove, 'rate_per_ton', 3), jsonb_build_object('material_id', v_gp, 'rate_per_ton', 4)),
    jsonb_build_array(jsonb_build_object('dispatch_id', v_rm, 'load_goal', 4), jsonb_build_object('dispatch_id', v_alumina, 'load_goal', 7))
  );

  v_saved := public.save_trucking_production_entry(
    v_old_date, NULL,
    '{"truck":"Catalog RPC truck","equipment":"Catalog RPC equipment","driver":"Catalog RPC driver","excavation":"Catalog RPC excavation","work_notes":"Test","loads":8,"adjustment":-5,"gross_override":null,"driver_pay":100}'::jsonb,
    jsonb_build_array(jsonb_build_object('material_id', v_ashgrove, 'tons', 2), jsonb_build_object('material_id', v_gp, 'tons', 3)),
    jsonb_build_array(jsonb_build_object('dispatch_id', v_rm, 'loads', 2), jsonb_build_object('dispatch_id', v_alumina, 'loads', 3)),
    jsonb_build_array(jsonb_build_object('customer_id', v_customer_a, 'tons', 2, 'loads', 1), jsonb_build_object('customer_id', v_customer_b, 'tons', 1, 'loads', 1))
  );
  IF NOT EXISTS (SELECT 1 FROM public.trucking_production_results WHERE id = v_saved AND gross = 39)
    OR NOT EXISTS (SELECT 1 FROM public.trucking_driver_productivity WHERE work_date = v_old_date AND driver_key = 'catalog rpc driver' AND loads = 5 AND goal = 11 AND dispatches_met = 0 AND dispatches_evaluated = 2 AND cardinality(routes) = 2)
    OR (SELECT count(*) FROM public.trucking_production_entry_customers WHERE entry_id = v_saved) <> 2
    OR (SELECT count(*) FROM public.trucking_production_entry_materials WHERE entry_id = v_saved) <> 2
    OR (SELECT count(*) FROM public.trucking_production_entry_dispatches WHERE entry_id = v_saved) <> 2 THEN
    RAISE EXCEPTION 'Multi-line entry total, customer/material lines, or dispatch productivity is incorrect';
  END IF;

  v_fulfilled := public.save_trucking_production_entry(
    v_old_date, NULL,
    '{"truck":"Catalog fulfilled truck","equipment":"","driver":"Catalog fulfilled driver","excavation":"","work_notes":"","loads":11,"adjustment":0,"gross_override":null,"driver_pay":null}'::jsonb,
    '[]'::jsonb,
    jsonb_build_array(jsonb_build_object('dispatch_id', v_rm, 'loads', 4), jsonb_build_object('dispatch_id', v_alumina, 'loads', 7)),
    '[]'::jsonb
  );
  v_partial := public.save_trucking_production_entry(
    v_old_date, NULL,
    '{"truck":"Catalog partial truck","equipment":"","driver":"Catalog partial driver","excavation":"","work_notes":"","loads":11,"adjustment":0,"gross_override":null,"driver_pay":null}'::jsonb,
    '[]'::jsonb,
    jsonb_build_array(jsonb_build_object('dispatch_id', v_rm, 'loads', 5), jsonb_build_object('dispatch_id', v_alumina, 'loads', 6)),
    '[]'::jsonb
  );
  IF NOT EXISTS (SELECT 1 FROM public.trucking_driver_productivity WHERE work_date = v_old_date
      AND driver_key = 'catalog fulfilled driver' AND loads = 11 AND goal = 11 AND dispatches_met = 2 AND dispatches_evaluated = 2)
    OR NOT EXISTS (SELECT 1 FROM public.trucking_driver_productivity WHERE work_date = v_old_date
      AND driver_key = 'catalog partial driver' AND loads = 11 AND goal = 11 AND dispatches_met = 1 AND dispatches_evaluated = 2) THEN
    RAISE EXCEPTION 'Multi-dispatch productivity must count each fulfilled route goal separately';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.trucking_production_suggestions WHERE kind = 'truck' AND value = 'Catalog RPC truck')
    OR NOT EXISTS (SELECT 1 FROM public.trucking_production_suggestions WHERE kind = 'driver' AND value = 'Catalog RPC driver') THEN
    RAISE EXCEPTION 'Entry field suggestions were not saved';
  END IF;

  UPDATE public.trucking_production_customers SET rate_per_ton = 99 WHERE id = v_customer_a;
  UPDATE public.trucking_production_customers SET rate_per_ton = 40 WHERE id = v_customer_b;
  PERFORM public.save_trucking_production_entry(
    v_old_date, v_saved,
    '{"truck":"Catalog RPC truck","equipment":"Catalog RPC equipment","driver":"Catalog RPC driver","excavation":"Catalog RPC excavation","work_notes":"Test","loads":8,"adjustment":-5,"gross_override":null,"driver_pay":100}'::jsonb,
    jsonb_build_array(jsonb_build_object('material_id', v_ashgrove, 'tons', 2), jsonb_build_object('material_id', v_gp, 'tons', 3)),
    jsonb_build_array(jsonb_build_object('dispatch_id', v_rm, 'loads', 2), jsonb_build_object('dispatch_id', v_alumina, 'loads', 3)),
    jsonb_build_array(jsonb_build_object('customer_id', v_customer_a, 'tons', 2, 'loads', 1), jsonb_build_object('customer_id', v_customer_b, 'tons', 1, 'loads', 1))
  );
  IF NOT EXISTS (SELECT 1 FROM public.trucking_production_results WHERE id = v_saved AND gross = 39)
    OR (SELECT count(*) FROM public.trucking_production_entry_customers WHERE entry_id = v_saved AND rate_per_ton IN (11, 4)) <> 2 THEN
    RAISE EXCEPTION 'Editing an entry changed its saved customer rate snapshot';
  END IF;

  PERFORM public.save_trucking_production_entry(
    v_old_date, v_saved,
    '{"truck":"Catalog RPC truck","equipment":"Catalog RPC equipment","driver":"Catalog RPC driver","excavation":"Catalog RPC excavation","work_notes":"Test","loads":8,"adjustment":-5,"gross_override":null,"driver_pay":100}'::jsonb,
    '[]'::jsonb, '[]'::jsonb, '[]'::jsonb
  );
  IF NOT EXISTS (SELECT 1 FROM public.trucking_production_results WHERE id = v_saved AND gross = -5) THEN
    RAISE EXCEPTION 'Removing the last detail line restored legacy gross values';
  END IF;

  BEGIN
    PERFORM public.save_trucking_production_entry(
      v_old_date, NULL,
      '{"truck":"Overcount","driver":"D","loads":2}'::jsonb,
      '[]'::jsonb,
      jsonb_build_array(jsonb_build_object('dispatch_id', v_rm, 'loads', 3)),
      '[]'::jsonb
    );
    RAISE EXCEPTION 'Dispatch loads greater than total loads were accepted';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
END $$;

SELECT set_config('request.jwt.claim.sub', 'b6000000-0000-0000-0000-000000000002', true);
DO $$
BEGIN
  IF EXISTS (SELECT FROM public.trucking_production_materials)
    OR EXISTS (SELECT FROM public.trucking_production_dispatches)
    OR EXISTS (SELECT FROM public.trucking_production_entry_materials)
    OR EXISTS (SELECT FROM public.trucking_production_suggestions) THEN
    RAISE EXCEPTION 'Non-admin can read trucking catalog details';
  END IF;
END $$;
ROLLBACK;
