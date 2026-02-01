-- Create enums for rule types
CREATE TYPE sla_breach_type AS ENUM ('hard', 'soft');
CREATE TYPE sop_rule_type AS ENUM ('common_concern', 'soft_skill', 'sla');

-- Create sla_rules table
CREATE TABLE public.sla_rules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  rule_code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  sla_type sla_breach_type NOT NULL,
  time_requirement_minutes INTEGER,
  penalty_points INTEGER NOT NULL DEFAULT 5,
  affected_attribute TEXT NOT NULL,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create sop_rules table
CREATE TABLE public.sop_rules (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  rule_code TEXT NOT NULL UNIQUE,
  rule_type sop_rule_type NOT NULL,
  name TEXT NOT NULL,
  required_actions JSONB NOT NULL DEFAULT '[]'::jsonb,
  scoring_impact JSONB NOT NULL DEFAULT '{}'::jsonb,
  auto_deduct_conditions JSONB,
  nlp_signals JSONB,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create audit_rule_evaluations table
CREATE TABLE public.audit_rule_evaluations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  audit_id UUID NOT NULL REFERENCES public.call_audits(id) ON DELETE CASCADE,
  rule_code TEXT NOT NULL,
  rule_type sop_rule_type NOT NULL,
  passed BOOLEAN,
  evidence TEXT,
  points_awarded INTEGER NOT NULL DEFAULT 0,
  points_deducted INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create audit_sla_flags table
CREATE TABLE public.audit_sla_flags (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  audit_id UUID NOT NULL REFERENCES public.call_audits(id) ON DELETE CASCADE,
  sla_rule_code TEXT NOT NULL,
  breach_type sla_breach_type NOT NULL,
  time_delta_minutes INTEGER,
  penalty_applied INTEGER NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on new tables
ALTER TABLE public.sla_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sop_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_rule_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_sla_flags ENABLE ROW LEVEL SECURITY;

-- RLS policies for sla_rules (read-only for authenticated users)
CREATE POLICY "Authenticated users can view SLA rules" ON public.sla_rules FOR SELECT USING (true);
CREATE POLICY "Admins can manage SLA rules" ON public.sla_rules FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for sop_rules (read-only for authenticated users)
CREATE POLICY "Authenticated users can view SOP rules" ON public.sop_rules FOR SELECT USING (true);
CREATE POLICY "Admins can manage SOP rules" ON public.sop_rules FOR ALL USING (has_role(auth.uid(), 'admin'::app_role));

-- RLS policies for audit_rule_evaluations
CREATE POLICY "Auditors can manage their rule evaluations" ON public.audit_rule_evaluations FOR ALL 
  USING (audit_id IN (SELECT id FROM call_audits WHERE auditor_id = auth.uid()));
CREATE POLICY "Management can view all rule evaluations" ON public.audit_rule_evaluations FOR SELECT 
  USING (has_role_or_higher(auth.uid(), 2));

-- RLS policies for audit_sla_flags
CREATE POLICY "Auditors can manage their SLA flags" ON public.audit_sla_flags FOR ALL 
  USING (audit_id IN (SELECT id FROM call_audits WHERE auditor_id = auth.uid()));
CREATE POLICY "Management can view all SLA flags" ON public.audit_sla_flags FOR SELECT 
  USING (has_role_or_higher(auth.uid(), 2));

-- Seed SLA Rules
INSERT INTO public.sla_rules (rule_code, name, sla_type, time_requirement_minutes, penalty_points, affected_attribute, description) VALUES
  ('WA_FU_30MIN', 'WhatsApp Follow-up SLA', 'hard', 30, 5, 'process_compliance', 'WhatsApp follow-up must be sent within 30 minutes of call end if no answer'),
  ('REMARK_15MIN', 'Remark Entry SLA', 'hard', 15, 5, 'process_compliance', 'Remark must be entered within 15 minutes of interaction'),
  ('SOP_CALL_10MIN', 'SOP Consecutive Calls', 'hard', 10, 5, 'process_compliance', '2 consecutive SOP calls must be within 10 minute gap'),
  ('FINAL_CALL_24HR', 'Final Call Attempt SLA', 'hard', 1440, 5, 'process_compliance', 'Final call attempt must occur same shift within 24 hours'),
  ('ESCALATION_30MIN', 'CC Escalation SLA', 'hard', 30, 5, 'process_compliance', 'Escalation to CC/CC TL must happen within 30 minutes after failed retention'),
  ('CS_EMAIL_24HR', 'CS Email Escalation SLA', 'hard', 1440, 5, 'process_compliance', 'CS email must be sent within 24 hours if no CC response'),
  ('IT_ESCALATION_24HR', 'IT Escalation SLA', 'soft', 1440, 3, 'process_compliance', 'IT escalation for unresolved tech issues within 24 hours'),
  ('FIRST_CONTACT_SAME_DAY', 'First Contact Completion', 'soft', NULL, 3, 'process_compliance', 'First contact must be completed same day as task creation'),
  ('WA_RECAP_30MIN', 'WA Recap SLA', 'soft', 30, 6, 'process_compliance', 'WA recap with videos, rules, fixed schedule within 30 minutes post-call'),
  ('TROUBLESHOOT_30MIN', 'App Troubleshooting SLA', 'soft', 30, 3, 'process_compliance', 'Full troubleshooting cycle within 30 minutes'),
  ('RETENTION_SAME_CALL', 'Retention Attempt SLA', 'hard', NULL, 10, 'process_compliance', 'Retention attempt must occur during same call'),
  ('MONTHLY_BUCKET_DAY2', 'Monthly Bucket Call SLA', 'soft', NULL, 3, 'process_compliance', 'Monthly bucket call must happen by day 2 of month');

-- Seed Common Concern Rules (CCS-1 to CCS-10)
INSERT INTO public.sop_rules (rule_code, rule_type, name, required_actions, scoring_impact, nlp_signals) VALUES
  ('CCS-1', 'common_concern', 'Scheduling/Cancellation Handling', 
   '[{"type":"explain_policy","policy":"cancellation"},{"type":"guide_rebook"},{"type":"wa_tutorial_link"},{"type":"remark","include":["policy","action"]}]'::jsonb,
   '{"process_compliance":2,"documentation":1}'::jsonb,
   '{"triggers":["cancel","reschedule","change class","move my class"]}'::jsonb),
  ('CCS-2', 'common_concern', 'Teacher Availability Clarification',
   '[{"type":"explain_fixed_schedule_time_not_teacher"},{"type":"reassure_teacher_quality"},{"type":"remark","include":["clarification"]}]'::jsonb,
   '{"soft_skills":1,"process_compliance":1}'::jsonb,
   '{"triggers":["different teacher","want same teacher","teacher change","my teacher"]}'::jsonb),
  ('CCS-3', 'common_concern', 'No Improvement - Progress Plan',
   '[{"type":"use_progress_tool","tool":"magic_mirror"},{"type":"reinforce_preview_review"},{"type":"offer_oral_test"},{"type":"study_plan"},{"type":"remark","include":["findings","plan"]}]'::jsonb,
   '{"process_compliance":2,"value_enablement":1,"documentation":1}'::jsonb,
   '{"triggers":["no improvement","not improving","same level","not progressing"]}'::jsonb),
  ('CCS-4', 'common_concern', 'Repetition Justification',
   '[{"type":"explain_spiral_model"},{"type":"check_lesson_assignment"},{"type":"remark"}]'::jsonb,
   '{"soft_skills":1,"process_compliance":1}'::jsonb,
   '{"triggers":["repeat","same topic","already learned","boring"]}'::jsonb),
  ('CCS-5', 'common_concern', 'Level Mismatch Recheck',
   '[{"type":"verify_latest_placement"},{"type":"collect_teacher_feedback"},{"type":"offer_new_test","include":["oral","grammar"]},{"type":"remark","include":["decision"]}]'::jsonb,
   '{"process_compliance":2,"documentation":1}'::jsonb,
   '{"triggers":["too easy","too hard","wrong level","level is"]}'::jsonb),
  ('CCS-6', 'common_concern', 'Class Duration Clarification',
   '[{"type":"clarify_standard_duration","minutes":25},{"type":"reassure_consistency"},{"type":"remark"}]'::jsonb,
   '{"process_compliance":1,"documentation":1}'::jsonb,
   '{"triggers":["only 25 minutes","short class","class time","duration"]}'::jsonb),
  ('CCS-7', 'common_concern', 'Referral Privacy Handling',
   '[{"type":"process_referral_anonymously"},{"type":"set_privacy_flag"},{"type":"remark"}]'::jsonb,
   '{"process_compliance":1,"documentation":1}'::jsonb,
   '{"triggers":["dont tell","anonymous","private","dont share"]}'::jsonb),
  ('CCS-8', 'common_concern', 'Referral/Reward Inquiry Guidance',
   '[{"type":"explain_referral_flow"},{"type":"guide_app_referral_page"},{"type":"wa_recap_link"}]'::jsonb,
   '{"value_enablement":1,"documentation":1}'::jsonb,
   '{"triggers":["referral","reward","invite friend","bonus"]}'::jsonb),
  ('CCS-9', 'common_concern', 'Camera/Mic Troubleshooting',
   '[{"type":"app_troubleshooting_order"},{"type":"request_screenshot_or_video"},{"type":"escalate_tech_if_unresolved"}]'::jsonb,
   '{"process_compliance":2,"documentation":1}'::jsonb,
   '{"triggers":["camera","microphone","cant see","cant hear","video not working","audio"]}'::jsonb),
  ('CCS-10', 'common_concern', 'Payment/Upgrade Clarification',
   '[{"type":"review_order_info"},{"type":"clarify_upgrade_layout"},{"type":"coordinate_with_team","team":"SS"},{"type":"remark","include":["next_step"]}]'::jsonb,
   '{"process_compliance":2,"documentation":1}'::jsonb,
   '{"triggers":["payment","upgrade","package","pricing","buy more"]}'::jsonb);

-- Seed Soft Skills Rules (SS-CARE, SS-ESA, etc.)
INSERT INTO public.sop_rules (rule_code, rule_type, name, required_actions, scoring_impact, auto_deduct_conditions, nlp_signals) VALUES
  ('SS-CARE', 'soft_skill', 'CARE Sequence Discipline',
   '[{"type":"confirm_emotion"},{"type":"acknowledge_impact"},{"type":"reassure_support"},{"type":"explain_solution"}]'::jsonb,
   '{"soft_skills":4}'::jsonb,
   '{"if_solution_before_care":4}'::jsonb,
   '{"empathy":["I understand","I hear you","I can imagine"],"reassurance":["Ill make sure","Youre in good hands","We will resolve"]}'::jsonb),
  ('SS-ESA', 'soft_skill', 'Empathy vs Sympathy vs Apology',
   '[{"type":"use_empathy_not_sympathy"},{"type":"apology_when_accountable"}]'::jsonb,
   '{"soft_skills":2}'::jsonb,
   '{"pseudo_apology":2,"sympathy_pity":2}'::jsonb,
   '{"empathy":["I understand how frustrating","I can see why"],"sympathy_avoid":["I feel sorry","poor you","thats terrible"],"apology":["I apologize","Im sorry we"]}'::jsonb),
  ('SS-DISC', 'soft_skill', 'Discovery Rule of 3 & Alignment',
   '[{"type":"ask_discovery_questions","min":3},{"type":"restate"},{"type":"confirm_alignment"}]'::jsonb,
   '{"process_compliance":2,"soft_skills":2}'::jsonb,
   '{"below_min_questions":3}'::jsonb,
   '{"discovery":["What brings you","Can you tell me more","What would you like","How can I help","Whats your main concern"]}'::jsonb),
  ('SS-FIX', 'soft_skill', 'Fixed Schedule Objection Handling',
   '[{"type":"value_frame","include":["habit","momentum","outcomes"]},{"type":"offer_time_adjustment"},{"type":"trial_week"},{"type":"followup_if_unresolved"}]'::jsonb,
   '{"value_enablement":2,"soft_skills":1}'::jsonb,
   NULL,
   '{"value_frame":["consistency builds","habit formation","steady progress","momentum"]}'::jsonb),
  ('SS-OWN', 'soft_skill', 'Ownership Signals',
   '[{"type":"state_owner_and_timeline"},{"type":"log_action_in_remark"}]'::jsonb,
   '{"soft_skills":3,"documentation":1}'::jsonb,
   '{"missing_ownership":3}'::jsonb,
   '{"ownership":["I will personally","Let me handle","I will make sure","I take responsibility","I will follow up"]}'::jsonb),
  ('SS-WTH', 'soft_skill', 'Willingness to Help',
   '[{"type":"offer_help"},{"type":"demonstrate_steps"},{"type":"confirm_satisfaction"}]'::jsonb,
   '{"soft_skills":3}'::jsonb,
   NULL,
   '{"willingness":["Would you like me to","Let me show you","Can I guide you","Is there anything else","Happy to help"]}'::jsonb),
  ('SS-FLOW', 'soft_skill', 'Organized Call Flow',
   '[{"type":"greeting"},{"type":"discovery"},{"type":"problem_solving"},{"type":"app_guidance"},{"type":"referral"},{"type":"wrapup"}]'::jsonb,
   '{"process_compliance":2}'::jsonb,
   '{"skipped_major_step":2}'::jsonb,
   NULL),
  ('SS-RTS', 'soft_skill', 'Referral Transition - Pain→Benefit→Offer',
   '[{"type":"probe_pain_point"},{"type":"benefit_frame"},{"type":"cta_with_opt_out"}]'::jsonb,
   '{"value_enablement":2}'::jsonb,
   '{"pushy_no_optout":2}'::jsonb,
   '{"referral_transition":["Would you like to share","study partner","referral benefit","if youd like"]}'::jsonb);

-- Create indexes for better performance
CREATE INDEX idx_audit_rule_evaluations_audit_id ON public.audit_rule_evaluations(audit_id);
CREATE INDEX idx_audit_sla_flags_audit_id ON public.audit_sla_flags(audit_id);
CREATE INDEX idx_sop_rules_rule_type ON public.sop_rules(rule_type);
CREATE INDEX idx_sop_rules_rule_code ON public.sop_rules(rule_code);