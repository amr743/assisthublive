import { useState, useEffect } from 'react';
import { Loader2, GitBranch, ChevronRight, Hash } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { WorkflowStepCard } from './WorkflowStepCard';

interface WorkflowViewProps {
  selectedCategoryId: string | null;
  selectedTopicId: string | null;
  topics: { id: string; category_id: string }[];
}

export function WorkflowView({ selectedCategoryId, selectedTopicId, topics }: WorkflowViewProps) {
  const [articles, setArticles] = useState<any[]>([]);
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingWorkflows, setLoadingWorkflows] = useState(false);

  useEffect(() => {
    fetchArticlesWithWorkflows();
  }, [selectedCategoryId, selectedTopicId]);

  const fetchArticlesWithWorkflows = async () => {
    setLoading(true);
    try {
      // First get all articles, then filter by those that have workflows
      let query = supabase
        .from('knowledge_articles')
        .select('id, title, article_number, category, topic_id, summary')
        .eq('is_published', true)
        .order('article_number', { ascending: true });

      if (selectedTopicId) {
        query = query.eq('topic_id', selectedTopicId);
      } else if (selectedCategoryId) {
        const topicIds = topics.filter(t => t.category_id === selectedCategoryId).map(t => t.id);
        if (topicIds.length > 0) {
          query = query.in('topic_id', topicIds);
        }
      }

      const { data: articleData } = await query;
      if (!articleData || articleData.length === 0) {
        setArticles([]);
        setLoading(false);
        return;
      }

      // Check which articles have workflows
      const { data: workflowCounts } = await supabase
        .from('kb_article_workflows')
        .select('article_id')
        .in('article_id', articleData.map(a => a.id));

      const articlesWithWorkflows = new Set((workflowCounts || []).map(w => w.article_id));
      setArticles(articleData.filter(a => articlesWithWorkflows.has(a.id)));
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadWorkflows = async (articleId: string) => {
    setSelectedArticleId(articleId);
    setLoadingWorkflows(true);
    try {
      const { data } = await supabase
        .from('kb_article_workflows')
        .select('*')
        .eq('article_id', articleId)
        .order('step_number', { ascending: true });
      setWorkflows(data || []);
    } catch (err) {
      console.error('Error loading workflows:', err);
    } finally {
      setLoadingWorkflows(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (articles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <GitBranch className="h-10 w-10 mb-3 opacity-40" />
        <p className="font-medium">No workflows available</p>
        <p className="text-sm mt-1">Add workflow steps to articles to see them here</p>
      </div>
    );
  }

  return (
    <div className="flex gap-4 h-[calc(100vh-18rem)]">
      {/* Article list */}
      <ScrollArea className="w-72 flex-shrink-0">
        <div className="space-y-1 pr-2">
          {articles.map(article => (
            <button
              key={article.id}
              onClick={() => loadWorkflows(article.id)}
              className={`w-full text-left p-3 rounded-lg border transition-colors ${
                selectedArticleId === article.id
                  ? 'border-primary bg-primary/5'
                  : 'border-transparent hover:bg-muted'
              }`}
            >
              <div className="flex items-center gap-2">
                {article.article_number && (
                  <Badge variant="outline" className="font-mono text-[10px] px-1">
                    {article.article_number}
                  </Badge>
                )}
                <span className="text-sm font-medium truncate">{article.title}</span>
                <ChevronRight className="h-3 w-3 ml-auto text-muted-foreground flex-shrink-0" />
              </div>
            </button>
          ))}
        </div>
      </ScrollArea>

      {/* Workflow steps */}
      <div className="flex-1 border-l border-border pl-4">
        {!selectedArticleId ? (
          <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
            Select an article to view its workflow
          </div>
        ) : loadingWorkflows ? (
          <div className="flex items-center justify-center h-full">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        ) : workflows.length === 0 ? (
          <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
            No workflow steps defined for this article
          </div>
        ) : (
          <ScrollArea className="h-full">
            <div className="pr-4 pt-2">
              <h3 className="font-semibold text-foreground mb-4">
                {articles.find(a => a.id === selectedArticleId)?.title}
              </h3>
              {workflows.map((step, i) => (
                <WorkflowStepCard
                  key={step.id}
                  step={step}
                  isLast={i === workflows.length - 1}
                />
              ))}
            </div>
          </ScrollArea>
        )}
      </div>
    </div>
  );
}
