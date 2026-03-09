-- Add 'coached' to coaching_status enum
ALTER TYPE public.coaching_status ADD VALUE IF NOT EXISTS 'coached';

-- Add closing_remark column to coaching_tickets
ALTER TABLE public.coaching_tickets ADD COLUMN IF NOT EXISTS closing_remark text;