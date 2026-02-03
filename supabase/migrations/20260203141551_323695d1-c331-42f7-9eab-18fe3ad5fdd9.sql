-- Fix: Customer Phone Numbers and Personal Data Accessible to All Agents
-- Remove overly broad team leader access to customer PII
-- Agents should only access customers they created personally

-- Drop the problematic team leader policy that exposes all team customers
DROP POLICY IF EXISTS "Team leaders can view team customers" ON public.customers;

-- The following policies remain and provide appropriate access:
-- 1. "Agents can view customers they created" - agents see only their own customers
-- 2. "Management can view all customers" - level 2+ roles have oversight access
-- 3. "Require authentication for customers access" - ensures all access is authenticated