import { useState, useEffect } from 'react';
import { Loader2, FileText } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { ArticleQuickCard } from './ArticleQuickCard';
import type { SearchResult } from './KBSmartSearchBar';

interface QuickAnswerViewProps {
  searchResults: SearchResult[];
  isSearching: boolean;
  searchQuery: string;
  selectedCategoryId: string | null;
  selectedTopicId: string | null;
  onViewArticle: (articleId: string) => void;
  topics: { id: string; category_id: string }[];
}

export function QuickAnswerView({
  searchResults,
  isSearching,
  searchQuery,
  selectedCategoryId,
  selectedTopicId,
  onViewArticle,
  topics,
}: QuickAnswerViewProps) {
  const [articles, setArticles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (searchQuery.trim().length >= 2) return; // Using search results instead
    fetchArticles();
  }, [selectedCategoryId, selectedTopicId, searchQuery]);

  const fetchArticles = async () => {
    setLoading(true);
    try {
      let query = supabase
        .from('knowledge_articles')
        .select('id, title, summary, content, article_number, category, tags, is_published, topic_id')
        .eq('is_published', true)
        .order('article_number', { ascending: true })
        .limit(200);

      if (selectedTopicId) {
        query = query.eq('topic_id', selectedTopicId);
      } else if (selectedCategoryId) {
        const topicIds = topics.filter(t => t.category_id === selectedCategoryId).map(t => t.id);
        if (topicIds.length > 0) {
          query = query.in('topic_id', topicIds);
        }
      }

      const { data, error } = await query;
      if (error) throw error;
      setArticles(data || []);
    } catch (err) {
      console.error('Error fetching articles:', err);
    } finally {
      setLoading(false);
    }
  };

  // Show search results when searching
  const showSearchResults = searchQuery.trim().length >= 2;
  const displayItems = showSearchResults ? searchResults : articles;

  if (isSearching) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-primary mr-2" />
        <span className="text-muted-foreground">Searching knowledge base...</span>
      </div>
    );
  }

  if (loading && !showSearchResults) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (displayItems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <FileText className="h-10 w-10 mb-3 opacity-40" />
        <p className="font-medium">
          {showSearchResults ? 'No articles found for your search' : 'No articles in this category yet'}
        </p>
        <p className="text-sm mt-1">
          {showSearchResults ? 'Try different keywords or browse categories' : 'Create new articles to populate this section'}
        </p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-[calc(100vh-18rem)]">
      <div className="space-y-2 pr-4">
        {displayItems.map((item) => (
          <ArticleQuickCard
            key={item.id}
            article={item}
            onView={onViewArticle}
          />
        ))}
      </div>
    </ScrollArea>
  );
}
