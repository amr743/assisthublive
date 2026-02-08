
-- Move pgvector from public to extensions schema
-- Resolves: Supabase linter warning "Extension in Public" (0014_extension_in_public)
-- No embedding data exists (0/65 articles), safe to drop and rebuild

-- Step 1: Drop dependent function
DROP FUNCTION IF EXISTS public.kb_semantic_search(vector, double precision, integer, text, text);

-- Step 2: Drop the index
DROP INDEX IF EXISTS idx_knowledge_articles_embedding;

-- Step 3: Drop the embedding column
ALTER TABLE public.knowledge_articles DROP COLUMN IF EXISTS embedding;

-- Step 4: Drop the extension from public (CASCADE to remove remaining type references)
DROP EXTENSION IF EXISTS vector CASCADE;

-- Step 5: Create extension in the extensions schema
CREATE EXTENSION IF NOT EXISTS vector SCHEMA extensions;

-- Step 6: Re-add embedding column with explicit 768 dimensions
ALTER TABLE public.knowledge_articles 
  ADD COLUMN embedding extensions.vector(768);

-- Step 7: Re-create the IVFFlat index (now with dimensioned column)
CREATE INDEX idx_knowledge_articles_embedding 
  ON public.knowledge_articles 
  USING ivfflat (embedding extensions.vector_cosine_ops)
  WITH (lists = 100);

-- Step 8: Re-create the semantic search function
CREATE OR REPLACE FUNCTION public.kb_semantic_search(
  query_embedding extensions.vector, 
  match_threshold double precision DEFAULT 0.7, 
  match_count integer DEFAULT 10, 
  filter_category_slug text DEFAULT NULL::text, 
  filter_visibility text DEFAULT 'all'::text
)
RETURNS TABLE(
  id uuid, 
  title text, 
  summary text, 
  content text, 
  article_number text, 
  category text, 
  similarity double precision
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public', 'extensions'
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
