-- Create announcements table for news/updates
CREATE TABLE public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  category text DEFAULT 'info',
  created_by uuid NOT NULL,
  created_at timestamptz DEFAULT now(),
  is_active boolean DEFAULT true
);

-- Create agent_tasks table for task management
CREATE TABLE public.agent_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid NOT NULL,
  assigned_by uuid NOT NULL,
  title text NOT NULL,
  description text,
  due_at timestamptz,
  status text DEFAULT 'pending',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create customer_feedback table for CSAT/NPS tracking
CREATE TABLE public.customer_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid REFERENCES customers(id),
  call_id uuid REFERENCES calls(id),
  agent_id uuid NOT NULL,
  rating integer,
  nps_score integer,
  feedback_text text,
  created_at timestamptz DEFAULT now()
);

-- Create knowledge_articles table for knowledge base
CREATE TABLE public.knowledge_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  category text NOT NULL,
  tags jsonb DEFAULT '[]',
  created_by uuid NOT NULL,
  updated_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  is_published boolean DEFAULT false
);

-- Enable RLS on all new tables
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.knowledge_articles ENABLE ROW LEVEL SECURITY;

-- Announcements policies: Trainers/Admins can create, everyone can read
CREATE POLICY "Authenticated users can view active announcements"
ON public.announcements FOR SELECT
USING (is_active = true);

CREATE POLICY "Trainers and Admins can manage announcements"
ON public.announcements FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'trainer'));

-- Agent tasks policies
CREATE POLICY "Agents can view their own tasks"
ON public.agent_tasks FOR SELECT
USING (agent_id = auth.uid());

CREATE POLICY "Managers can view all tasks"
ON public.agent_tasks FOR SELECT
USING (has_role_or_higher(auth.uid(), 2));

CREATE POLICY "Team leaders can manage tasks"
ON public.agent_tasks FOR ALL
USING (has_role_or_higher(auth.uid(), 3));

CREATE POLICY "Agents can update their own task status"
ON public.agent_tasks FOR UPDATE
USING (agent_id = auth.uid());

-- Customer feedback policies
CREATE POLICY "Management can view all feedback"
ON public.customer_feedback FOR SELECT
USING (has_role_or_higher(auth.uid(), 2));

CREATE POLICY "Authenticated users can create feedback"
ON public.customer_feedback FOR INSERT
WITH CHECK (auth.uid() = agent_id);

-- Knowledge articles policies
CREATE POLICY "Authenticated users can view published articles"
ON public.knowledge_articles FOR SELECT
USING (is_published = true);

CREATE POLICY "Trainers and Admins can manage articles"
ON public.knowledge_articles FOR ALL
USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'trainer'));

-- Add trigger for updated_at on agent_tasks
CREATE TRIGGER update_agent_tasks_updated_at
BEFORE UPDATE ON public.agent_tasks
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add trigger for updated_at on knowledge_articles
CREATE TRIGGER update_knowledge_articles_updated_at
BEFORE UPDATE ON public.knowledge_articles
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();