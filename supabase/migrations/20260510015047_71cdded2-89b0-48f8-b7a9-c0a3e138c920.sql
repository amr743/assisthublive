
-- Add metadata columns to whatsapp_messages
ALTER TABLE public.whatsapp_messages
  ADD COLUMN IF NOT EXISTS thread_id uuid,
  ADD COLUMN IF NOT EXISTS wa_message_id text,
  ADD COLUMN IF NOT EXISTS from_phone text,
  ADD COLUMN IF NOT EXISTS to_phone text,
  ADD COLUMN IF NOT EXISTS message_type text DEFAULT 'text',
  ADD COLUMN IF NOT EXISTS media_url text,
  ADD COLUMN IF NOT EXISTS read_at timestamptz;

CREATE UNIQUE INDEX IF NOT EXISTS whatsapp_messages_wa_message_id_uniq
  ON public.whatsapp_messages(wa_message_id) WHERE wa_message_id IS NOT NULL;

-- Threads (one per phone number)
CREATE TABLE IF NOT EXISTS public.whatsapp_threads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL UNIQUE,
  contact_name text,
  customer_id uuid REFERENCES public.customers(id) ON DELETE SET NULL,
  assigned_to uuid,
  last_message_at timestamptz NOT NULL DEFAULT now(),
  last_message_preview text,
  unread_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS whatsapp_threads_last_message_at_idx
  ON public.whatsapp_threads(last_message_at DESC);
CREATE INDEX IF NOT EXISTS whatsapp_threads_customer_id_idx
  ON public.whatsapp_threads(customer_id);
CREATE INDEX IF NOT EXISTS whatsapp_messages_thread_id_idx
  ON public.whatsapp_messages(thread_id, sent_at);

ALTER TABLE public.whatsapp_threads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated can view whatsapp threads"
  ON public.whatsapp_threads FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated can update whatsapp threads"
  ON public.whatsapp_threads FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated can insert whatsapp threads"
  ON public.whatsapp_threads FOR INSERT TO authenticated WITH CHECK (true);

CREATE TRIGGER update_whatsapp_threads_updated_at
  BEFORE UPDATE ON public.whatsapp_threads
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.whatsapp_threads;
ALTER PUBLICATION supabase_realtime ADD TABLE public.whatsapp_messages;
