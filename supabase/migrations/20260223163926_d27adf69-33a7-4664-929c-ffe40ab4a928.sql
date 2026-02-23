
-- Create tables first (no RLS policies yet)
CREATE TABLE public.chat_conversations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT,
  is_group BOOLEAN NOT NULL DEFAULT false,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.chat_participants (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(conversation_id, user_id)
);

CREATE TABLE public.chat_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Now create security definer function
CREATE OR REPLACE FUNCTION public.is_chat_participant(conv_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.chat_participants
    WHERE conversation_id = conv_id AND user_id = auth.uid()
  );
$$;

-- Enable RLS
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- Conversation policies
CREATE POLICY "Users can view their conversations"
  ON public.chat_conversations FOR SELECT
  USING (public.is_chat_participant(id));

CREATE POLICY "Authenticated users can create conversations"
  ON public.chat_conversations FOR INSERT
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Participants can update conversation"
  ON public.chat_conversations FOR UPDATE
  USING (public.is_chat_participant(id));

-- Participant policies
CREATE POLICY "Users can view participants of their conversations"
  ON public.chat_participants FOR SELECT
  USING (public.is_chat_participant(conversation_id));

CREATE POLICY "Conversation creators can add participants"
  ON public.chat_participants FOR INSERT
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.chat_conversations WHERE id = conversation_id AND created_by = auth.uid())
    OR public.is_chat_participant(conversation_id)
  );

CREATE POLICY "Users can update their own participant record"
  ON public.chat_participants FOR UPDATE
  USING (user_id = auth.uid());

-- Message policies
CREATE POLICY "Users can view messages in their conversations"
  ON public.chat_messages FOR SELECT
  USING (public.is_chat_participant(conversation_id));

CREATE POLICY "Users can send messages to their conversations"
  ON public.chat_messages FOR INSERT
  WITH CHECK (auth.uid() = sender_id AND public.is_chat_participant(conversation_id));

-- Indexes
CREATE INDEX idx_chat_messages_conv_created ON public.chat_messages(conversation_id, created_at);
CREATE INDEX idx_chat_participants_user ON public.chat_participants(user_id);

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;

-- Updated_at trigger
CREATE TRIGGER update_chat_conversations_updated_at
  BEFORE UPDATE ON public.chat_conversations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
