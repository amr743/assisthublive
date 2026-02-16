import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.0";
import { authenticateRequest, getUserRole } from "../_shared/auth.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// ─── Category definitions (4 new + 4 existing reused) ────────────────────────
const NEW_CATEGORIES = [
  { name: 'First Call & Onboarding', slug: 'first-call-onboarding', display_order: 6, icon: 'Phone', description: 'First call procedures, onboarding steps, contact failure handling' },
  { name: 'Class Consumption & Warnings', slug: 'class-consumption', display_order: 7, icon: 'BarChart3', description: 'Consumption monitoring, low/high consumption frameworks, absence and interruption warnings' },
  { name: 'Soft Skills & CX', slug: 'soft-skills-cx', display_order: 8, icon: 'Heart', description: 'CARE framework, empathy, ownership, call flow, concern handling' },
  { name: 'Adults Business English', slug: 'adults-business-english', display_order: 9, icon: 'GraduationCap', description: 'KSA product knowledge, CEFR mapping, course value propositions' },
];

// ─── Topic definitions (18 new) ──────────────────────────────────────────────
const NEW_TOPICS = [
  { slug: 'sop-calls', name: 'SOP Calls', category_slug: 'service-calls', display_order: 4, description: 'Standard operating procedures for call handling' },
  { slug: 'introduction-setup', name: 'Introduction & Setup', category_slug: 'first-call-onboarding', display_order: 1, description: 'First call introduction and information gathering' },
  { slug: 'scheduling-activation', name: 'Scheduling & Activation', category_slug: 'first-call-onboarding', display_order: 2, description: 'Package confirmation, scheduling, and class activation' },
  { slug: 'followup-coordination', name: 'Follow-up & Coordination', category_slug: 'first-call-onboarding', display_order: 3, description: 'Referral coordination, WhatsApp recaps, and contact failure handling' },
  { slug: 'consumption-monitoring', name: 'Consumption Monitoring', category_slug: 'class-consumption', display_order: 1, description: 'Monthly consumption tracking and bucket classification' },
  { slug: 'low-consumption', name: 'Low Consumption', category_slug: 'class-consumption', display_order: 2, description: 'Low consumption call frameworks and recovery plans' },
  { slug: 'high-consumption', name: 'High Consumption', category_slug: 'class-consumption', display_order: 3, description: 'High consumption engagement and growth recognition' },
  { slug: 'warnings-policies', name: 'Warnings & Policies', category_slug: 'class-consumption', display_order: 4, description: 'Absence warnings, interruption warnings, attendance policies' },
  { slug: 'fixed-schedule', name: 'Fixed Schedule', category_slug: 'sales', display_order: 4, description: 'Fixed schedule system overview and value propositions' },
  { slug: 'referral-strategy', name: 'Referral Strategy', category_slug: 'sales', display_order: 5, description: 'Customer lifecycle funnels, referral links, and submission processes' },
  { slug: 'referral-validation', name: 'Referral Validation', category_slug: 'sales', display_order: 6, description: 'Manual validation, check-in mechanics, and M0 restrictions' },
  { slug: 'empathy-care', name: 'Empathy & CARE', category_slug: 'soft-skills-cx', display_order: 1, description: 'CARE empathy framework, empathy vs sympathy rules' },
  { slug: 'ownership-proactivity', name: 'Ownership & Proactivity', category_slug: 'soft-skills-cx', display_order: 2, description: 'Ownership closing and proactive help standards' },
  { slug: 'call-flow-transitions', name: 'Call Flow & Transitions', category_slug: 'soft-skills-cx', display_order: 3, description: 'Standard call flow model and referral transitions' },
  { slug: 'concern-handling', name: 'Concern Handling', category_slug: 'soft-skills-cx', display_order: 4, description: 'Customer concern tone standards and trust-building communication' },
  { slug: 'oral-tests', name: 'Oral Tests', category_slug: 'technical', display_order: 4, description: 'Oral test triggers, execution, and rules' },
  { slug: 'product-knowledge', name: 'Product Knowledge', category_slug: 'adults-business-english', display_order: 1, description: 'KSA product positioning and CEFR mapping' },
  { slug: 'course-framework', name: 'Course Framework', category_slug: 'adults-business-english', display_order: 2, description: 'Learning paths, executive English, and Saudi business context' },
];

// ─── Article definitions (70 articles) ───────────────────────────────────────
interface ArticleDef {
  n: string;       // article_number
  t: string;       // title
  s: string;       // summary (TL;DR)
  c: string;       // content
  tags: string[];
  d: string;       // difficulty_level
  cat: string;     // category slug
  top: string;     // topic slug
}

const ARTICLES: ArticleDef[] = [
  // ── Call Handling & SOP (service-calls) ──
  {
    n: 'KB-1001', t: 'SOP Calls: Customer Contact Attempt Protocol',
    s: 'Standard procedure for making customer contact attempts including timing, frequency, and documentation requirements.',
    c: 'All customer contact attempts must follow the structured SOP call protocol. Agents are required to make the first contact attempt within the designated SOP window — typically within 24 hours of task assignment. Each attempt must be logged in the CRM with the exact time, outcome (answered, no answer, busy, wrong number), and any notes from the interaction.\n\nIf the customer answers, the agent must follow the applicable call flow (first call, service call, or retention call) and document the conversation summary. If the customer does not answer, proceed to the No Answer Follow-Up Workflow (KB-1002). All SOP call attempts contribute to the agent\'s daily SOP compliance score and are audited for timeliness.',
    tags: ['sop', 'call', 'contact', 'protocol', 'compliance'], d: 'beginner', cat: 'service-calls', top: 'sop-calls'
  },
  {
    n: 'KB-1002', t: 'SOP Calls: No Answer Follow-Up Workflow',
    s: 'Step-by-step workflow when a customer does not answer the SOP call attempt.',
    c: 'When a customer does not answer the initial call attempt, the agent must execute the No Answer Follow-Up Workflow. Step 1: Wait 15 minutes after the first attempt. Step 2: Make a second call attempt. Step 3: If still no answer, send a WhatsApp message using the approved template within 30 minutes of the second attempt.\n\nThe WhatsApp message must include the agent\'s name, the reason for calling, and a request for a convenient callback time. The task remains open until either the customer responds or the maximum attempt limit (3 attempts within 48 hours) is reached. After exhausting all attempts, proceed to Task Closure (KB-1003).',
    tags: ['sop', 'no-answer', 'follow-up', 'whatsapp', 'workflow'], d: 'beginner', cat: 'service-calls', top: 'sop-calls'
  },
  {
    n: 'KB-1003', t: 'SOP Calls: Task Closure After Customer Contact',
    s: 'How to properly close an SOP task after successful or unsuccessful customer contact.',
    c: 'After completing the customer contact cycle, the agent must close the SOP task with proper documentation. For successful contacts: record the conversation summary, any action items agreed upon, and set the next follow-up date if applicable. Update the customer profile with any new information gathered.\n\nFor unsuccessful contacts (no answer after all attempts): document all attempt times and methods used, mark the task as "No Contact" with the reason, and escalate to the Team Leader if the customer has been unreachable for more than 3 consecutive SOP cycles. All task closures must be completed within the same business day as the final attempt.',
    tags: ['sop', 'task-closure', 'documentation', 'contact'], d: 'beginner', cat: 'service-calls', top: 'sop-calls'
  },
  {
    n: 'KB-2001', t: 'Service Calls: Single Call Attempt Standard',
    s: 'Standard for service calls requiring only a single call attempt with specific quality expectations.',
    c: 'Service calls designated as "single attempt" follow a streamlined protocol. The agent must complete the entire service interaction in one call whenever possible. This includes greeting, issue identification, resolution or escalation, and closing — all within the expected call duration.\n\nSingle-attempt service calls typically include routine inquiries, class schedule confirmations, and simple administrative requests. The agent must ensure the customer\'s concern is fully addressed before ending the call. If the issue requires follow-up, clearly communicate the timeline and next steps to the customer before closing.',
    tags: ['service-call', 'single-attempt', 'standard', 'quality'], d: 'beginner', cat: 'service-calls', top: 'service-standards'
  },
  {
    n: 'KB-2002', t: 'Service Calls: WhatsApp Follow-Up Standard',
    s: 'Standards and templates for WhatsApp follow-up messages after service calls.',
    c: 'After every service call, agents must send a WhatsApp follow-up message within 30 minutes of call completion. The message must summarize the key points discussed, any actions taken, and next steps. Use the approved WhatsApp templates for consistency.\n\nTemplate structure: (1) Greeting with customer name, (2) Summary of the call topic, (3) Actions completed or pending, (4) Next follow-up date if applicable, (5) Contact information for further assistance. All WhatsApp interactions are logged in the CRM automatically and count toward the agent\'s documentation compliance score.',
    tags: ['service-call', 'whatsapp', 'follow-up', 'template', 'documentation'], d: 'beginner', cat: 'service-calls', top: 'service-standards'
  },
  {
    n: 'KB-2003', t: 'Service Calls: Request Finalization & Documentation',
    s: 'How to finalize service requests and ensure complete documentation in the CRM.',
    c: 'Every service request must be finalized with complete documentation before the task can be marked as closed. Required fields include: request type, customer concern summary, resolution provided, any commitments made, and the customer\'s satisfaction level (confirmed verbally during the call).\n\nIf the request involves a system change (schedule modification, teacher change, package adjustment), the agent must verify the change has been processed before marking the task complete. For requests requiring escalation to other departments, document the escalation details and set a follow-up reminder to confirm resolution within the SLA timeframe.',
    tags: ['service-call', 'documentation', 'finalization', 'crm', 'sla'], d: 'beginner', cat: 'service-calls', top: 'service-standards'
  },

  // ── Customer Retention & Escalation (customer-management) ──
  {
    n: 'KB-3001', t: 'Customer Retention: Retention Attempt Workflow',
    s: 'Step-by-step workflow for handling customer retention cases from initial contact to resolution.',
    c: 'When a retention flag is triggered (customer expresses intent to cancel, low consumption alert, or TL escalation), the agent must initiate the Retention Attempt Workflow immediately. Step 1: Review the customer\'s history — class consumption, recent interactions, and any previous complaints. Step 2: Call the customer using the empathetic opening script from the CARE framework (KB-3101).\n\nDuring the call: identify the root cause of dissatisfaction, acknowledge the concern with genuine empathy, and present relevant retention offers or solutions. Document the customer\'s specific objections and your proposed solutions. If the customer agrees to continue, confirm the next steps and schedule a follow-up within 7 days. If the customer insists on cancellation, proceed to Escalation (KB-3002).',
    tags: ['retention', 'workflow', 'customer-management', 'escalation'], d: 'intermediate', cat: 'customer-management', top: 'retention'
  },
  {
    n: 'KB-3002', t: 'Customer Retention: Escalation to CC / TL',
    s: 'When and how to escalate retention cases to the Customer Care team or Team Leader.',
    c: 'Escalation to CC (Customer Care) or TL (Team Leader) is required when: (1) the customer\'s concern involves billing disputes above the agent\'s resolution authority, (2) the customer has requested to speak with a supervisor, (3) the retention attempt has failed after following the full workflow, or (4) the issue involves a system error or policy exception.\n\nTo escalate: create a detailed escalation ticket including the customer\'s concern summary, all actions taken, the customer\'s preferred resolution, and urgency level. Notify the TL via the internal messaging system immediately. The TL must respond to the escalation within 2 hours during business hours. Warm transfers are preferred — introduce the customer to the TL directly when possible.',
    tags: ['retention', 'escalation', 'team-leader', 'customer-care'], d: 'intermediate', cat: 'customer-management', top: 'retention'
  },
  {
    n: 'KB-3003', t: 'Customer Retention: No Response Escalation to CS Email',
    s: 'Procedure for escalating unresponsive customer retention cases via CS email.',
    c: 'When a customer in a retention case becomes unresponsive after 3 contact attempts across call and WhatsApp channels, the case must be escalated to the CS (Customer Service) email queue. This ensures the case is tracked at a departmental level and alternative contact methods can be explored.\n\nEmail the CS team at the designated address with subject line format: "RETENTION ESCALATION — [Student ID] — [Customer Name]". Include: all contact attempt logs, the original retention trigger, any partial conversations, and recommended next steps. The CS team will attempt contact via email and SMS within 48 hours. If the customer remains unresponsive after CS outreach, the case is tagged for the monthly retention review meeting.',
    tags: ['retention', 'escalation', 'email', 'no-response', 'cs-team'], d: 'intermediate', cat: 'customer-management', top: 'retention'
  },
  {
    n: 'KB-3004', t: 'Customer Retention: Case Closure After Successful Retention',
    s: 'How to properly close a retention case after the customer agrees to continue.',
    c: 'After a successful retention interaction, the agent must complete these closure steps: (1) Update the customer profile with the retention outcome and any new commitments made, (2) Set a 7-day follow-up task to check on the customer\'s satisfaction, (3) If any offers or adjustments were promised, verify they have been processed in the system.\n\nDocument the retention success in the CRM with the specific reason the customer chose to stay (e.g., schedule adjustment, teacher change, bonus classes). This data feeds into the monthly retention analytics dashboard and helps identify successful retention strategies. Send a WhatsApp thank-you message within 1 hour of the successful call.',
    tags: ['retention', 'case-closure', 'success', 'follow-up', 'documentation'], d: 'beginner', cat: 'customer-management', top: 'retention'
  },

  // ── First Call & Onboarding (first-call-onboarding) ──
  {
    n: 'KB-1101', t: 'First Call SOP: Introduction & Rapport',
    s: 'How to open the first call with a new customer, build rapport, and set expectations.',
    c: 'The first call is the most important touchpoint in the customer journey. Begin with a warm greeting: "Assalamu Alaikum, [Customer Name], my name is [Agent Name] and I\'m your dedicated Course Manager at 51Talk. Welcome to our family!" Follow with a brief explanation of your role and what to expect from the call.\n\nBuild rapport by asking about the customer\'s motivation for learning English and their goals. Listen actively and reflect their answers back to show understanding. The introduction phase should take 2-3 minutes and establish trust before moving to information collection (KB-1102). Never rush this step — a strong first impression significantly impacts customer retention.',
    tags: ['first-call', 'introduction', 'rapport', 'onboarding', 'greeting'], d: 'beginner', cat: 'first-call-onboarding', top: 'introduction-setup'
  },
  {
    n: 'KB-1102', t: 'First Call SOP: Personal Info Collection',
    s: 'Required personal information to collect during the first call and verification procedures.',
    c: 'After building rapport, transition to information collection: "To set up your account perfectly, I\'ll need to confirm a few details." Required fields: full name (verify spelling), phone number (primary + backup), email address, student age, preferred class times, and time zone.\n\nFor KSA customers, also confirm: city of residence, whether the student is the parent or the learner, and the preferred language for communication (Arabic or English). Enter all information into the CRM in real-time during the call. Verify the WhatsApp number matches the phone number on file. If the customer is a parent registering a child, collect the child\'s name and age separately.',
    tags: ['first-call', 'personal-info', 'data-collection', 'verification', 'crm'], d: 'beginner', cat: 'first-call-onboarding', top: 'introduction-setup'
  },
  {
    n: 'KB-1103', t: 'First Call SOP: Package & Policy Confirmation',
    s: 'How to explain and confirm the customer\'s package details and key policies.',
    c: 'Present the customer\'s package details clearly: number of classes per month, class duration, validity period, and any bonus classes included. Use the formula: "You have [X] classes per month, each lasting [Y] minutes, and your package is valid until [date]."\n\nExplain key policies: the minimum 12 classes per month consumption target (KB-1701), the absence warning trigger at 3 absences per month (KB-1601), the class interruption warning for no booking within 7 days (KB-1602), and the fixed schedule benefit (KB-1901). Confirm the customer understands by asking them to repeat back the key points. Document any questions or concerns raised during this step.',
    tags: ['first-call', 'package', 'policy', 'confirmation', 'onboarding'], d: 'beginner', cat: 'first-call-onboarding', top: 'scheduling-activation'
  },
  {
    n: 'KB-1104', t: 'First Call SOP: Schedule Planning & Class Setup',
    s: 'Guide for planning the customer\'s weekly class schedule and setting up their first classes.',
    c: 'Work with the customer to create a weekly class schedule that fits their routine. Recommend a minimum of 3 classes per week (to meet the 12/month target) and encourage daily classes for faster progress. Consider time zone differences for KSA customers.\n\nOnce the schedule is agreed upon, set up the first week of classes in the system. Explain how to use the app to view their schedule, join classes, and manage bookings. Walk them through the fixed schedule system (KB-1901) and its benefits. Confirm the first class date and time, and set a reminder for the customer via WhatsApp.',
    tags: ['first-call', 'schedule', 'class-setup', 'booking', 'planning'], d: 'beginner', cat: 'first-call-onboarding', top: 'scheduling-activation'
  },
  {
    n: 'KB-1105', t: 'First Call SOP: First Class Activation & Readiness',
    s: 'Ensuring the customer is ready for their first class — app setup, tech check, and expectations.',
    c: 'Before ending the first call, ensure the customer is fully ready for their first class. Verify: (1) the 51Talk app is installed and the customer can log in, (2) the camera and microphone work, (3) the internet connection is stable, and (4) the customer knows where to find the classroom link.\n\nWalk through a quick app tour: show the class schedule screen, the classroom entry button, and the support contact option. Set expectations for the first class: duration, what the teacher will cover, and that it\'s normal to feel nervous. Encourage the customer to join 5 minutes early. Confirm: "Your first class is on [date] at [time]. I\'ll send you a reminder on WhatsApp the day before."',
    tags: ['first-call', 'activation', 'readiness', 'app-setup', 'tech-check'], d: 'beginner', cat: 'first-call-onboarding', top: 'scheduling-activation'
  },
  {
    n: 'KB-1106', t: 'First Call SOP: Referral Introduction & CC Coordination',
    s: 'How to introduce the referral program during the first call and coordinate with the CC team.',
    c: 'Toward the end of the first call, briefly introduce the referral program: "One more thing — we have a referral program where you can earn rewards by sharing 51Talk with friends and family. I\'ll send you more details on WhatsApp after we settle in." Keep this introduction light and non-pressuring during the first call.\n\nAfter the call, coordinate with the CC (Customer Care) team if the customer was flagged for any special onboarding requirements. Update the CC team on the customer\'s status, any concerns raised, and the scheduled first class date. This ensures seamless handoff between sales, onboarding, and ongoing support. Note: Do not share the referral link during M0 (first month) — see KB-2601.',
    tags: ['first-call', 'referral', 'cc-coordination', 'introduction', 'onboarding'], d: 'beginner', cat: 'first-call-onboarding', top: 'followup-coordination'
  },
  {
    n: 'KB-1107', t: 'First Call SOP: WhatsApp Recap & First Pass Marking',
    s: 'Sending the WhatsApp recap message after the first call and marking the first pass in the system.',
    c: 'Within 30 minutes of completing the first call, send a WhatsApp recap message to the customer. The message must include: (1) A thank-you for their time, (2) Package summary (classes/month, validity), (3) First class date and time, (4) App download link (if not already installed), (5) Your contact information for support.\n\nAfter sending the recap, mark the "First Pass" status in the CRM. This indicates the customer has completed the onboarding call and is ready for their first class. The First Pass marking triggers the customer\'s profile to appear in the active student dashboard and starts the consumption tracking cycle.',
    tags: ['first-call', 'whatsapp', 'recap', 'first-pass', 'documentation'], d: 'beginner', cat: 'first-call-onboarding', top: 'followup-coordination'
  },
  {
    n: 'KB-1201', t: 'Contact Failure: Alternative Contact & CC Escalation',
    s: 'What to do when the primary contact number fails and how to escalate through alternative channels.',
    c: 'If the primary contact number is unreachable after 3 attempts (across calls and WhatsApp), initiate the alternative contact procedure. Step 1: Check the CRM for a secondary phone number or email address. Step 2: Attempt contact via the secondary number. Step 3: If available, try the backup email with a standardized template.\n\nIf all contact methods fail, escalate to the CC team with a "Contact Failure" ticket. Include all attempt logs, the customer\'s registration details, and any known associations (parent/student relationship). The CC team has access to additional contact databases and can attempt outreach through alternative channels within 24 hours.',
    tags: ['contact-failure', 'alternative-contact', 'escalation', 'cc-team'], d: 'intermediate', cat: 'first-call-onboarding', top: 'followup-coordination'
  },
  {
    n: 'KB-1202', t: 'Objection Handling: Package Dispute Escalation',
    s: 'How to handle customer objections about their package and when to escalate billing disputes.',
    c: 'When a customer disputes their package details during the first call or any subsequent interaction, follow this protocol: (1) Listen fully to the customer\'s concern without interrupting, (2) Verify the package details in the system against what the customer was promised, (3) If there\'s a discrepancy, acknowledge it immediately.\n\nIf the dispute involves pricing, class count, or validity period, do NOT attempt to resolve it independently. Escalate to the TL with a "Package Dispute" ticket including: the customer\'s stated expectation, the system record, and any supporting evidence (sales call recording reference, promotional material). The TL must respond within 4 hours. Keep the customer informed of the escalation and timeline.',
    tags: ['objection-handling', 'package-dispute', 'escalation', 'billing'], d: 'intermediate', cat: 'first-call-onboarding', top: 'followup-coordination'
  },
  {
    n: 'KB-1203', t: 'Academic Content Request Handling',
    s: 'How to handle customer requests for academic materials and send them via WhatsApp.',
    c: 'When a customer requests academic materials (curriculum overview, level descriptions, sample lessons, or learning resources), respond promptly via WhatsApp. Access the approved materials library in the knowledge base and send the relevant documents.\n\nCommon requests include: CEFR level descriptions (refer to KB-015), course curriculum outlines, learning path summaries (refer to KB-017), and practice exercise recommendations. Always send materials in the customer\'s preferred language (English or Arabic). If the requested material is not available in the library, escalate to the L&D team via the content request form and inform the customer of the expected availability timeline (typically 48 hours).',
    tags: ['academic-content', 'materials', 'whatsapp', 'curriculum', 'resources'], d: 'beginner', cat: 'first-call-onboarding', top: 'followup-coordination'
  },

  // ── Class Consumption & Warnings (class-consumption) ──
  {
    n: 'KB-1301', t: 'Monthly Class Consumption SOP: Trigger & Reporting Rules',
    s: 'Rules for monitoring monthly class consumption and the triggers that initiate intervention.',
    c: 'Class consumption is tracked on a monthly cycle (1st to last day of each month). The system generates consumption alerts based on these thresholds: Below 4 classes by mid-month = "Critical Low" alert, Below 8 classes by the 20th = "Warning" alert, Below 12 classes by the 25th = "Action Required" alert.\n\nAgents receive daily consumption reports via the DPR (Daily Performance Report) showing each customer\'s current month consumption. The consumption percentage is calculated as: (classes attended / classes in package) × 100. Weekly team consumption summaries are shared every Monday by the RTA (Real-time Analyst). Agents must proactively reach out to low-consumption customers before alerts trigger.',
    tags: ['consumption', 'monitoring', 'reporting', 'triggers', 'alerts'], d: 'beginner', cat: 'class-consumption', top: 'consumption-monitoring'
  },
  {
    n: 'KB-1302', t: 'Class Consumption Bucket Classification SOP',
    s: 'Classification of customers into consumption buckets (1-7, 8-11, 12+) and associated actions.',
    c: 'Customers are classified into three consumption buckets based on their monthly class attendance: Bucket 1 (1-7 classes/month): "Low Consumption" — requires immediate intervention call using the Low Consumption Call Framework (KB-1401). Bucket 2 (8-11 classes/month): "Moderate Consumption" — requires encouragement call and schedule optimization. Bucket 3 (12+ classes/month): "Healthy Consumption" — qualifies for recognition and growth engagement.\n\nBucket assignments are updated daily in the CRM. Agents should prioritize Bucket 1 customers for outreach. The bucket classification directly impacts the customer\'s retention risk score — Bucket 1 customers have a 3x higher cancellation probability than Bucket 3 customers. Team Leaders review bucket distributions weekly during team meetings.',
    tags: ['consumption', 'bucket', 'classification', '1-7', '8-11', '12+'], d: 'beginner', cat: 'class-consumption', top: 'consumption-monitoring'
  },
  {
    n: 'KB-1401', t: 'Low Consumption Call Framework',
    s: 'Structured framework for calling customers with low class consumption (1-7 classes/month).',
    c: 'The Low Consumption Call follows a specific structure designed to understand barriers and encourage increased attendance. Opening: Express genuine concern — "I noticed you\'ve had fewer classes this month and I wanted to check in to make sure everything is okay." Discovery: Ask open-ended questions to identify barriers (schedule conflicts, motivation, technical issues, satisfaction).\n\nBased on the root cause, offer targeted solutions: Schedule conflicts → help reschedule or adjust fixed schedule. Motivation drop → remind of goals discussed during first call, share progress data. Technical issues → troubleshoot immediately or escalate (KB-2901). Teacher dissatisfaction → offer teacher change. Document the root cause and solution in the CRM. Set a 3-day follow-up to check if consumption has improved.',
    tags: ['low-consumption', 'call-framework', 'intervention', 'barriers', 'solutions'], d: 'intermediate', cat: 'class-consumption', top: 'low-consumption'
  },
  {
    n: 'KB-1402', t: 'Low Consumption Recovery Action Plan',
    s: 'Action plan for recovering customers from low consumption status within the current month.',
    c: 'After the Low Consumption Call, implement the Recovery Action Plan: Day 1-3: Daily WhatsApp check-ins to encourage class attendance. Day 4-7: If consumption hasn\'t improved, make a second call to revisit barriers and adjust the plan. Day 8-14: If still low, escalate to TL for a joint call with the customer.\n\nRecovery success metrics: The customer must reach at least 8 classes by month-end to exit the "critical" zone. Track recovery rates per agent in the weekly performance review. Agents who consistently recover low-consumption customers earn recognition in the team leaderboard. If recovery fails and the customer ends the month in Bucket 1, they are auto-flagged for retention review next month.',
    tags: ['low-consumption', 'recovery', 'action-plan', 'check-in', 'escalation'], d: 'intermediate', cat: 'class-consumption', top: 'low-consumption'
  },
  {
    n: 'KB-1501', t: 'High Consumption Engagement SOP',
    s: 'How to engage and support customers who are actively consuming 12+ classes per month.',
    c: 'High-consumption customers (12+ classes/month) are your most engaged and valuable customers. The engagement SOP ensures they feel appreciated and continue their momentum. Monthly check-in call: Congratulate their progress, discuss learning milestones, and ask about their experience.\n\nDuring the call: Review their CEFR level progress, share any available performance data from teachers, and discuss upcoming learning goals. Ask if they\'re satisfied with their current teacher and schedule. High-consumption customers are prime candidates for referral program engagement (KB-2010) — they\'re more likely to recommend 51Talk because they\'re actively experiencing the value. Document their satisfaction level and any feedback for the quality team.',
    tags: ['high-consumption', 'engagement', 'appreciation', 'check-in', 'satisfaction'], d: 'beginner', cat: 'class-consumption', top: 'high-consumption'
  },
  {
    n: 'KB-1502', t: 'Growth Recognition & Motivation SOP',
    s: 'How to recognize customer growth milestones and maintain learning motivation.',
    c: 'Recognize customers at key milestones: 50 classes completed, 100 classes completed, CEFR level advancement, and monthly streaks (3+ consecutive months of 12+ classes). Send personalized congratulations via WhatsApp with specific progress details.\n\nMotivation techniques: Share relatable success stories from other KSA learners (anonymized), set micro-goals for the next month (e.g., "Let\'s aim for your first 15-class month!"), and connect their progress to their original learning goals. For customers approaching CEFR level transitions, explain what the next level unlocks professionally (refer to KB-015). Recognition drives retention — customers who receive regular milestone acknowledgment have 40% higher renewal rates.',
    tags: ['growth', 'recognition', 'motivation', 'milestones', 'retention'], d: 'intermediate', cat: 'class-consumption', top: 'high-consumption'
  },
  {
    n: 'KB-1503', t: 'Next-Level Commitment Expansion SOP',
    s: 'How to guide high-performing customers toward package upgrades or extended commitments.',
    c: 'When a customer consistently maintains high consumption (12+ classes for 3 consecutive months), they may be ready for commitment expansion. Approach this as a value conversation, not a sales pitch: "Based on your amazing progress, I think you could benefit from our [premium/extended] package."\n\nExpansion opportunities include: upgrading to more classes per month, extending the validity period at a better rate, adding specialized courses (business English, exam prep), or enrolling additional family members. Always frame the expansion in terms of the customer\'s stated goals. If the customer shows interest, provide a comparison of current vs. upgraded package benefits. Do not pressure — note the interest in the CRM for follow-up during the next regular check-in.',
    tags: ['commitment', 'expansion', 'upgrade', 'high-consumption', 'value'], d: 'advanced', cat: 'class-consumption', top: 'high-consumption'
  },
  {
    n: 'KB-1601', t: 'Absence Warning SOP (3 absences/month)',
    s: 'Warning procedure when a customer accumulates 3 or more absences in a calendar month.',
    c: 'An absence warning is triggered automatically when a customer reaches 3 no-show absences within a calendar month. Upon trigger: (1) Call the customer within 24 hours to understand the reason for absences, (2) Express concern using empathetic language from the CARE framework, (3) Identify barriers and offer solutions.\n\nCommon absence reasons and responses: Forgot about class → set up app notifications and WhatsApp reminders. Schedule conflict → adjust the fixed schedule. Lost motivation → re-engage using Growth Recognition techniques (KB-1502). Technical issues → troubleshoot immediately. Document the absence warning interaction in the CRM and set a follow-up for 48 hours. If absences continue (5+ in a month), escalate to TL.',
    tags: ['absence', 'warning', 'no-show', 'intervention', '3-absences'], d: 'beginner', cat: 'class-consumption', top: 'warnings-policies'
  },
  {
    n: 'KB-1602', t: 'Class Interruption Warning SOP (no booking 7 days)',
    s: 'Warning procedure when a customer has no class bookings for 7 consecutive days.',
    c: 'A class interruption warning is triggered when the system detects no upcoming bookings and no classes attended for 7 consecutive days. This is a high-risk signal for customer churn and requires immediate action.\n\nStep 1: Call the customer within 4 hours of the alert (during business hours). Step 2: Use an empathetic opening — "I noticed your schedule is empty this week and I want to make sure everything is alright." Step 3: Help the customer book classes during the call itself — don\'t just ask them to do it later. Step 4: If the customer is considering cancellation, transition to the Retention Attempt Workflow (KB-3001). Step 5: Set a 3-day follow-up to confirm the customer attended their re-booked class.',
    tags: ['interruption', 'warning', 'no-booking', '7-days', 'churn-risk'], d: 'beginner', cat: 'class-consumption', top: 'warnings-policies'
  },
  {
    n: 'KB-1701', t: 'Minimum Class Attendance Policy (12/month)',
    s: 'Company policy requiring customers to attend a minimum of 12 classes per month for optimal learning.',
    c: 'The 51Talk minimum class attendance policy sets 12 classes per month as the baseline for effective learning outcomes. This is not a contractual obligation but a strongly recommended standard communicated during onboarding (KB-1103) and reinforced through regular interactions.\n\nAgents should position the 12-class minimum as a benefit: "To get the best results from your investment, we recommend at least 12 classes per month — that\'s about 3 per week." When customers fall below this threshold, agents must initiate the appropriate intervention based on the consumption bucket (KB-1302). The 12-class standard is used in performance dashboards to calculate team consumption health metrics.',
    tags: ['policy', 'minimum-attendance', '12-classes', 'standard', 'learning'], d: 'beginner', cat: 'class-consumption', top: 'warnings-policies'
  },
  {
    n: 'KB-1702', t: 'Class Consumption Deduction Policy',
    s: 'Policy explaining that 12 classes are deducted monthly regardless of actual attendance.',
    c: 'Per company policy, 12 classes are deducted from the customer\'s package balance at the end of each month, regardless of how many classes were actually attended. This means customers who attend fewer than 12 classes effectively lose unused classes.\n\nThis policy must be communicated clearly during onboarding (KB-1103) and whenever a customer asks about their remaining balance. Frame it constructively: "Your package is designed for at least 12 classes per month, and those classes are reserved for you each month. That\'s why we encourage you to use all of them!" If a customer expresses frustration about this policy, use empathetic acknowledgment and redirect to the value of consistent learning. Never promise exceptions to this policy — escalate to TL if the customer insists.',
    tags: ['policy', 'deduction', '12-classes', 'consumption', 'balance'], d: 'beginner', cat: 'class-consumption', top: 'warnings-policies'
  },
  {
    n: 'KB-1801', t: 'Mandatory First Call Policy Communication Notes',
    s: 'Key policy points that must be communicated during every first call without exception.',
    c: 'The following policy points are mandatory communication items during every first call and must be documented as "communicated" in the CRM: (1) Minimum 12 classes/month recommendation, (2) Monthly deduction policy, (3) Absence warning threshold (3/month), (4) Class interruption trigger (7 days no booking), (5) Fixed schedule benefits and how to set it up.\n\nAdditional mandatory items for KSA customers: time zone awareness (confirm the customer\'s time zone matches the system setting), WhatsApp as the primary communication channel, and the Course Manager\'s role as their dedicated point of contact. If any of these items are not communicated during the first call, the call is flagged as "Incomplete First Pass" during quality audits.',
    tags: ['first-call', 'mandatory', 'policy', 'communication', 'compliance'], d: 'beginner', cat: 'class-consumption', top: 'warnings-policies'
  },

  // ── Fixed Schedule & Referral Program (sales) ──
  {
    n: 'KB-1901', t: 'Fixed Schedule System Overview',
    s: 'Overview of the fixed schedule booking system and how it works for customers and agents.',
    c: 'The Fixed Schedule system allows customers to set recurring weekly class slots that are automatically booked with the same teacher at the same time each week. This eliminates the need for manual daily bookings and ensures consistency in the learning experience.\n\nHow it works: The agent helps the customer select preferred time slots during onboarding (KB-1104). The system automatically books these slots each week and assigns the customer\'s preferred teacher. If the preferred teacher is unavailable, the Teacher Replacement Logic (KB-1903) applies. Customers can modify their fixed schedule anytime through the app or by contacting their Course Manager. Fixed schedule customers have 30% higher consumption rates compared to manual-booking customers.',
    tags: ['fixed-schedule', 'system', 'overview', 'booking', 'automation'], d: 'beginner', cat: 'sales', top: 'fixed-schedule'
  },
  {
    n: 'KB-1902', t: 'Fixed Schedule Value Proposition',
    s: 'How to present the fixed schedule as a benefit to customers during education conversations.',
    c: 'Position the fixed schedule as a premium convenience feature: "With Fixed Schedule, your classes are automatically booked every week — same time, same teacher. You never have to worry about forgetting to book or losing your favorite teacher\'s slot."\n\nKey value points to communicate: (1) Consistency leads to faster learning progress, (2) Same teacher builds rapport and personalized learning, (3) No daily booking hassle, (4) Priority teacher assignment, (5) Easy to modify if life circumstances change. Use social proof: "Most of our successful students in KSA use the Fixed Schedule because it fits perfectly with their work routine." Address common objections: "What if I need to skip a day?" — Explain the easy cancellation process.',
    tags: ['fixed-schedule', 'value-proposition', 'customer-education', 'benefits'], d: 'beginner', cat: 'sales', top: 'fixed-schedule'
  },
  {
    n: 'KB-1903', t: 'Fixed Schedule Teacher Replacement Logic',
    s: 'How the system handles teacher unavailability in the fixed schedule and agent communication.',
    c: 'When a fixed-schedule teacher is unavailable (sick leave, training, holiday), the system automatically assigns a replacement teacher based on: (1) Same subject specialization, (2) Similar teaching style rating, (3) Available at the same time slot, (4) Previous positive interaction with the student if any.\n\nThe agent must notify the customer about the replacement via WhatsApp at least 12 hours before the class: "Hi [Name], your regular teacher [Teacher Name] is unavailable tomorrow. We\'ve assigned [Replacement Teacher] who specializes in the same area. Your class time remains the same." If the customer prefers to reschedule instead, help them find an alternative slot within the same week. Track replacement frequency — if a teacher is frequently unavailable, flag it to the TL.',
    tags: ['fixed-schedule', 'teacher-replacement', 'substitution', 'notification'], d: 'beginner', cat: 'sales', top: 'fixed-schedule'
  },
  {
    n: 'KB-2010', t: 'Referral Program Business Purpose',
    s: 'The business rationale behind the referral program and why it matters for 51Talk KSA.',
    c: 'The referral program is a strategic growth channel for 51Talk KSA. Customer referrals have the highest conversion rate (35% vs 12% for other channels) and the lowest acquisition cost. Referred customers also show 25% higher retention rates because they start with trust built through the referrer\'s recommendation.\n\nFor agents, referral success directly impacts performance metrics and career growth. Each validated referral contributes to the agent\'s monthly targets and is tracked in the DPR report. The program creates a win-win: customers receive rewards for sharing their positive experience, and 51Talk grows its student base through authentic word-of-mouth in the KSA community.',
    tags: ['referral', 'business-purpose', 'growth', 'acquisition', 'strategy'], d: 'intermediate', cat: 'sales', top: 'referral-program'
  },
  {
    n: 'KB-2011', t: 'Referral Program Value (Company vs Customer)',
    s: 'Understanding the dual value of the referral program for both the company and the customer.',
    c: 'Company value: Each successful referral reduces customer acquisition cost by approximately 60% compared to paid advertising. Referred customers have higher lifetime value due to stronger initial engagement and trust-based onboarding. The referral network also provides organic brand advocacy in the KSA market.\n\nCustomer value: Referrers receive tangible rewards (bonus classes, discounts on renewal, gift cards) for each validated referral. They also gain social currency — recommending a service they genuinely benefit from strengthens their relationships. Position the referral program as "sharing your success story" rather than "selling for us." When agents understand both sides of the value equation, they can present the program more authentically.',
    tags: ['referral', 'value', 'company', 'customer', 'rewards'], d: 'intermediate', cat: 'sales', top: 'referral-program'
  },
  {
    n: 'KB-2101', t: 'Customer Lifecycle Funnel Education',
    s: 'Understanding the customer journey from acquisition to revenue and the CM\'s role at each stage.',
    c: 'The customer lifecycle funnel has five stages: Acquisition → Onboarding → Engagement → Retention → Revenue. As a Course Manager, you play a critical role at every stage after acquisition. Onboarding: First call and setup (KB-1101 to KB-1107). Engagement: Consumption monitoring and motivation (KB-1301 to KB-1503). Retention: Proactive intervention and relationship maintenance (KB-3001 to KB-3004). Revenue: Referral generation and package expansion (KB-1503, KB-2010).\n\nUnderstanding where each customer sits in the funnel helps you prioritize actions. New customers (M0-M2) need heavy onboarding support. Established customers (M3-M6) need engagement focus. Long-term customers (M7+) are prime for referral and expansion conversations. Check the customer\'s month-since-enrollment in the CRM to guide your approach.',
    tags: ['lifecycle', 'funnel', 'acquisition', 'revenue', 'customer-journey'], d: 'advanced', cat: 'sales', top: 'referral-strategy'
  },
  {
    n: 'KB-2102', t: 'Relationship Strength Model',
    s: 'Framework for assessing and building relationship strength with customers over time.',
    c: 'The Relationship Strength Model categorizes customer relationships into four levels: Transactional (basic service interactions only), Familiar (customer knows agent by name), Trusted (customer shares personal context and concerns openly), and Advocate (customer actively promotes 51Talk to others).\n\nTo advance relationships: Transactional → Familiar: Use the customer\'s name, remember previous conversation details, follow up on personal topics mentioned. Familiar → Trusted: Share relevant insights proactively, be honest about limitations, go above and beyond on service requests. Trusted → Advocate: Recognize loyalty, create referral opportunities naturally, involve them in feedback initiatives. The strongest predictor of referral success is relationship level — Advocates generate 5x more referrals than Transactional customers.',
    tags: ['relationship', 'strength', 'model', 'trust', 'advocacy'], d: 'advanced', cat: 'sales', top: 'referral-strategy'
  },
  {
    n: 'KB-2201', t: 'Referral Link Sharing Policy (M0 restriction)',
    s: 'Policy restricting referral link sharing during the customer\'s first month (M0).',
    c: 'Referral links must NOT be shared with customers during their first month (M0) of enrollment. This policy exists because: (1) New customers haven\'t experienced enough of the service to make an authentic recommendation, (2) Early referral requests can feel pressuring and damage the relationship, (3) M0 customers have the highest churn risk and referring others while potentially cancelling creates a poor experience.\n\nThe system automatically prevents referral link generation for M0 customers. If a customer proactively asks about referring someone during M0, respond positively: "That\'s wonderful that you\'re already thinking about sharing! We\'ll set up your referral link next month once you\'ve had a chance to fully experience our service." Note the interest in the CRM for M1 follow-up.',
    tags: ['referral', 'link-sharing', 'M0-restriction', 'policy', 'timing'], d: 'beginner', cat: 'sales', top: 'referral-strategy'
  },
  {
    n: 'KB-2202', t: 'CM Exclusive Referral Submission Process',
    s: 'The process for Course Managers to submit and track referral leads through the dedicated channel.',
    c: 'All referral submissions must go through the CM Exclusive channel — agents cannot submit referrals through other departments\' systems. Process: (1) Collect the referred person\'s name, phone number, and relationship to the customer, (2) Enter the referral in the CRM referral module with the referring customer\'s student ID, (3) The system auto-generates a unique referral tracking code.\n\nAfter submission: The sales team contacts the referred lead within 48 hours. The CM receives status updates in their dashboard: Submitted → Contacted → Trial Booked → Enrolled → Validated. A referral is "validated" only when the referred person completes their first paid month. Inform the referring customer of progress at key milestones to maintain their engagement with the program.',
    tags: ['referral', 'submission', 'cm-exclusive', 'process', 'tracking'], d: 'beginner', cat: 'sales', top: 'referral-strategy'
  },
  {
    n: 'KB-2301', t: 'Lead Targeting Strategy',
    s: 'How to identify and approach customers most likely to provide quality referral leads.',
    c: 'Not all customers are equally likely to provide referrals. Target customers who are: (1) In consumption Bucket 3 (12+ classes/month) — they\'re actively experiencing value, (2) Relationship level "Trusted" or "Advocate" — they have genuine positive sentiment, (3) M3+ enrollment — they have enough experience to recommend authentically, (4) Recently achieved a milestone — they\'re emotionally engaged.\n\nApproach timing matters: The best moments to discuss referrals are after positive interactions — successful retention recovery, milestone congratulations, or positive teacher feedback. Never bring up referrals during complaint resolution or low-consumption intervention calls. Use natural conversation bridges: "Since you\'re seeing such great progress with [child\'s name], do you know any other parents who might be interested in English classes for their kids?"',
    tags: ['lead-targeting', 'strategy', 'referral', 'customer-selection', 'timing'], d: 'advanced', cat: 'sales', top: 'lead-management'
  },
  {
    n: 'KB-2302', t: 'Referral Lead Validation Requirement',
    s: 'Requirements for a referral lead to be considered valid and count toward agent targets.',
    c: 'A referral lead is validated when ALL of the following criteria are met: (1) The referred person is a new customer (not a returning or existing student), (2) The referred person completes enrollment and makes the first payment, (3) The referred person completes at least one month of active classes, (4) The referring customer is still active at the time of validation.\n\nInvalid referrals include: self-referrals, referrals of existing students, referrals where the contact information is incorrect, and referrals from customers who cancel before the referred person enrolls. Validation is processed by the finance team at the end of each month. Agents can track validation status in real-time through their dashboard. Disputed validations are escalated to the Operations Manager for review.',
    tags: ['referral', 'validation', 'requirements', 'criteria', 'targets'], d: 'beginner', cat: 'sales', top: 'lead-management'
  },
  {
    n: 'KB-2401', t: 'Manual Referral Validation Decision Tree',
    s: 'Decision tree for manually validating ambiguous referral cases.',
    c: 'When the automated validation system flags a referral as "Review Required," use this decision tree: Question 1: Is the referred person a genuinely new customer? (Check phone/email against all existing records) → No = Reject. Question 2: Did the referring customer actively participate in the referral? (Check CRM logs for referral link usage or CM-submitted referral) → No = Reject.\n\nQuestion 3: Did the referred person complete the enrollment independently? (Verify no coercion or incentive manipulation) → No = Review with TL. Question 4: Is the referring customer still active? (Check current enrollment status) → No = Hold until status is confirmed. If all answers are Yes = Approve the referral. Document the manual validation decision with reasoning in the referral audit trail. All manual validations must be countersigned by a TL or Operations Manager.',
    tags: ['referral', 'manual-validation', 'decision-tree', 'review', 'audit'], d: 'advanced', cat: 'sales', top: 'referral-validation'
  },
  {
    n: 'KB-2501', t: 'Referral Check-in & Incentive Mechanics',
    s: 'How referral check-ins work and the incentive structure for customers and agents.',
    c: 'Referral check-ins are scheduled touchpoints with referring customers to maintain engagement with the program. Check-in schedule: After referral submission (confirm receipt), after lead is contacted (share progress), after enrollment (congratulate and deliver reward), and monthly thereafter (for active referrers).\n\nIncentive structure for customers: Tier 1 (1 referral): Bonus classes or small gift card. Tier 2 (3 referrals): Premium reward (larger gift card, extended package). Tier 3 (5+ referrals): VIP status with exclusive benefits. Agent incentives: Each validated referral contributes to monthly performance targets and may trigger bonus payouts based on team targets. Always present incentives as appreciation, not payment: "As a thank-you for sharing 51Talk with your community..."',
    tags: ['referral', 'check-in', 'incentives', 'rewards', 'tiers'], d: 'intermediate', cat: 'sales', top: 'referral-validation'
  },
  {
    n: 'KB-2502', t: 'Random Gift Distribution SOP',
    s: 'Procedure for distributing surprise gifts to loyal customers as part of the engagement program.',
    c: 'The Random Gift Distribution program targets high-value customers for surprise appreciation gifts. Eligible customers: 6+ months enrolled, Bucket 3 consumption, and no active complaints. The gift pool includes: branded merchandise, bonus classes, digital gift cards, and learning materials.\n\nDistribution process: (1) The system generates a monthly random selection of eligible customers, (2) Agents are assigned customers from the list, (3) Call the customer with the surprise: "I have great news — you\'ve been selected for a special appreciation gift from 51Talk!", (4) Arrange delivery or digital distribution, (5) Document the interaction and customer reaction. Random gifts significantly boost NPS scores and create organic social media mentions. Never use gifts as a retention tool during cancellation discussions — they must remain genuinely random.',
    tags: ['gift', 'distribution', 'random', 'appreciation', 'engagement'], d: 'beginner', cat: 'sales', top: 'referral-validation'
  },
  {
    n: 'KB-2601', t: 'M0 Referral Restriction Policy',
    s: 'Full policy details on the M0 (first month) referral restriction and enforcement.',
    c: 'M0 Referral Restriction: No referral links, referral codes, or referral program promotions may be shared with or initiated by customers in their first month (M0) of enrollment. This policy is enforced both systemically (link generation blocked) and operationally (agent compliance monitored in quality audits).\n\nRationale: M0 customers are in the onboarding phase and their experience is still forming. Premature referral requests can: (1) Create pressure that damages the customer relationship, (2) Generate low-quality leads from customers who haven\'t validated the product, (3) Risk reputation damage if the referrer churns shortly after referring. Exceptions: None. Even if a customer proactively requests to refer someone during M0, the agent must defer to M1. See KB-2201 for the recommended response script.',
    tags: ['M0', 'restriction', 'policy', 'referral', 'enforcement'], d: 'beginner', cat: 'sales', top: 'referral-validation'
  },

  // ── Soft Skills & CX (soft-skills-cx) ──
  {
    n: 'KB-3101', t: 'CARE Empathy Response Framework',
    s: 'The CARE framework for delivering empathetic responses: Clarify, Acknowledge, Respond, Ensure.',
    c: 'CARE is the standard empathy response framework for all customer interactions: C — Clarify: Ask clarifying questions to fully understand the customer\'s concern before responding. "Can you tell me more about what happened?" A — Acknowledge: Validate the customer\'s feelings with genuine empathy. "I completely understand why that would be frustrating." R — Respond: Provide a clear, actionable response that addresses the concern. "Here\'s what I\'m going to do for you right now..." E — Ensure: Confirm the customer is satisfied with the resolution and set expectations for next steps.\n\nThe CARE framework must be applied in every call, especially during retention (KB-3001), complaint handling (KB-3401), and absence warning calls (KB-1601). Quality audits evaluate CARE compliance as a core scoring component. Practice the framework until it becomes natural — scripted empathy sounds insincere.',
    tags: ['CARE', 'empathy', 'framework', 'clarify', 'acknowledge'], d: 'intermediate', cat: 'soft-skills-cx', top: 'empathy-care'
  },
  {
    n: 'KB-3102', t: 'Empathy vs Sympathy vs Apology Rules',
    s: 'Understanding the difference between empathy, sympathy, and apology and when to use each.',
    c: 'Empathy: Understanding and sharing the customer\'s feelings — "I understand how frustrating it must be when the class doesn\'t connect properly." Use empathy in every interaction. Sympathy: Feeling sorry for the customer — "I\'m so sorry you\'re going through this." Use sympathy sparingly for genuinely difficult personal situations, not routine service issues.\n\nApology: Accepting responsibility for a mistake — "I apologize for the inconvenience this has caused. This shouldn\'t have happened." Use apologies only when 51Talk is genuinely at fault (system errors, missed commitments, incorrect information provided). Never apologize for policies or things outside our control. Key rule: Lead with empathy always. Add sympathy for personal hardships. Reserve apologies for genuine errors. Excessive apologies undermine credibility. Example of wrong approach: "I\'m sorry, I\'m sorry, I apologize" — this sounds weak. Right approach: "I completely understand your frustration, and I\'m going to fix this for you right now."',
    tags: ['empathy', 'sympathy', 'apology', 'rules', 'communication'], d: 'intermediate', cat: 'soft-skills-cx', top: 'empathy-care'
  },
  {
    n: 'KB-3103', t: 'Discovery Question Rule of 3 SOP',
    s: 'The Rule of 3 for discovery questions: ask at least 3 open-ended questions before proposing solutions.',
    c: 'The Rule of 3 states: before proposing any solution or taking action on a customer\'s concern, ask at least 3 open-ended discovery questions. This ensures you fully understand the situation and don\'t jump to assumptions.\n\nExample sequence: Question 1: "Can you walk me through what happened?" (Understand the situation) Question 2: "How has this been affecting your/your child\'s learning experience?" (Understand the impact) Question 3: "What would the ideal resolution look like for you?" (Understand expectations) Only after these 3 questions should you propose a solution. The Rule of 3 prevents the common mistake of solving the wrong problem. Quality audits check for discovery question depth — agents who consistently ask 3+ questions score 20% higher on customer satisfaction metrics.',
    tags: ['discovery', 'questions', 'rule-of-3', 'open-ended', 'listening'], d: 'intermediate', cat: 'soft-skills-cx', top: 'empathy-care'
  },
  {
    n: 'KB-3201', t: 'Ownership Closing Standard',
    s: 'Standard for closing calls with ownership language that ensures the customer feels supported.',
    c: 'Every call must close with ownership language that leaves the customer feeling confident their issue is being handled. The Ownership Closing Standard has three components: (1) Summary — restate what was discussed and agreed upon: "So to confirm, we\'ve adjusted your schedule to [details] and your next class is on [date]." (2) Commitment — state what you will personally do next: "I will personally follow up with you on [day] to make sure everything is working well." (3) Availability — assure the customer you\'re accessible: "If anything comes up before then, you have my WhatsApp and I\'m here to help."\n\nAvoid weak closings like "Is there anything else?" without the ownership components. The closing is the last impression — make it strong and personal. Quality audits evaluate closing ownership as a separate scoring dimension.',
    tags: ['ownership', 'closing', 'standard', 'commitment', 'call-quality'], d: 'beginner', cat: 'soft-skills-cx', top: 'ownership-proactivity'
  },
  {
    n: 'KB-3202', t: 'Proactive Help Behavior Standard',
    s: 'Standard for proactively identifying and addressing customer needs before they become problems.',
    c: 'Proactive Help means anticipating customer needs and acting before they ask. Examples: (1) Noticing a customer\'s consumption dropping and calling before the warning triggers, (2) Sending a WhatsApp reminder about an upcoming class change before the customer discovers it, (3) Sharing relevant learning tips based on the customer\'s current CEFR level without being asked.\n\nThe standard requires agents to review each customer\'s profile before any interaction and identify one proactive action to take. During quality audits, proactive help behaviors earn bonus points. Top-performing agents consistently demonstrate 3+ proactive actions per week per customer. Examples of proactive messages: "I noticed [child\'s name] has been doing really well in speaking exercises — here\'s a fun practice activity you can do together at home!" This builds trust and positions the CM as a genuine partner in the learning journey.',
    tags: ['proactive', 'help', 'anticipation', 'customer-needs', 'engagement'], d: 'intermediate', cat: 'soft-skills-cx', top: 'ownership-proactivity'
  },
  {
    n: 'KB-3301', t: 'Standard Call Flow Model',
    s: 'The standard model for structuring any customer call from opening to closing.',
    c: 'Every customer call follows the Standard Call Flow Model with five phases: Phase 1 — Opening (30 seconds): Warm greeting, identify yourself, state the purpose of the call. Phase 2 — Discovery (2-3 minutes): Ask open-ended questions to understand the customer\'s current situation, use the Rule of 3 (KB-3103). Phase 3 — Action (3-5 minutes): Address the customer\'s needs, provide information, make changes, or resolve issues.\n\nPhase 4 — Value Add (1-2 minutes): Proactive help behavior — share something useful the customer didn\'t ask for. Phase 5 — Closing (1 minute): Ownership closing with summary, commitment, and availability (KB-3201). Total target call duration: 7-12 minutes depending on call type. Deviations from the model are acceptable for complex issues but the core phases should always be present. Quality audits evaluate adherence to the call flow model.',
    tags: ['call-flow', 'model', 'structure', 'phases', 'standard'], d: 'beginner', cat: 'soft-skills-cx', top: 'call-flow-transitions'
  },
  {
    n: 'KB-3302', t: 'Referral Transition From Service Conversation',
    s: 'How to naturally transition from a service conversation to a referral opportunity.',
    c: 'The referral transition should feel natural and never forced. Best transition moments: after resolving an issue successfully (customer is in a positive emotional state), after sharing good progress news, or after the customer expresses satisfaction. Transition phrases: "By the way, since you\'re having such a great experience, have you thought about sharing 51Talk with anyone?" or "Many parents in your area are looking for English classes for their kids — would you know anyone who might be interested?"\n\nRules: (1) Never transition to referral during a complaint call, (2) Only transition if the conversation has been positive, (3) If the customer seems hesitant, don\'t push — simply say "No problem at all, just thought I\'d mention it," (4) Maximum one referral mention per call, (5) Check M0 restriction before mentioning (KB-2601). The transition should take no more than 30 seconds and should not derail the primary purpose of the call.',
    tags: ['referral', 'transition', 'service-call', 'natural', 'timing'], d: 'intermediate', cat: 'soft-skills-cx', top: 'call-flow-transitions'
  },
  {
    n: 'KB-3401', t: 'Customer Concern Handling Tone Standard',
    s: 'Required tone and communication standards when handling customer concerns and complaints.',
    c: 'When handling customer concerns, the required tone is: calm, confident, and caring. Calm: Maintain an even vocal tone regardless of the customer\'s emotional state. Never match a frustrated customer\'s intensity. Confident: Speak with assurance that you can help — uncertainty erodes trust. Caring: Express genuine concern for the customer\'s experience.\n\nProhibited tones: defensive ("That\'s not our fault"), dismissive ("It\'s not a big deal"), robotic ("I understand your frustration" repeated mechanically), and overly casual (slang, laughing at concerns). Voice modulation: Slow down when the customer is upset, pause after empathetic statements to let them land, and use the customer\'s name to personalize the interaction. Record yourself handling difficult calls and review with your TL for coaching opportunities.',
    tags: ['tone', 'concern-handling', 'communication', 'calm', 'confident'], d: 'intermediate', cat: 'soft-skills-cx', top: 'concern-handling'
  },
  {
    n: 'KB-3402', t: 'Academic Concern Trust-Building Communication',
    s: 'How to handle academic concerns (learning pace, teacher quality, curriculum) with trust-building responses.',
    c: 'Academic concerns require specialized trust-building communication because they touch on the customer\'s core investment — their child\'s or their own learning outcomes. Common academic concerns: "My child isn\'t improving," "The teacher doesn\'t explain well," "The lessons are too easy/hard," "I don\'t see the value."\n\nTrust-building response framework: (1) Validate: "Your concern about [child\'s] progress is completely valid — you\'re investing in their future and you deserve to see results." (2) Evidence: Share specific data points — class attendance, teacher feedback, CEFR assessment progress. (3) Action: Propose a concrete improvement plan — teacher adjustment, level reassessment, additional practice resources. (4) Follow-up: "I\'ll personally check in with the teacher this week and get back to you with a detailed progress update by [day]." Academic concerns that aren\'t addressed within 48 hours escalate to retention risk — treat them with urgency.',
    tags: ['academic', 'concern', 'trust-building', 'learning', 'progress'], d: 'intermediate', cat: 'soft-skills-cx', top: 'concern-handling'
  },

  // ── Testing & Technical Troubleshooting (technical) ──
  {
    n: 'KB-2801', t: 'Oral Test Trigger Scenarios',
    s: 'When and why oral tests are triggered for students, and the agent\'s role in the process.',
    c: 'Oral tests are triggered in the following scenarios: (1) Initial placement — when a new student enrolls to determine their starting CEFR level, (2) Level progression — when a student completes the required number of classes at their current level, (3) Teacher recommendation — when a teacher flags a student for potential level change, (4) Customer request — when a student or parent requests a reassessment.\n\nThe agent\'s role: Inform the customer about the upcoming oral test, explain the purpose (to ensure they\'re at the right learning level), and address any anxiety: "It\'s not an exam — it\'s simply a conversation to make sure your lessons are perfectly matched to your level." Schedule the test at a convenient time and send a WhatsApp reminder 24 hours before. After the test, share the results with the customer and explain any level changes.',
    tags: ['oral-test', 'trigger', 'assessment', 'CEFR', 'placement'], d: 'beginner', cat: 'technical', top: 'oral-tests'
  },
  {
    n: 'KB-2802', t: 'Oral Test Execution Procedure',
    s: 'Step-by-step procedure for administering and supporting oral tests.',
    c: 'Oral tests are conducted by designated assessment teachers, not the student\'s regular teacher. Procedure: (1) Agent schedules the test in the system, (2) System assigns an assessment teacher, (3) Agent sends the student the test details (date, time, how to join), (4) Student joins the assessment classroom at the scheduled time, (5) Assessment lasts 15-20 minutes covering speaking, listening comprehension, and basic vocabulary.\n\nDuring the test: The agent does not participate but should be available via WhatsApp in case the student has technical difficulties joining. After the test: Results are typically available within 24 hours in the system. The agent reviews the results, updates the student\'s profile, and communicates the outcome to the customer. If the level changes, explain what this means for their curriculum and any schedule adjustments needed.',
    tags: ['oral-test', 'procedure', 'execution', 'assessment', 'steps'], d: 'beginner', cat: 'technical', top: 'oral-tests'
  },
  {
    n: 'KB-2803', t: 'Oral Test Structure & Limitation Rules',
    s: 'The structure of oral tests and rules around frequency and retesting limitations.',
    c: 'Oral test structure: Part 1 — Self-introduction and warm-up questions (3 minutes). Part 2 — Picture description or situation response (5 minutes). Part 3 — Guided conversation on familiar topics (5 minutes). Part 4 — Brief reading comprehension check (2-3 minutes). The test evaluates: pronunciation, fluency, vocabulary range, grammar accuracy, and comprehension.\n\nLimitation rules: (1) Maximum one oral test per student per 60-day period (to prevent assessment fatigue), (2) Results are final — no immediate retesting (minimum 30-day wait for retest), (3) Level changes take effect from the next scheduled class, (4) Students can decline the test but will remain at their current level until the next scheduled assessment, (5) Parents/guardians may request to observe but cannot participate. If a student is unhappy with their result, use empathetic communication (KB-3101) and explain the learning plan for their assigned level.',
    tags: ['oral-test', 'structure', 'limitations', 'retesting', 'rules'], d: 'beginner', cat: 'technical', top: 'oral-tests'
  },
  {
    n: 'KB-2901', t: 'App Issue First Response Decision Tree',
    s: 'Decision tree for diagnosing and responding to customer app issues on first contact.',
    c: 'When a customer reports an app issue, follow this decision tree: Step 1: "Can you describe what\'s happening?" → Identify the symptom (can\'t log in, class won\'t load, audio/video issue, app crashes). Step 2: "What device are you using?" → Determine if it\'s iOS, Android, or web browser. Step 3: "When did this start?" → Determine if it\'s a new issue or recurring.\n\nBased on answers: Login issues → Verify credentials, check if the account is active, try password reset. Class won\'t load → Check internet speed, try closing and reopening the app, clear cache. Audio/video → Check device permissions (microphone, camera), test in another app, restart device. App crashes → Check if the app is updated to the latest version, reinstall if needed. If the issue persists after basic troubleshooting, escalate to the technical support team with the device model, OS version, and error details.',
    tags: ['app-issue', 'troubleshooting', 'decision-tree', 'diagnosis', 'first-response'], d: 'beginner', cat: 'technical', top: 'app-support'
  },
  {
    n: 'KB-2902', t: 'Remote Troubleshooting Support Rules',
    s: 'Rules and best practices for providing remote technical support to customers.',
    c: 'When providing remote troubleshooting, follow these rules: (1) Always ask permission before guiding screen actions — "Would you like me to walk you through the steps?" (2) Use simple, non-technical language — "Tap the gear icon at the top right" not "Access the settings panel." (3) Confirm each step before moving to the next — "Can you see the settings page now?"\n\nBest practices: Send step-by-step instructions via WhatsApp with screenshots from the knowledge base for the customer to follow at their own pace. If the issue requires the customer to change device settings, send the specific path: "Settings → Apps → 51Talk → Permissions → Enable Camera." Time limit: If remote troubleshooting exceeds 15 minutes without resolution, escalate to the technical team and schedule a callback. Never ask customers to share their password — if a password reset is needed, guide them through the official reset flow.',
    tags: ['remote-support', 'troubleshooting', 'rules', 'guidance', 'technical'], d: 'beginner', cat: 'technical', top: 'app-support'
  },
  {
    n: 'KB-3010', t: 'Time Zone Issue Detection Protocol',
    s: 'How to detect and diagnose time zone mismatches that affect class scheduling.',
    c: 'Time zone issues are a common source of missed classes and customer frustration, especially for KSA customers. Detection signals: (1) Customer says they joined at the right time but the class already started or hasn\'t started, (2) Class reminders show incorrect times, (3) The customer recently traveled or changed devices, (4) New customer setup with incorrect region.\n\nDiagnosis steps: Step 1: Ask the customer what time they see for their next class. Step 2: Check the system — what time does the system show? Step 3: If there\'s a mismatch, it\'s a time zone issue. Common causes: device time zone set incorrectly, app not synced to local time, or profile time zone not matching the customer\'s actual location. Proceed to Root Cause Explanation (KB-3011) and resolution.',
    tags: ['time-zone', 'detection', 'protocol', 'scheduling', 'mismatch'], d: 'beginner', cat: 'technical', top: 'troubleshooting'
  },
  {
    n: 'KB-3011', t: 'Time Zone Root Cause Explanation Script',
    s: 'Script for explaining time zone issues to customers in simple, non-technical language.',
    c: 'Use this script when explaining a time zone issue to a customer: "I\'ve found the reason for the scheduling confusion — your device\'s time zone setting doesn\'t match our system. Think of it like this: our system thinks you\'re in a different location, so it\'s showing class times for that location instead of your actual time in [Customer\'s City]."\n\nFollow up with the fix: "The good news is this is very easy to fix. I\'m going to help you update your time zone setting right now, and once we do that, all your class times will show correctly." For customers who are worried about missed classes: "Don\'t worry about any classes you may have missed because of this — I\'ll make sure they\'re rescheduled for you." Always take ownership of the resolution even though the root cause is on the customer\'s device.',
    tags: ['time-zone', 'explanation', 'script', 'root-cause', 'communication'], d: 'beginner', cat: 'technical', top: 'troubleshooting'
  },
  {
    n: 'KB-3012', t: 'iPhone Time Zone Fix Script SOP',
    s: 'Step-by-step guide for fixing time zone settings on iPhone devices.',
    c: 'For iPhone users experiencing time zone issues, follow this script while guiding the customer via WhatsApp or call: "Please go to Settings (the gear icon) → General → Date & Time. Do you see \'Set Automatically\' at the top? Please make sure that toggle is turned ON (green). This will automatically set your phone to the correct time zone based on your location."\n\nIf "Set Automatically" is already on but the time zone is still wrong: "Sometimes the automatic setting needs a refresh. Please turn \'Set Automatically\' OFF, wait 5 seconds, then turn it back ON. Then close the 51Talk app completely and reopen it." If the issue persists: "Let\'s set it manually — turn off \'Set Automatically\' and tap \'Time Zone\'. Search for [Riyadh/Jeddah/customer\'s city] and select it. Now reopen the 51Talk app." Send a WhatsApp screenshot guide for each step. Verify the fix by asking the customer to check their next class time.',
    tags: ['time-zone', 'iPhone', 'fix', 'script', 'iOS-settings'], d: 'beginner', cat: 'technical', top: 'troubleshooting'
  },

  // ── Adults Business English (adults-business-english) ──
  {
    n: 'KB-014', t: 'KSA Adults Product Positioning',
    s: 'How 51Talk positions its adult English courses in the Saudi Arabian market.',
    c: '51Talk\'s adult English courses in KSA are positioned as practical, career-focused communication training — not traditional academic English learning. The target audience is Saudi professionals aged 25-45 who need English for: business meetings, email communication, presentations, client interactions, and career advancement aligned with Vision 2030.\n\nKey positioning messages: "Learn the English that matters for your career — practical, business-focused, and designed for Saudi professionals." Differentiation from competitors: one-on-one classes (not group), flexible scheduling for busy professionals, Filipino teachers with neutral accents and business experience, and a structured CEFR-aligned curriculum that provides measurable progress. When speaking with adult prospects, focus on outcomes (promotion readiness, confidence in meetings) rather than features (number of classes, app functionality).',
    tags: ['KSA', 'adults', 'product-positioning', 'business-english', 'Vision-2030'], d: 'intermediate', cat: 'adults-business-english', top: 'product-knowledge'
  },
  {
    n: 'KB-015', t: 'CEFR Business Career Mapping Model',
    s: 'How CEFR levels map to business career outcomes for adult KSA learners.',
    c: 'The CEFR (Common European Framework of Reference) levels map directly to business career capabilities: A1 — Basic: Can handle simple greetings, introduce yourself at meetings, understand very basic written instructions. Career impact: Minimal. A2 — Elementary: Can participate in routine business conversations, write simple emails, understand common workplace phrases. Career impact: Can function in English-supported roles.\n\nB1 — Intermediate: Can participate in meetings, give short presentations, write professional emails, handle phone calls. Career impact: Qualified for roles requiring English communication. B2 — Upper Intermediate: Can negotiate, present complex ideas, write reports, and lead meetings in English. Career impact: Ready for management and client-facing international roles. C1 — Advanced: Near-native fluency in business contexts, can influence through language, handle complex negotiations. Career impact: Executive-level English capability (see KB-018). Use this mapping during onboarding and progress reviews to show adult learners the tangible career value of their investment.',
    tags: ['CEFR', 'business', 'career-mapping', 'levels', 'adults'], d: 'intermediate', cat: 'adults-business-english', top: 'product-knowledge'
  },
  {
    n: 'KB-016', t: 'Adult Course Value Proposition Pillars',
    s: 'The four value proposition pillars for 51Talk adult courses: Flexibility, Personalization, Results, Support.',
    c: 'Pillar 1 — Flexibility: Classes available 6am to midnight, book/cancel anytime, no minimum commitment per day. Designed for busy Saudi professionals who can\'t commit to fixed classroom schedules. Pillar 2 — Personalization: One-on-one classes mean every minute is focused on your development, curriculum adapted to your industry and career goals, teacher matched to your learning style.\n\nPillar 3 — Results: CEFR-aligned curriculum with measurable milestones, regular assessments to track progress, real-world skills (not just grammar rules). Pillar 4 — Support: Dedicated Course Manager as your personal learning partner, proactive check-ins, WhatsApp access for quick questions. When presenting these pillars to prospects or current students, always connect them to the customer\'s specific situation: "Since you mentioned you travel frequently for work, our Flexibility pillar is perfect for you — you can take classes from anywhere."',
    tags: ['value-proposition', 'pillars', 'flexibility', 'personalization', 'adults'], d: 'intermediate', cat: 'adults-business-english', top: 'product-knowledge'
  },
  {
    n: 'KB-017', t: 'End-to-End Mastery Learning Path (A1–C1)',
    s: 'The complete learning journey from beginner (A1) to advanced (C1) for adult learners.',
    c: 'The End-to-End Mastery Learning Path is structured across five CEFR levels, each with defined objectives and typical duration: A1 Foundation (3-6 months, 60-120 classes): Basic vocabulary, self-introduction, simple questions. Milestone: Can order coffee, introduce yourself at a meeting. A2 Building Blocks (3-6 months, 60-120 classes): Everyday conversations, basic email writing, phone greetings. Milestone: Can participate in simple workplace conversations.\n\nB1 Professional Communication (4-8 months, 80-160 classes): Meeting participation, presentation basics, professional emails, telephoning. Milestone: Can function independently in English-speaking work environments. B2 Business Fluency (6-12 months, 120-240 classes): Negotiation, report writing, leading discussions, handling complaints. Milestone: Ready for international business roles. C1 Executive Influence (6-12 months, 120-240 classes): Persuasive communication, complex negotiations, thought leadership, cross-cultural management. Milestone: Executive-level English capability. Share this path with adult learners during onboarding to set expectations and create long-term motivation.',
    tags: ['learning-path', 'A1-C1', 'mastery', 'curriculum', 'progression'], d: 'advanced', cat: 'adults-business-english', top: 'course-framework'
  },
  {
    n: 'KB-018', t: 'Executive English Influence Framework (C1)',
    s: 'Framework for C1-level executive English skills: influence, negotiation, and leadership communication.',
    c: 'The Executive English Influence Framework is the capstone of the 51Talk adult curriculum, targeting C1-level learners who need English for senior leadership roles. The framework covers three pillars: Influence — using language to persuade, inspire, and motivate teams. Includes: rhetoric techniques, storytelling in business, and persuasive writing. Negotiation — conducting complex business negotiations in English. Includes: assertive language patterns, diplomatic disagreement, and win-win framing.\n\nLeadership Communication — managing and leading teams in English. Includes: giving feedback, running all-hands meetings, crisis communication, and cross-cultural sensitivity. Each pillar has dedicated modules with real-world KSA business scenarios (e.g., presenting to a board of directors, negotiating with international partners, leading a diverse team during a project launch). This framework positions 51Talk as a premium professional development tool, not just a language course.',
    tags: ['executive', 'C1', 'influence', 'negotiation', 'leadership'], d: 'advanced', cat: 'adults-business-english', top: 'course-framework'
  },
  {
    n: 'KB-019', t: 'Saudi Business Communication Context',
    s: 'Cultural context and communication norms specific to Saudi business environments.',
    c: 'Understanding Saudi business communication norms is essential for Course Managers and informs how we teach English to KSA adults. Key cultural factors: Relationship-first culture — business relationships in KSA are built on trust and personal connection before transactions. This aligns with our Relationship Strength Model (KB-2102). Formal respect — titles and hierarchical language are important in Saudi business settings. Our curriculum teaches appropriate register for different business contexts.\n\nVision 2030 impact — the Saudi government\'s Vision 2030 is driving English language demand across all sectors. Many adult learners are motivated by government mandates for English proficiency in certain industries. Additional context: Arabic-English code-switching is common in Saudi workplaces — our curriculum embraces this reality rather than discouraging it. Meeting culture favors relationship building before business discussion — our "small talk" modules are particularly valuable. When communicating with adult KSA customers, always acknowledge the broader context of their learning journey within Saudi Arabia\'s rapid development.',
    tags: ['Saudi', 'business-communication', 'culture', 'Vision-2030', 'KSA'], d: 'advanced', cat: 'adults-business-english', top: 'course-framework'
  },
];

// ─── Main handler ────────────────────────────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  try {
    // ── Auth check ──
    const { user, error: authError } = await authenticateRequest(req);
    if (authError || !user) {
      console.error('Auth failed:', authError);
      return new Response(JSON.stringify({ error: authError || 'Authentication required' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // ── Admin client (bypasses RLS) ──
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? Deno.env.get('ghhhh') ?? '';
    if (!serviceRoleKey) {
      return new Response(JSON.stringify({ error: 'Service key not configured' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false }
    });

    // ── Verify admin role ──
    const { data: roleData } = await adminClient
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .single();

    if (!roleData || roleData.role !== 'admin') {
      return new Response(JSON.stringify({ error: 'Admin role required' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    console.log('Starting KB seed operation for user:', user.id);
    const stats = { categoriesCreated: 0, topicsCreated: 0, articlesInserted: 0, articlesUpdated: 0 };

    // ── Step 1: Upsert categories ──
    for (const cat of NEW_CATEGORIES) {
      const { data: existing } = await adminClient
        .from('kb_categories')
        .select('id')
        .eq('slug', cat.slug)
        .maybeSingle();

      if (!existing) {
        const { error } = await adminClient.from('kb_categories').insert({
          name: cat.name,
          slug: cat.slug,
          display_order: cat.display_order,
          icon: cat.icon,
          description: cat.description,
          is_active: true,
        });
        if (error) console.error('Category insert error:', cat.slug, error.message);
        else stats.categoriesCreated++;
      }
    }
    console.log(`Categories: ${stats.categoriesCreated} created`);

    // ── Fetch all categories for ID lookup ──
    const { data: allCategories } = await adminClient
      .from('kb_categories')
      .select('id, slug');
    const catMap = new Map((allCategories || []).map((c: any) => [c.slug, c.id]));

    // ── Step 2: Upsert topics ──
    for (const topic of NEW_TOPICS) {
      const categoryId = catMap.get(topic.category_slug);
      if (!categoryId) {
        console.error('Category not found for topic:', topic.slug, topic.category_slug);
        continue;
      }

      const { data: existing } = await adminClient
        .from('kb_topics')
        .select('id')
        .eq('slug', topic.slug)
        .eq('category_id', categoryId)
        .maybeSingle();

      if (!existing) {
        const { error } = await adminClient.from('kb_topics').insert({
          name: topic.name,
          slug: topic.slug,
          category_id: categoryId,
          display_order: topic.display_order,
          description: topic.description,
          is_active: true,
        });
        if (error) console.error('Topic insert error:', topic.slug, error.message);
        else stats.topicsCreated++;
      }
    }
    console.log(`Topics: ${stats.topicsCreated} created`);

    // ── Fetch all topics for ID lookup ──
    const { data: allTopics } = await adminClient
      .from('kb_topics')
      .select('id, slug, category_id');
    const topicMap = new Map<string, string>();
    for (const t of (allTopics || []) as any[]) {
      const catSlug = [...catMap.entries()].find(([, id]) => id === t.category_id)?.[0] || '';
      topicMap.set(`${catSlug}:${t.slug}`, t.id);
    }

    // ── Step 3: Upsert articles ──
    for (const art of ARTICLES) {
      const topicId = topicMap.get(`${art.cat}:${art.top}`);
      if (!topicId) {
        console.error('Topic not found for article:', art.n, `${art.cat}:${art.top}`);
        continue;
      }

      const { data: existing } = await adminClient
        .from('knowledge_articles')
        .select('id')
        .eq('article_number', art.n)
        .maybeSingle();

      if (existing) {
        // Update existing
        const { error } = await adminClient
          .from('knowledge_articles')
          .update({
            title: art.t,
            content: art.c,
            summary: art.s,
            tags: art.tags,
            difficulty_level: art.d,
            category: art.cat,
            topic_id: topicId,
            is_published: true,
            visibility: 'all',
          })
          .eq('id', existing.id);
        if (error) console.error('Article update error:', art.n, error.message);
        else stats.articlesUpdated++;
      } else {
        // Insert new
        const { error } = await adminClient
          .from('knowledge_articles')
          .insert({
            article_number: art.n,
            title: art.t,
            content: art.c,
            summary: art.s,
            tags: art.tags,
            difficulty_level: art.d,
            category: art.cat,
            topic_id: topicId,
            is_published: true,
            visibility: 'all',
            created_by: user.id,
          });
        if (error) console.error('Article insert error:', art.n, error.message);
        else stats.articlesInserted++;
      }
    }
    console.log(`Articles: ${stats.articlesInserted} inserted, ${stats.articlesUpdated} updated`);

    // ── Step 4: Trigger embedding generation (fire-and-forget) ──
    if (stats.articlesInserted > 0) {
      console.log('Triggering embedding generation for new articles...');
      (async () => {
        try {
          const { data: newArticles } = await adminClient
            .from('knowledge_articles')
            .select('id')
            .is('embedding', null)
            .eq('is_published', true)
            .limit(100);

          for (const article of (newArticles || [])) {
            try {
              await adminClient.functions.invoke('kb-generate-embeddings', {
                body: { article_id: article.id }
              });
            } catch (e) {
              console.error('Embedding generation failed for:', article.id, e);
            }
          }
          console.log('Embedding generation triggered for', (newArticles || []).length, 'articles');
        } catch (e) {
          console.error('Embedding batch trigger failed:', e);
        }
      })().catch((e: unknown) => console.error('Background embedding task failed:', e));
    }

    const result = {
      success: true,
      stats,
      message: `Seeded ${stats.articlesInserted + stats.articlesUpdated} articles (${stats.articlesInserted} new, ${stats.articlesUpdated} updated) across ${stats.categoriesCreated} new categories and ${stats.topicsCreated} new topics.`
    };
    console.log('Seed complete:', result.message);

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });

  } catch (err) {
    console.error('Seed KB error:', err);
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
