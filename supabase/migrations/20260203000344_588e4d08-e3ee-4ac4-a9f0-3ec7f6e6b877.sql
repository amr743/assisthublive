-- Create AI access settings table
CREATE TABLE public.ai_access_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  ai_enabled BOOLEAN DEFAULT true,
  daily_limit INTEGER DEFAULT 50,
  requests_today INTEGER DEFAULT 0,
  last_reset_date DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.ai_access_settings ENABLE ROW LEVEL SECURITY;

-- Admin can manage all AI access settings
CREATE POLICY "Admins can manage AI access settings"
ON public.ai_access_settings
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Users can view their own AI access settings
CREATE POLICY "Users can view their own AI settings"
ON public.ai_access_settings
FOR SELECT
USING (auth.uid() = user_id);

-- Create trigger for updated_at
CREATE TRIGGER update_ai_access_settings_updated_at
BEFORE UPDATE ON public.ai_access_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert admin key hash for 'admin4'
-- Hash generated using bcrypt with 10 rounds
INSERT INTO public.admin_keys (key_hash, is_active)
VALUES ('$2a$10$XQxBtpfErME5GjPJEJJNy.mYQX1FpKCJCL8B0eGcPh8IvvYEKqhAi', true);