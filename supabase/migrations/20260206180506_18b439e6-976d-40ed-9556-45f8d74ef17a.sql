
-- Seed KB Categories
INSERT INTO public.kb_categories (name, slug, icon, description, display_order) VALUES
  ('Service Calls', 'service-calls', 'Phone', 'Call handling procedures, scheduling, and follow-up protocols', 1),
  ('Sales & Referrals', 'sales', 'DollarSign', 'Referral programs, promotions, and lead management', 2),
  ('Technical Support', 'technical', 'Wrench', 'App troubleshooting, connection issues, and account access', 3),
  ('Customer Management', 'customer-management', 'Users', 'Profile updates, complaints handling, and retention strategies', 4),
  ('Policies & Guidelines', 'policies', 'ClipboardList', 'Company policies, quality standards, and SOPs', 5)
ON CONFLICT (slug) DO NOTHING;

-- Seed KB Topics
INSERT INTO public.kb_topics (category_id, name, slug, description, display_order) VALUES
  -- Service Calls topics
  ((SELECT id FROM kb_categories WHERE slug = 'service-calls'), 'Call Handling', 'call-handling', 'Standard call handling procedures and scripts', 1),
  ((SELECT id FROM kb_categories WHERE slug = 'service-calls'), 'Scheduling', 'scheduling', 'Class scheduling and rescheduling workflows', 2),
  ((SELECT id FROM kb_categories WHERE slug = 'service-calls'), 'Follow-ups', 'follow-ups', 'Follow-up call protocols and timing', 3),
  -- Sales & Referrals topics
  ((SELECT id FROM kb_categories WHERE slug = 'sales'), 'Referral Program', 'referral-program', 'Referral program rules and execution', 1),
  ((SELECT id FROM kb_categories WHERE slug = 'sales'), 'Promotions', 'promotions', 'Current promotions and offer scripts', 2),
  ((SELECT id FROM kb_categories WHERE slug = 'sales'), 'Lead Management', 'lead-management', 'Lead qualification and pipeline management', 3),
  -- Technical Support topics
  ((SELECT id FROM kb_categories WHERE slug = 'technical'), 'App Issues', 'app-issues', 'Common app problems and solutions', 1),
  ((SELECT id FROM kb_categories WHERE slug = 'technical'), 'Connection Problems', 'connection-problems', 'Network and connection troubleshooting', 2),
  ((SELECT id FROM kb_categories WHERE slug = 'technical'), 'Account Access', 'account-access', 'Login issues and account recovery', 3),
  -- Customer Management topics
  ((SELECT id FROM kb_categories WHERE slug = 'customer-management'), 'Profile Updates', 'profile-updates', 'Customer profile modification procedures', 1),
  ((SELECT id FROM kb_categories WHERE slug = 'customer-management'), 'Complaints', 'complaints', 'Complaint handling and escalation', 2),
  ((SELECT id FROM kb_categories WHERE slug = 'customer-management'), 'Retention', 'retention', 'Customer retention strategies and scripts', 3),
  -- Policies & Guidelines topics
  ((SELECT id FROM kb_categories WHERE slug = 'policies'), 'Company Policies', 'company-policies', 'General company policies and rules', 1),
  ((SELECT id FROM kb_categories WHERE slug = 'policies'), 'Quality Standards', 'quality-standards', 'QA standards and scoring criteria', 2),
  ((SELECT id FROM kb_categories WHERE slug = 'policies'), 'SOP', 'sop', 'Standard operating procedures', 3)
ON CONFLICT DO NOTHING;
