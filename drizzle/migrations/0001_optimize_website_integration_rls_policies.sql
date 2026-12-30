DROP POLICY "Website submissions require an authenticated session" ON public.website_intake_submissions;
DROP POLICY "Management can review website submissions" ON public.website_intake_submissions;
DROP POLICY "Management can update website submissions" ON public.website_intake_submissions;
CREATE POLICY "Website submissions require an authenticated session"
  ON public.website_intake_submissions AS RESTRICTIVE FOR ALL TO public
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Management can review website submissions"
  ON public.website_intake_submissions FOR SELECT TO authenticated
  USING (
    (select public.has_role((select auth.uid()), 'admin'))
    OR (select public.has_role((select auth.uid()), 'business_line_manager'))
    OR (select public.has_role((select auth.uid()), 'operation_manager'))
    OR (select public.has_role((select auth.uid()), 'team_leader'))
  );
CREATE POLICY "Management can update website submissions"
  ON public.website_intake_submissions FOR UPDATE TO authenticated
  USING (
    (select public.has_role((select auth.uid()), 'admin'))
    OR (select public.has_role((select auth.uid()), 'business_line_manager'))
    OR (select public.has_role((select auth.uid()), 'operation_manager'))
    OR (select public.has_role((select auth.uid()), 'team_leader'))
  )
  WITH CHECK (
    (select public.has_role((select auth.uid()), 'admin'))
    OR (select public.has_role((select auth.uid()), 'business_line_manager'))
    OR (select public.has_role((select auth.uid()), 'operation_manager'))
    OR (select public.has_role((select auth.uid()), 'team_leader'))
  );

DROP POLICY "Website listings require an authenticated session" ON public.website_public_listings;
DROP POLICY "Management can view website listings" ON public.website_public_listings;
DROP POLICY "Management can create website listings" ON public.website_public_listings;
DROP POLICY "Management can update website listings" ON public.website_public_listings;
DROP POLICY "Management can delete website listings" ON public.website_public_listings;
CREATE POLICY "Website listings require an authenticated session"
  ON public.website_public_listings AS RESTRICTIVE FOR ALL TO public
  USING ((select auth.uid()) IS NOT NULL)
  WITH CHECK ((select auth.uid()) IS NOT NULL);
CREATE POLICY "Management can view website listings"
  ON public.website_public_listings FOR SELECT TO authenticated
  USING (
    (select public.has_role((select auth.uid()), 'admin'))
    OR (select public.has_role((select auth.uid()), 'business_line_manager'))
    OR (select public.has_role((select auth.uid()), 'operation_manager'))
    OR (select public.has_role((select auth.uid()), 'team_leader'))
  );
CREATE POLICY "Management can create website listings"
  ON public.website_public_listings FOR INSERT TO authenticated
  WITH CHECK (
    (select public.has_role((select auth.uid()), 'admin'))
    OR (select public.has_role((select auth.uid()), 'business_line_manager'))
    OR (select public.has_role((select auth.uid()), 'operation_manager'))
    OR (select public.has_role((select auth.uid()), 'team_leader'))
  );
CREATE POLICY "Management can update website listings"
  ON public.website_public_listings FOR UPDATE TO authenticated
  USING (
    (select public.has_role((select auth.uid()), 'admin'))
    OR (select public.has_role((select auth.uid()), 'business_line_manager'))
    OR (select public.has_role((select auth.uid()), 'operation_manager'))
    OR (select public.has_role((select auth.uid()), 'team_leader'))
  )
  WITH CHECK (
    (select public.has_role((select auth.uid()), 'admin'))
    OR (select public.has_role((select auth.uid()), 'business_line_manager'))
    OR (select public.has_role((select auth.uid()), 'operation_manager'))
    OR (select public.has_role((select auth.uid()), 'team_leader'))
  );
CREATE POLICY "Management can delete website listings"
  ON public.website_public_listings FOR DELETE TO authenticated
  USING (
    (select public.has_role((select auth.uid()), 'admin'))
    OR (select public.has_role((select auth.uid()), 'business_line_manager'))
    OR (select public.has_role((select auth.uid()), 'operation_manager'))
    OR (select public.has_role((select auth.uid()), 'team_leader'))
  );