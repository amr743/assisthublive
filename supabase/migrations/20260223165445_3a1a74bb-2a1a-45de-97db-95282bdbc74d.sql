
-- Drop all existing chat policies
DROP POLICY IF EXISTS "Users can view their conversations" ON chat_conversations;
DROP POLICY IF EXISTS "Users can create conversations" ON chat_conversations;
DROP POLICY IF EXISTS "Users can update their conversations" ON chat_conversations;
DROP POLICY IF EXISTS "Conversation creators can add participants" ON chat_participants;
DROP POLICY IF EXISTS "Users can view participants of their conversations" ON chat_participants;
DROP POLICY IF EXISTS "Users can update their own participant record" ON chat_participants;
DROP POLICY IF EXISTS "Users can view messages in their conversations" ON chat_messages;
DROP POLICY IF EXISTS "Users can send messages to their conversations" ON chat_messages;

-- chat_conversations: PERMISSIVE policies scoped to authenticated
CREATE POLICY "Users can create conversations"
ON chat_conversations FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can view their conversations"
ON chat_conversations FOR SELECT
TO authenticated
USING (is_chat_participant(id));

CREATE POLICY "Creators can view own new conversations"
ON chat_conversations FOR SELECT
TO authenticated
USING (created_by = auth.uid());

CREATE POLICY "Users can update their conversations"
ON chat_conversations FOR UPDATE
TO authenticated
USING (is_chat_participant(id));

-- chat_participants: PERMISSIVE policies scoped to authenticated
CREATE POLICY "Conversation creators can add participants"
ON chat_participants FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM chat_conversations
    WHERE chat_conversations.id = chat_participants.conversation_id
      AND chat_conversations.created_by = auth.uid()
  )
  OR is_chat_participant(conversation_id)
);

CREATE POLICY "Users can view participants of their conversations"
ON chat_participants FOR SELECT
TO authenticated
USING (is_chat_participant(conversation_id));

CREATE POLICY "Creators can view participants they just added"
ON chat_participants FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM chat_conversations
    WHERE chat_conversations.id = chat_participants.conversation_id
      AND chat_conversations.created_by = auth.uid()
  )
);

CREATE POLICY "Users can update their own participant record"
ON chat_participants FOR UPDATE
TO authenticated
USING (user_id = auth.uid());

-- chat_messages: PERMISSIVE policies scoped to authenticated
CREATE POLICY "Users can view messages in their conversations"
ON chat_messages FOR SELECT
TO authenticated
USING (is_chat_participant(conversation_id));

CREATE POLICY "Users can send messages to their conversations"
ON chat_messages FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = sender_id AND is_chat_participant(conversation_id));
