ALTER TABLE public.profiles DROP CONSTRAINT profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('admin', 'operator', 'payroll', 'ctal_reviewer'));

-- The profile's own-row SELECT policy makes this role lookup safe without
-- a privileged function. Reviewers only need the data behind weekly reports.
CREATE POLICY ctal_weeks_reviewer_select ON public.ctal_weeks
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'ctal_reviewer')
  );
CREATE POLICY ctal_loads_reviewer_select ON public.ctal_loads
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'ctal_reviewer')
  );
CREATE POLICY ctal_carriers_reviewer_select ON public.ctal_carriers
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'ctal_reviewer')
  );
CREATE POLICY ctal_statements_reviewer_select ON public.ctal_statements
  FOR SELECT TO authenticated USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'ctal_reviewer')
  );

-- The existing PIT insert policies applied to every authenticated account.
ALTER POLICY customers_insert_any ON public.customers WITH CHECK (
  NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'ctal_reviewer')
);
ALTER POLICY orders_insert_any ON public.orders WITH CHECK (
  NOT EXISTS (SELECT 1 FROM public.profiles WHERE id = (SELECT auth.uid()) AND role = 'ctal_reviewer')
);
