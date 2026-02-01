-- Create enums for call types, follow-up plans, goals, ticket priority, and statuses
CREATE TYPE public.call_type AS ENUM (
  'service_class_consumption',
  'service_referral',
  'service_technical',
  'service_followup',
  'sop_first_call',
  'sop_warning_absence',
  'sop_warning_class_interruption',
  'sop_monthly_12plus',
  'sop_monthly_8_11',
  'sop_monthly_1_7'
);

CREATE TYPE public.follow_up_plan AS ENUM ('weekly', 'bi_weekly');

CREATE TYPE public.goal_type AS ENUM ('work', 'learning_field', 'achievement');

CREATE TYPE public.call_status AS ENUM ('in_progress', 'completed', 'cancelled');

CREATE TYPE public.follow_up_status AS ENUM ('pending', 'completed', 'missed');

CREATE TYPE public.ticket_priority AS ENUM ('low', 'medium', 'high', 'urgent');

CREATE TYPE public.ticket_status AS ENUM ('open', 'in_progress', 'resolved', 'closed');

-- 1. Create customers table
CREATE TABLE public.customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  follow_up_plan public.follow_up_plan,
  follow_up_day TEXT,
  follow_up_time TIME,
  goal_type public.goal_type,
  goal_description TEXT,
  behavior_remark TEXT,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Create customer_remarks table
CREATE TABLE public.customer_remarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  agent_id UUID NOT NULL,
  remark_text TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Create calls table
CREATE TABLE public.calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  agent_id UUID NOT NULL,
  call_type public.call_type NOT NULL,
  recording_url TEXT,
  transcription TEXT,
  ai_generated_remark TEXT,
  duration_seconds INTEGER,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  status public.call_status NOT NULL DEFAULT 'in_progress'
);

-- 4. Create follow_up_schedules table
CREATE TABLE public.follow_up_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  agent_id UUID NOT NULL,
  scheduled_date DATE NOT NULL,
  scheduled_time TIME NOT NULL,
  status public.follow_up_status NOT NULL DEFAULT 'pending',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Create tickets table
CREATE TABLE public.tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID REFERENCES public.customers(id) ON DELETE SET NULL,
  call_id UUID REFERENCES public.calls(id) ON DELETE SET NULL,
  submitted_by UUID NOT NULL,
  ticket_type TEXT NOT NULL,
  priority public.ticket_priority NOT NULL DEFAULT 'medium',
  subject TEXT NOT NULL,
  description TEXT,
  status public.ticket_status NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX idx_customers_student_id ON public.customers(student_id);
CREATE INDEX idx_customers_created_by ON public.customers(created_by);
CREATE INDEX idx_customer_remarks_customer_id ON public.customer_remarks(customer_id);
CREATE INDEX idx_calls_customer_id ON public.calls(customer_id);
CREATE INDEX idx_calls_agent_id ON public.calls(agent_id);
CREATE INDEX idx_follow_up_schedules_customer_id ON public.follow_up_schedules(customer_id);
CREATE INDEX idx_follow_up_schedules_agent_id ON public.follow_up_schedules(agent_id);
CREATE INDEX idx_follow_up_schedules_date ON public.follow_up_schedules(scheduled_date);
CREATE INDEX idx_tickets_customer_id ON public.tickets(customer_id);
CREATE INDEX idx_tickets_submitted_by ON public.tickets(submitted_by);

-- Add triggers for updated_at
CREATE TRIGGER update_customers_updated_at
  BEFORE UPDATE ON public.customers
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_tickets_updated_at
  BEFORE UPDATE ON public.tickets
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Enable RLS on all tables
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_remarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follow_up_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tickets ENABLE ROW LEVEL SECURITY;

-- RLS Policies for customers
CREATE POLICY "Agents can view customers they created"
  ON public.customers FOR SELECT
  USING (created_by = auth.uid());

CREATE POLICY "Team leaders can view team customers"
  ON public.customers FOR SELECT
  USING (
    public.has_role(auth.uid(), 'team_leader') AND
    created_by IN (
      SELECT p.user_id FROM public.profiles p
      WHERE p.team_id = (SELECT team_id FROM public.profiles WHERE user_id = auth.uid())
    )
  );

CREATE POLICY "Management can view all customers"
  ON public.customers FOR SELECT
  USING (public.has_role_or_higher(auth.uid(), 2));

CREATE POLICY "Authenticated users can create customers"
  ON public.customers FOR INSERT
  WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Agents can update their own customers"
  ON public.customers FOR UPDATE
  USING (created_by = auth.uid());

CREATE POLICY "Management can update any customer"
  ON public.customers FOR UPDATE
  USING (public.has_role_or_higher(auth.uid(), 2));

-- RLS Policies for customer_remarks
CREATE POLICY "Agents can view remarks for their customers"
  ON public.customer_remarks FOR SELECT
  USING (
    customer_id IN (SELECT id FROM public.customers WHERE created_by = auth.uid())
    OR agent_id = auth.uid()
  );

CREATE POLICY "Team leaders can view team remarks"
  ON public.customer_remarks FOR SELECT
  USING (
    public.has_role(auth.uid(), 'team_leader') AND
    agent_id IN (
      SELECT p.user_id FROM public.profiles p
      WHERE p.team_id = (SELECT team_id FROM public.profiles WHERE user_id = auth.uid())
    )
  );

CREATE POLICY "Management can view all remarks"
  ON public.customer_remarks FOR SELECT
  USING (public.has_role_or_higher(auth.uid(), 2));

CREATE POLICY "Authenticated users can create remarks"
  ON public.customer_remarks FOR INSERT
  WITH CHECK (auth.uid() = agent_id);

-- RLS Policies for calls
CREATE POLICY "Agents can view their own calls"
  ON public.calls FOR SELECT
  USING (agent_id = auth.uid());

CREATE POLICY "Team leaders can view team calls"
  ON public.calls FOR SELECT
  USING (
    public.has_role(auth.uid(), 'team_leader') AND
    agent_id IN (
      SELECT p.user_id FROM public.profiles p
      WHERE p.team_id = (SELECT team_id FROM public.profiles WHERE user_id = auth.uid())
    )
  );

CREATE POLICY "Management can view all calls"
  ON public.calls FOR SELECT
  USING (public.has_role_or_higher(auth.uid(), 2));

CREATE POLICY "Authenticated users can create calls"
  ON public.calls FOR INSERT
  WITH CHECK (auth.uid() = agent_id);

CREATE POLICY "Agents can update their own calls"
  ON public.calls FOR UPDATE
  USING (agent_id = auth.uid());

-- RLS Policies for follow_up_schedules
CREATE POLICY "Agents can view their own schedules"
  ON public.follow_up_schedules FOR SELECT
  USING (agent_id = auth.uid());

CREATE POLICY "Team leaders can view team schedules"
  ON public.follow_up_schedules FOR SELECT
  USING (
    public.has_role(auth.uid(), 'team_leader') AND
    agent_id IN (
      SELECT p.user_id FROM public.profiles p
      WHERE p.team_id = (SELECT team_id FROM public.profiles WHERE user_id = auth.uid())
    )
  );

CREATE POLICY "Management can view all schedules"
  ON public.follow_up_schedules FOR SELECT
  USING (public.has_role_or_higher(auth.uid(), 2));

CREATE POLICY "Authenticated users can create schedules"
  ON public.follow_up_schedules FOR INSERT
  WITH CHECK (auth.uid() = agent_id);

CREATE POLICY "Agents can update their own schedules"
  ON public.follow_up_schedules FOR UPDATE
  USING (agent_id = auth.uid());

-- RLS Policies for tickets
CREATE POLICY "Agents can view their own tickets"
  ON public.tickets FOR SELECT
  USING (submitted_by = auth.uid());

CREATE POLICY "Team leaders can view team tickets"
  ON public.tickets FOR SELECT
  USING (
    public.has_role(auth.uid(), 'team_leader') AND
    submitted_by IN (
      SELECT p.user_id FROM public.profiles p
      WHERE p.team_id = (SELECT team_id FROM public.profiles WHERE user_id = auth.uid())
    )
  );

CREATE POLICY "Management can view all tickets"
  ON public.tickets FOR SELECT
  USING (public.has_role_or_higher(auth.uid(), 2));

CREATE POLICY "Authenticated users can create tickets"
  ON public.tickets FOR INSERT
  WITH CHECK (auth.uid() = submitted_by);

CREATE POLICY "Agents can update their own tickets"
  ON public.tickets FOR UPDATE
  USING (submitted_by = auth.uid());

CREATE POLICY "Management can update any ticket"
  ON public.tickets FOR UPDATE
  USING (public.has_role_or_higher(auth.uid(), 2));

-- Create storage bucket for call recordings
INSERT INTO storage.buckets (id, name, public) VALUES ('call-recordings', 'call-recordings', false);

-- Storage policies for call recordings
CREATE POLICY "Authenticated users can upload recordings"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'call-recordings' AND auth.role() = 'authenticated');

CREATE POLICY "Users can view their own recordings"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'call-recordings' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Management can view all recordings"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'call-recordings' AND public.has_role_or_higher(auth.uid(), 2));