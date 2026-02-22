ALTER TABLE public.tickets
ADD COLUMN IF NOT EXISTS screenshot_url TEXT;
