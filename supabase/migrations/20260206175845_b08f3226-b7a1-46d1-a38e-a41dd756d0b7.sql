
-- ============================================================
-- Phase 1: Knowledge Base OS + Updated QA Scorecard Schema
-- ============================================================

-- 1A. Enable pgvector extension
CREATE EXTENSION IF NOT EXISTS vector;

-- ============================================================
-- 1B. KB Categories & Topics
-- ============================================================

CREATE TABLE public.kb_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  slug text NOT NULL UNIQUE,
  icon text DEFAULT '📁',
  description text,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.kb_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id uuid NOT NULL REFERENCES public.kb_categories(id) ON DELETE CASCADE,
  name text NOT NULL,
  slug text NOT NULL,
  description text,
  display_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(category_id, slug)
);

-- ============================================================
-- 1C. Expand knowledge_articles
-- ============================================================

ALTER TABLE public.knowledge_articles
  ADD COLUMN IF NOT EXISTS topic_id uuid REFERENCES public.kb_topics(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS summary text,
  ADD COLUMN IF NOT EXISTS difficulty_level text DEFAULT 'beginner',
  ADD COLUMN IF NOT EXISTS visibility text DEFAULT 'all',
  ADD COLUMN IF NOT EXISTS view_count integer DEFAULT 0,
  ADD COLUMN IF NOT EXISTS embedding vector(768);

CREATE INDEX IF NOT EXISTS idx_knowledge_articles_topic ON public.knowledge_articles(topic_id);
CREATE INDEX IF NOT EXISTS idx_knowledge_articles_visibility ON public.knowledge_articles(visibility);
CREATE INDEX IF NOT EXISTS idx_knowledge_articles_embedding ON public.knowledge_articles USING ivfflat (embedding vector_cosine_ops) WITH (lists = 50);

-- ============================================================
-- 1D. KB Supporting Tables
-- ============================================================

-- Scripts per article per channel
CREATE TABLE public.kb_article_scripts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES public.knowledge_articles(id) ON DELETE CASCADE,
  channel text NOT NULL DEFAULT 'call',
  script_text text NOT NULL,
  language text NOT NULL DEFAULT 'en',
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- SOP workflow steps per article
CREATE TABLE public.kb_article_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES public.knowledge_articles(id) ON DELETE CASCADE,
  step_number integer NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  sla_minutes integer,
  escalation_rule text,
  required_fields jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Linked assets (Miro, Figma, PDF, etc.)
CREATE TABLE public.kb_article_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES public.knowledge_articles(id) ON DELETE CASCADE,
  asset_type text NOT NULL DEFAULT 'link',
  title text NOT NULL,
  url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- KPIs per article
CREATE TABLE public.kb_article_kpis (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  article_id uuid NOT NULL REFERENCES public.knowledge_articles(id) ON DELETE CASCADE,
  kpi_name text NOT NULL,
  target_value text NOT NULL,
  measurement_method text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Intent taxonomy
CREATE TABLE public.kb_intents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intent_name text NOT NULL UNIQUE,
  description text,
  parent_intent_id uuid REFERENCES public.kb_intents(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Intent-to-article mapping
CREATE TABLE public.kb_intent_article_map (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  intent_id uuid NOT NULL REFERENCES public.kb_intents(id) ON DELETE CASCADE,
  article_id uuid NOT NULL REFERENCES public.knowledge_articles(id) ON DELETE CASCADE,
  relevance_score numeric NOT NULL DEFAULT 1.0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(intent_id, article_id)
);

-- Article graph for copilot training
CREATE TABLE public.kb_article_graph (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_article_id uuid NOT NULL REFERENCES public.knowledge_articles(id) ON DELETE CASCADE,
  target_article_id uuid NOT NULL REFERENCES public.knowledge_articles(id) ON DELETE CASCADE,
  edge_type text NOT NULL DEFAULT 'related',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(source_article_id, target_article_id, edge_type)
);

-- Usage events for analytics
CREATE TABLE public.kb_usage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  event_type text NOT NULL,
  article_id uuid REFERENCES public.knowledge_articles(id) ON DELETE SET NULL,
  query_text text,
  results_count integer,
  had_results boolean,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_kb_usage_events_user ON public.kb_usage_events(user_id);
CREATE INDEX idx_kb_usage_events_type ON public.kb_usage_events(event_type);
CREATE INDEX idx_kb_usage_events_created ON public.kb_usage_events(created_at DESC);

-- Search queries tracking (for gap analysis)
CREATE TABLE public.kb_search_queries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  query_text text NOT NULL,
  intent_detected text,
  results_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_kb_search_queries_created ON public.kb_search_queries(created_at DESC);

-- ============================================================
-- 1E. Update quality_attributes: link to KB articles
-- ============================================================

ALTER TABLE public.quality_attributes
  ADD COLUMN IF NOT EXISTS kb_article_id uuid REFERENCES public.knowledge_articles(id) ON DELETE SET NULL;

-- ============================================================
-- 1F. Seed quality_attributes with new 40/30/20/10 weights
-- ============================================================

-- Clear any existing (table is empty, but for safety)
DELETE FROM public.quality_attributes;

-- Soft Skills (40% pillar weight) - sub-attribute weights sum to 40
INSERT INTO public.quality_attributes (category, attribute_name, description, weight, display_order) VALUES
  ('soft_skills', 'Empathy and Emotional Validation', 'Demonstrates genuine understanding of customer emotions; uses empathetic language and validates their feelings before proceeding.', 10, 1),
  ('soft_skills', 'Communication Clarity and Structure', 'Delivers clear, organized responses; avoids jargon; uses logical flow in explanations.', 8, 2),
  ('soft_skills', 'Active Listening and Personalization', 'Reflects understanding of customer-specific context; refers to prior statements; personalizes advice.', 8, 3),
  ('soft_skills', 'Confidence and Professional Tone', 'Maintains calm, assured, and professional tone throughout the interaction.', 6, 4),
  ('soft_skills', 'Solution Framing and Ownership Language', 'Uses ownership phrases ("I will…") over passive language; frames solutions positively.', 8, 5);

-- Process Compliance (30% pillar weight) - sub-attribute weights sum to 30
INSERT INTO public.quality_attributes (category, attribute_name, description, weight, display_order) VALUES
  ('process_compliance', 'Process Flow Adherence', 'Follows the correct SOP sequence for the concern type; does not skip mandatory steps.', 8, 1),
  ('process_compliance', 'Product Knowledge Accuracy', 'Provides accurate information about products, services, and policies.', 8, 2),
  ('process_compliance', 'Ownership and Next Step Control', 'Clearly states who will do what and by when; does not leave resolution ambiguous.', 6, 3),
  ('process_compliance', 'SLA / Service Level Execution', 'Meets or commits to SLA timelines; communicates expected resolution timeframes.', 4, 4),
  ('process_compliance', 'In-Interaction Documentation Behavior', 'Accurately documents relevant details during or immediately after the interaction.', 4, 5);

-- Customer Engagement Growth (20% pillar weight) - sub-attribute weights sum to 20
INSERT INTO public.quality_attributes (category, attribute_name, description, weight, display_order) VALUES
  ('customer_engagement', 'Referral Process Execution', 'Follows referral process correctly; mentions referral program when appropriate.', 6, 1),
  ('customer_engagement', 'App Guidance and Feature Education', 'Proactively guides customers on app features and self-service options.', 6, 2),
  ('customer_engagement', 'Technical Troubleshooting Confidence', 'Handles technical issues with confidence; follows proper troubleshooting steps.', 4, 3),
  ('customer_engagement', 'Proactive Value Delivery', 'Goes beyond the immediate concern to add value; offers tips, reminders, or relevant info.', 4, 4);

-- Forms Audit (10% pillar weight) - sub-attribute weights sum to 10
INSERT INTO public.quality_attributes (category, attribute_name, description, weight, display_order) VALUES
  ('forms_audit', 'Remark Quality and Completeness', 'Remark captures all critical information: concern, actions taken, resolution, next steps.', 5, 1),
  ('forms_audit', 'System Documentation Accuracy', 'CRM/system entries are accurate, properly categorized, and complete.', 5, 2);

-- ============================================================
-- 1G. Semantic Search Function
-- ============================================================

CREATE OR REPLACE FUNCTION public.kb_semantic_search(
  query_embedding vector(768),
  match_threshold float DEFAULT 0.7,
  match_count int DEFAULT 10,
  filter_category_slug text DEFAULT NULL,
  filter_visibility text DEFAULT 'all'
)
RETURNS TABLE (
  id uuid,
  title text,
  summary text,
  content text,
  article_number text,
  category text,
  similarity float
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public'
AS $$
  SELECT
    ka.id,
    ka.title,
    ka.summary,
    ka.content,
    ka.article_number,
    ka.category,
    1 - (ka.embedding <=> query_embedding) AS similarity
  FROM public.knowledge_articles ka
  LEFT JOIN public.kb_topics kt ON ka.topic_id = kt.id
  LEFT JOIN public.kb_categories kc ON kt.category_id = kc.id
  WHERE ka.is_published = true
    AND ka.embedding IS NOT NULL
    AND 1 - (ka.embedding <=> query_embedding) > match_threshold
    AND (filter_category_slug IS NULL OR kc.slug = filter_category_slug)
    AND (
      filter_visibility = 'all'
      OR ka.visibility = 'all'
      OR ka.visibility = filter_visibility
    )
  ORDER BY ka.embedding <=> query_embedding
  LIMIT match_count;
$$;

-- ============================================================
-- 1H. RLS Policies
-- ============================================================

-- kb_categories
ALTER TABLE public.kb_categories ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view active categories"
  ON public.kb_categories FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Admin and Trainer can manage categories"
  ON public.kb_categories FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'trainer'));

-- kb_topics
ALTER TABLE public.kb_topics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view active topics"
  ON public.kb_topics FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Admin and Trainer can manage topics"
  ON public.kb_topics FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'trainer'));

-- kb_article_scripts
ALTER TABLE public.kb_article_scripts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view scripts"
  ON public.kb_article_scripts FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin and Trainer can manage scripts"
  ON public.kb_article_scripts FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'trainer'));

-- kb_article_workflows
ALTER TABLE public.kb_article_workflows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view workflows"
  ON public.kb_article_workflows FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin and Trainer can manage workflows"
  ON public.kb_article_workflows FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'trainer'));

-- kb_article_assets
ALTER TABLE public.kb_article_assets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view assets"
  ON public.kb_article_assets FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin and Trainer can manage assets"
  ON public.kb_article_assets FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'trainer'));

-- kb_article_kpis
ALTER TABLE public.kb_article_kpis ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view kpis"
  ON public.kb_article_kpis FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin and Trainer can manage kpis"
  ON public.kb_article_kpis FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'trainer'));

-- kb_intents
ALTER TABLE public.kb_intents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view intents"
  ON public.kb_intents FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Admin and Trainer can manage intents"
  ON public.kb_intents FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'trainer'));

-- kb_intent_article_map
ALTER TABLE public.kb_intent_article_map ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view intent mappings"
  ON public.kb_intent_article_map FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin and Trainer can manage intent mappings"
  ON public.kb_intent_article_map FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'trainer'));

-- kb_article_graph
ALTER TABLE public.kb_article_graph ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view article graph"
  ON public.kb_article_graph FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin and Trainer can manage article graph"
  ON public.kb_article_graph FOR ALL
  TO authenticated
  USING (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'trainer'));

-- kb_usage_events
ALTER TABLE public.kb_usage_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert their own usage events"
  ON public.kb_usage_events FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own usage events"
  ON public.kb_usage_events FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Management can view all usage events"
  ON public.kb_usage_events FOR SELECT
  TO authenticated
  USING (has_role_or_higher(auth.uid(), 3));

-- kb_search_queries
ALTER TABLE public.kb_search_queries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can insert their own search queries"
  ON public.kb_search_queries FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own search queries"
  ON public.kb_search_queries FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Management can view all search queries"
  ON public.kb_search_queries FOR SELECT
  TO authenticated
  USING (has_role_or_higher(auth.uid(), 3));

-- Timestamp triggers for new tables
CREATE TRIGGER update_kb_categories_updated_at
  BEFORE UPDATE ON public.kb_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_kb_topics_updated_at
  BEFORE UPDATE ON public.kb_topics
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();
