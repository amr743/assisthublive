-- Add new columns to game_plan_tasks for Phase 2: Planner Overhaul
ALTER TABLE public.game_plan_tasks ADD COLUMN IF NOT EXISTS action_items JSONB DEFAULT '[]';
ALTER TABLE public.game_plan_tasks ADD COLUMN IF NOT EXISTS is_locked BOOLEAN DEFAULT FALSE;
ALTER TABLE public.game_plan_tasks ADD COLUMN IF NOT EXISTS source_type TEXT DEFAULT 'manual';
-- source_type values: 'manual', 'pool_distribution', 'follow_up', 'coaching', 'ticket', 'published'