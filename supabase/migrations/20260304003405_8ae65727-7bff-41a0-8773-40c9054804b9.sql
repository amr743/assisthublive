CREATE TABLE public.customer_referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  referral_student_id text NOT NULL,
  referral_student_name text,
  imported_at timestamptz DEFAULT now(),
  import_batch text,
  UNIQUE (customer_id, referral_student_id)
);

ALTER TABLE public.customer_referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view referrals"
ON public.customer_referrals FOR SELECT
TO authenticated
USING (true);

CREATE POLICY "Admin can manage referrals"
ON public.customer_referrals FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));