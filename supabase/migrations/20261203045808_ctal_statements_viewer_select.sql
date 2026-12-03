CREATE POLICY ctal_statements_viewer_select ON public.ctal_statements
  FOR SELECT TO authenticated USING ((SELECT public.is_ctal_viewer()));
