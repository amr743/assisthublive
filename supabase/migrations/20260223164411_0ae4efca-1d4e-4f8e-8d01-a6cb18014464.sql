
-- Drop and recreate all chat policies targeting the 'authenticated' role

-- chat_conversations
DROP POLICY IF EXISTS "Authenticated users can create conversations" ON public.chat_conversations;
CREATE POLICY "Authenticated users can create conversations" ON public.chat_conversations
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = created_by);

DROP POLICY IF EXISTS "Users can view their conversations" ON public.chat_conversations;
CREATE POLICY "Users can view their conversations" ON public.chat_conversations
  FOR SELECT TO authenticated
  USING (is_chat_participant(id));

DROP POLICY IF EXISTS "Participants can update conversation" ON public.chat_conversations;
CREATE POLICY "Participants can update conversation" ON public.chat_conversations
  FOR UPDATE TO authenticated
  USING (is_chat_participant(id));

-- chat_participants
DROP POLICY IF EXISTS "Conversation creators can add participants" ON public.chat_participants;
CREATE POLICY "Conversation creators can add participants" ON public.chat_participants
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM chat_conversations
      WHERE id = conversation_id AND created_by = auth.uid()
    )
    OR is_chat_participant(conversation_id)
  );

DROP POLICY IF EXISTS "Users can view participants of their conversations" ON public.chat_participants;
CREATE POLICY "Users can view participants of their conversations" ON public.chat_participants
  FOR SELECT TO authenticated
  USING (is_chat_participant(conversation_id));

DROP POLICY IF EXISTS "Users can update their own participant record" ON public.chat_participants;
CREATE POLICY "Users can update their own participant record" ON public.chat_participants
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

-- chat_messages
DROP POLICY IF EXISTS "Users can send messages to their conversations" ON public.chat_messages;
CREATE POLICY "Users can send messages to their conversations" ON public.chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = sender_id AND is_chat_participant(conversation_id));

DROP POLICY IF EXISTS "Users can view messages in their conversations" ON public.chat_messages;
CREATE POLICY "Users can view messages in their conversations" ON public.chat_messages
  FOR SELECT TO authenticated
  USING (is_chat_participant(conversation_id));
