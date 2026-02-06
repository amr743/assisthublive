import { useState, useEffect } from 'react';
import { Loader2, GraduationCap, BookOpen, Star } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';

interface LearningModuleViewProps {
  selectedCategoryId: string | null;
  selectedTopicId: string | null;
  onViewArticle: (articleId: string) => void;
  topics: { id: string; category_id: string }[];
}

const DIFFICULTY_CONFIG = {
  beginner: { label: 'Beginner', color: 'bg-success/10 text-success border-success/20', icon: '🌱' },
  intermediate: { label: 'Intermediate', color: 'bg-warning/10 text-warning border-warning/20', icon: '📚' },
  advanced: { label: 'Advanced', color: 'bg-destructive/10 text-destructive border-destructive/20', icon: '🎓' },
};

export function LearningModuleView({ selectedCategoryId, selectedTopicId, onViewArticle, topics }: LearningModuleViewProps) {
  const [articles, setArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchArticles();
  }, [selectedCategoryId, selectedTopicId]);

  const fetchArticles = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('knowledge_articles')
        .select('id, title, summary, content, article_number, category, difficulty_level, view_count, topic_id')
        .eq('is_published', true)
        .order('difficulty_level', { ascending: true })
        .order('article_number', { ascending: true });

      if (selectedTopicId) {
        query = query.eq('topic_id', selectedTopicId);
      } else if (selectedCategoryId) {
        const topicIds = topics.filter(t => t.category_id === selectedCategoryId).map(t => t.id);
        if (topicIds.length > 0) {
          query = query.in('topic_id', topicIds);
        }
      }

      const { data } = await query;
      setArticles(data || []);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  // Group by difficulty
  const grouped: Record<string, any[]> = { beginner: [], intermediate: [], advanced: [], uncategorized: [] };
  articles.forEach(a => {
    const level = a.difficulty_level || 'uncategorized';
    if (!grouped[level]) grouped[level] = [];
    grouped[level].push(a);
  });

  const levels = ['beginner', 'intermediate', 'advanced', 'uncategorized'].filter(l => grouped[l]?.length > 0);

  if (levels.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <GraduationCap className="h-10 w-10 mb-3 opacity-40" />
        <p className="font-medium">No learning content available</p>
        <p className="text-sm mt-1">Articles with difficulty levels will appear here</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-[calc(100vh-18rem)]">
      <div className="space-y-6 pr-4">
        {levels.map(level => {
          const config = DIFFICULTY_CONFIG[level as keyof typeof DIFFICULTY_CONFIG] || {
            label: 'General',
            color: 'bg-muted text-muted-foreground',
            icon: '📄',
          };

          return (
            <div key={level}>
              <div className="flex items-center gap-2 mb-3">
                <span className="text-lg">{config.icon}</span>
                <h3 className="font-semibold text-foreground">{config.label}</h3>
                <Badge variant="secondary" className="text-xs font-mono">{grouped[level].length}</Badge>
              </div>
              <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                {grouped[level].map(article => (
                  <Card
                    key={article.id}
                    className="cursor-pointer hover:border-primary/50 transition-all shadow-sm hover:shadow-md"
                    onClick={() => onViewArticle(article.id)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start gap-2 mb-2">
                        <BookOpen className="h-4 w-4 text-primary flex-shrink-0 mt-0.5" />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1 mb-1">
                            {article.article_number && (
                              <Badge variant="outline" className="font-mono text-[10px] px-1 py-0">
                                {article.article_number}
                              </Badge>
                            )}
                          </div>
                          <h4 className="text-sm font-medium truncate">{article.title}</h4>
                          <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                            {article.summary || article.content?.substring(0, 100)}
                          </p>
                        </div>
                      </div>
                      {article.view_count > 0 && (
                        <div className="flex items-center gap-1 text-[10px] text-muted-foreground mt-2">
                          <Star className="h-2.5 w-2.5" />
                          {article.view_count} views
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
}
