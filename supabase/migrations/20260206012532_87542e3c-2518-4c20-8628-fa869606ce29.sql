-- Migration: Add explicit authentication requirement for game_plan_tasks table
-- This ensures unauthenticated users cannot access task data

-- Step 1: Add RESTRICTIVE policy requiring authentication
-- This provides defense-in-depth - even if other policies have bugs,
-- unauthenticated access is always blocked
CREATE POLICY "Require authentication for game_plan_tasks access"
ON public.game_plan_tasks
AS RESTRICTIVE
FOR ALL
TO public
USING (auth.uid() IS NOT NULL)
WITH CHECK (auth.uid() IS NOT NULL);

-- Step 2: Update existing SELECT policies to target authenticated role
DROP POLICY IF EXISTS "Management can manage all tasks in hierarchy" ON public.game_plan_tasks;
DROP POLICY IF EXISTS "Users can update their own tasks" ON public.game_plan_tasks;
DROP POLICY IF EXISTS "Users can view tasks in their hierarchy" ON public.game_plan_tasks;
DROP POLICY IF EXISTS "Users can view their own tasks" ON public.game_plan_tasks;

-- Recreate with proper authenticated role targeting
CREATE POLICY "Management can manage all tasks in hierarchy"
ON public.game_plan_tasks
FOR ALL
TO authenticated
USING (user_id IN (SELECT get_hierarchy_members(auth.uid())));

CREATE POLICY "Users can update their own tasks"
ON public.game_plan_tasks
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Users can view tasks in their hierarchy"
ON public.game_plan_tasks
FOR SELECT
TO authenticated
USING (user_id IN (SELECT get_hierarchy_members(auth.uid())));

CREATE POLICY "Users can view their own tasks"
ON public.game_plan_tasks
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);