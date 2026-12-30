CREATE TABLE public.website_intake_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id uuid NOT NULL UNIQUE,
  submission_type text NOT NULL CHECK (submission_type IN ('contact_inquiry', 'job_application', 'client_signup')),
  full_name text NOT NULL,
  work_email text NOT NULL,
  company text,
  phone text,
  role text,
  message text,
  job_slug text,
  resume_url text,
  linkedin_url text,
  application_answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  source text NOT NULL DEFAULT 'collaborate_business_website',
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_review', 'contacted', 'converted', 'closed', 'rejected')),
  reviewer_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX website_intake_submissions_status_created_idx ON public.website_intake_submissions (status, created_at DESC);
CREATE INDEX website_intake_submissions_type_created_idx ON public.website_intake_submissions (submission_type, created_at DESC);

GRANT SELECT, UPDATE ON public.website_intake_submissions TO authenticated;
GRANT ALL ON public.website_intake_submissions TO service_role;
ALTER TABLE public.website_intake_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Website submissions require an authenticated session"
  ON public.website_intake_submissions AS RESTRICTIVE FOR ALL TO public
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Management can review website submissions"
  ON public.website_intake_submissions FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'business_line_manager')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'team_leader')
  );
CREATE POLICY "Management can update website submissions"
  ON public.website_intake_submissions FOR UPDATE TO authenticated
  USING (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'business_line_manager')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'team_leader')
  )
  WITH CHECK (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'business_line_manager')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'team_leader')
  );
CREATE TRIGGER trg_website_intake_submissions_updated_at
  BEFORE UPDATE ON public.website_intake_submissions
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.website_public_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  listing_type text NOT NULL CHECK (listing_type IN ('job', 'service')),
  slug text NOT NULL,
  title text NOT NULL,
  summary text NOT NULL,
  description text NOT NULL,
  location text,
  work_type text,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_published boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_type, slug)
);

CREATE INDEX website_public_listings_feed_idx ON public.website_public_listings (listing_type, is_published, display_order, updated_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.website_public_listings TO authenticated;
GRANT ALL ON public.website_public_listings TO service_role;
ALTER TABLE public.website_public_listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Website listings require an authenticated session"
  ON public.website_public_listings AS RESTRICTIVE FOR ALL TO public
  USING (auth.uid() IS NOT NULL)
  WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Management can view website listings"
  ON public.website_public_listings FOR SELECT TO authenticated
  USING (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'business_line_manager')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'team_leader')
  );
CREATE POLICY "Management can create website listings"
  ON public.website_public_listings FOR INSERT TO authenticated
  WITH CHECK (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'business_line_manager')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'team_leader')
  );
CREATE POLICY "Management can update website listings"
  ON public.website_public_listings FOR UPDATE TO authenticated
  USING (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'business_line_manager')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'team_leader')
  )
  WITH CHECK (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'business_line_manager')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'team_leader')
  );
CREATE POLICY "Management can delete website listings"
  ON public.website_public_listings FOR DELETE TO authenticated
  USING (
    has_role(auth.uid(), 'admin')
    OR has_role(auth.uid(), 'business_line_manager')
    OR has_role(auth.uid(), 'operation_manager')
    OR has_role(auth.uid(), 'team_leader')
  );
CREATE TRIGGER trg_website_public_listings_updated_at
  BEFORE UPDATE ON public.website_public_listings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();