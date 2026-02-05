-- Fix: Block all direct client access to user_google_tokens
-- Edge functions use service role key which bypasses RLS, so they continue working

-- Drop existing permissive policies
DROP POLICY IF EXISTS "Users can view their own Google tokens" ON user_google_tokens;
DROP POLICY IF EXISTS "Users can insert their own Google tokens" ON user_google_tokens;
DROP POLICY IF EXISTS "Users can update their own Google tokens" ON user_google_tokens;
DROP POLICY IF EXISTS "Users can delete their own Google tokens" ON user_google_tokens;

-- Create restrictive policy that blocks all direct client access
-- All legitimate access goes through edge functions with service role
CREATE POLICY "Block all direct access to OAuth tokens"
ON user_google_tokens
AS RESTRICTIVE
FOR ALL
USING (false);

-- Add comment explaining the security design
COMMENT ON TABLE user_google_tokens IS 'Stores Google OAuth tokens. Direct client access is blocked via RLS. All operations must go through edge functions (google-auth, google-mail-proxy, google-chat-proxy) which use service role to bypass RLS.';