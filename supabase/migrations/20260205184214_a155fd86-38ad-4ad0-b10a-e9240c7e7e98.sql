-- Create table to store user Microsoft OAuth tokens
CREATE TABLE public.user_microsoft_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  access_token text NOT NULL,
  refresh_token text NOT NULL,
  expires_at timestamp with time zone NOT NULL,
  scopes jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

-- Create table to log all Microsoft-related activities
CREATE TABLE public.microsoft_activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action_type text NOT NULL,
  target_details jsonb DEFAULT '{}'::jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on both tables
ALTER TABLE public.user_microsoft_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.microsoft_activity_log ENABLE ROW LEVEL SECURITY;

-- RLS policies for user_microsoft_tokens
-- Users can only manage their own tokens
CREATE POLICY "Users can view their own Microsoft tokens"
ON public.user_microsoft_tokens
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own Microsoft tokens"
ON public.user_microsoft_tokens
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own Microsoft tokens"
ON public.user_microsoft_tokens
FOR UPDATE
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own Microsoft tokens"
ON public.user_microsoft_tokens
FOR DELETE
USING (auth.uid() = user_id);

-- RLS policies for microsoft_activity_log
-- Users can view their own activity, management can view all
CREATE POLICY "Users can view their own Microsoft activity"
ON public.microsoft_activity_log
FOR SELECT
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own Microsoft activity"
ON public.microsoft_activity_log
FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Management can view all Microsoft activity"
ON public.microsoft_activity_log
FOR SELECT
USING (has_role_or_higher(auth.uid(), 2));

-- Create index for faster activity lookups
CREATE INDEX idx_microsoft_activity_user_id ON public.microsoft_activity_log(user_id);
CREATE INDEX idx_microsoft_activity_action_type ON public.microsoft_activity_log(action_type);
CREATE INDEX idx_microsoft_activity_created_at ON public.microsoft_activity_log(created_at DESC);

-- Trigger to update updated_at on tokens table
CREATE TRIGGER update_microsoft_tokens_updated_at
BEFORE UPDATE ON public.user_microsoft_tokens
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();