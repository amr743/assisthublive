-- Allow all authenticated users to view basic profile info (needed for chat names, ticket CRM names, etc.)
CREATE POLICY "Authenticated users can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (true);

-- Create a trigger function to notify chat participants on new messages
CREATE OR REPLACE FUNCTION public.notify_chat_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  _participant RECORD;
  _sender_name TEXT;
  _conv_name TEXT;
  _display_name TEXT;
BEGIN
  -- Get sender name
  SELECT name INTO _sender_name FROM profiles WHERE user_id = NEW.sender_id;
  
  -- Get conversation name
  SELECT name INTO _conv_name FROM chat_conversations WHERE id = NEW.conversation_id;
  
  _display_name := COALESCE(_conv_name, 'Chat');
  
  -- Insert notification for each participant except the sender
  FOR _participant IN
    SELECT cp.user_id
    FROM chat_participants cp
    WHERE cp.conversation_id = NEW.conversation_id
      AND cp.user_id != NEW.sender_id
  LOOP
    INSERT INTO notifications (user_id, title, message, type, source_type, source_id)
    VALUES (
      _participant.user_id,
      COALESCE(_sender_name, 'Someone') || ' sent a message',
      LEFT(NEW.content, 100),
      'chat_message',
      'chat_messages',
      NEW.id
    );
  END LOOP;
  
  RETURN NEW;
END;
$$;

-- Create trigger on chat_messages
CREATE TRIGGER on_chat_message_notify
AFTER INSERT ON public.chat_messages
FOR EACH ROW
EXECUTE FUNCTION public.notify_chat_message();
