
-- 1. Add screenshot_url column to tickets
ALTER TABLE public.tickets ADD COLUMN IF NOT EXISTS screenshot_url TEXT;

-- 2. Make ticket-screenshots bucket public
UPDATE storage.buckets SET public = true WHERE id = 'ticket-screenshots';

-- 3. Create shift_schedules table
CREATE TABLE public.shift_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  shift_date DATE NOT NULL,
  shift_start TIME NOT NULL,
  shift_end TIME NOT NULL,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, shift_date)
);

-- Enable RLS
ALTER TABLE public.shift_schedules ENABLE ROW LEVEL SECURITY;

-- RLS: Users can view own shifts
CREATE POLICY "Users can view own shifts"
ON public.shift_schedules FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- RLS: TL can view team shifts
CREATE POLICY "TL can view team shifts"
ON public.shift_schedules FOR SELECT
TO authenticated
USING (
  has_role(auth.uid(), 'team_leader'::app_role) AND
  user_id IN (SELECT get_team_member_ids(get_user_team_id(auth.uid())))
);

-- RLS: Management can view all shifts
CREATE POLICY "Management can view all shifts"
ON public.shift_schedules FOR SELECT
TO authenticated
USING (has_role_or_higher(auth.uid(), 2));

-- RLS: TL+ can insert shifts
CREATE POLICY "TL+ can insert shifts"
ON public.shift_schedules FOR INSERT
TO authenticated
WITH CHECK (has_role_or_higher(auth.uid(), 3));

-- RLS: TL+ can update shifts
CREATE POLICY "TL+ can update shifts"
ON public.shift_schedules FOR UPDATE
TO authenticated
USING (has_role_or_higher(auth.uid(), 3));

-- RLS: Admin can delete shifts
CREATE POLICY "Admin can delete shifts"
ON public.shift_schedules FOR DELETE
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));

-- 4. Enable realtime on tickets
ALTER PUBLICATION supabase_realtime ADD TABLE public.tickets;

-- 5. Add storage policies for ticket-screenshots bucket (public read)
CREATE POLICY "Public can view ticket screenshots"
ON storage.objects FOR SELECT
USING (bucket_id = 'ticket-screenshots');

-- Authenticated users can upload to ticket-screenshots
CREATE POLICY "Authenticated users can upload ticket screenshots"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'ticket-screenshots');
