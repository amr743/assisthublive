-- Add weight column to quality_attributes table
ALTER TABLE public.quality_attributes ADD COLUMN IF NOT EXISTS weight integer NOT NULL DEFAULT 25;

-- Deactivate old CARE framework attributes
UPDATE public.quality_attributes SET is_active = false WHERE category IN ('compassion', 'accountability', 'resolution', 'empathy');

-- Insert new 51Talk Adult LOB quality attributes with weights
INSERT INTO public.quality_attributes (category, attribute_name, description, display_order, weight, is_active)
VALUES
  -- Soft Skills (50% weight)
  ('soft_skills', 'Showing Empathy', 'Agent demonstrated genuine empathy towards customer feelings and situation', 1, 50, true),
  ('soft_skills', 'Acknowledgment', 'Agent properly acknowledged the customer concern before proceeding', 2, 50, true),
  ('soft_skills', 'Reassurance', 'Agent provided reassurance and comfort to the customer', 3, 50, true),
  ('soft_skills', 'Solutions-oriented mindset', 'Agent focused on finding solutions rather than explaining limitations', 4, 50, true),
  ('soft_skills', 'Ownership', 'Agent took personal ownership of resolving the issue', 5, 50, true),
  ('soft_skills', 'Willingness to help', 'Agent showed genuine willingness and proactiveness to assist', 6, 50, true),
  
  -- Process Compliance (30% weight)
  ('process_compliance', 'Company policy mentioning', 'Agent mentioned relevant company policies when applicable', 7, 30, true),
  ('process_compliance', 'Taking right action on system', 'Agent performed correct actions on the system following SOPs', 8, 30, true),
  ('process_compliance', 'Solving customer concern', 'Agent successfully resolved the customer issue', 9, 30, true),
  
  -- Forms Audit (10% weight)
  ('forms_audit', 'Proper clear remark', 'Remark is clear, complete, professional, and properly documented', 10, 10, true),
  
  -- Customer Engagement (10% weight)
  ('customer_engagement', 'Referral mention', 'Agent mentioned referral program using proper sales technique', 11, 10, true),
  ('customer_engagement', 'App guidance', 'Agent guided customer through app self-help options', 12, 10, true),
  ('customer_engagement', 'First call resolution', 'Issue was resolved on first contact', 13, 10, true),
  ('customer_engagement', 'Follow-up booking', 'Agent scheduled follow-up time when needed', 14, 10, true),
  ('customer_engagement', 'All concerns documented', 'All concerns mentioned on call are documented in remark', 15, 10, true),
  ('customer_engagement', 'All actions documented', 'All resolutions and actions taken are documented in remark', 16, 10, true)
ON CONFLICT DO NOTHING;