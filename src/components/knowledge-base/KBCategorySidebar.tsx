import { useState, useEffect } from 'react';
import { ChevronRight, Phone, DollarSign, Wrench, Users, ClipboardList, FolderOpen } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { supabase } from '@/integrations/supabase/client';
import { cn } from '@/lib/utils';

const ICON_MAP: Record<string, React.ElementType> = {
  Phone, DollarSign, Wrench, Users, ClipboardList,
};

interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  description: string | null;
  display_order: number;
}

interface Topic {
  id: string;
  category_id: string;
  name: string;
  slug: string;
  description: string | null;
  display_order: number;
}

interface KBCategorySidebarProps {
  selectedCategoryId: string | null;
  selectedTopicId: string | null;
  onSelectCategory: (id: string | null) => void;
  onSelectTopic: (topicId: string | null, categoryId: string | null) => void;
  categories: Category[];
  topics: Topic[];
  articleCounts: Record<string, number>;
}

export function KBCategorySidebar({
  selectedCategoryId,
  selectedTopicId,
  onSelectCategory,
  onSelectTopic,
  categories,
  topics,
  articleCounts,
}: KBCategorySidebarProps) {
  const [openCategories, setOpenCategories] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (selectedCategoryId) {
      setOpenCategories(prev => new Set(prev).add(selectedCategoryId));
    }
  }, [selectedCategoryId]);

  const toggleCategory = (catId: string) => {
    setOpenCategories(prev => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const getTopicsForCategory = (categoryId: string) =>
    topics.filter(t => t.category_id === categoryId).sort((a, b) => a.display_order - b.display_order);

  const getCategoryArticleCount = (categoryId: string) => {
    const catTopics = getTopicsForCategory(categoryId);
    return catTopics.reduce((sum, t) => sum + (articleCounts[t.id] || 0), 0);
  };

  return (
    <div className="w-64 border-r border-border bg-muted/30 flex-shrink-0">
      <div className="p-4 border-b border-border">
        <h3 className="font-semibold text-sm text-foreground">Categories</h3>
      </div>
      <ScrollArea className="h-[calc(100vh-16rem)]">
        <div className="p-2 space-y-1">
          {/* All Articles */}
          <button
            onClick={() => { onSelectCategory(null); onSelectTopic(null, null); }}
            className={cn(
              'w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors',
              !selectedCategoryId && !selectedTopicId
                ? 'bg-primary/10 text-primary font-medium'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <FolderOpen className="h-4 w-4 flex-shrink-0" />
            <span className="flex-1 text-left">All Articles</span>
          </button>

          {/* Category Tree */}
          {categories.map(cat => {
            const Icon = ICON_MAP[cat.icon || ''] || FolderOpen;
            const catTopics = getTopicsForCategory(cat.id);
            const isOpen = openCategories.has(cat.id);
            const isSelected = selectedCategoryId === cat.id && !selectedTopicId;
            const count = getCategoryArticleCount(cat.id);

            return (
              <Collapsible
                key={cat.id}
                open={isOpen}
                onOpenChange={() => toggleCategory(cat.id)}
              >
                <CollapsibleTrigger asChild>
                  <button
                    onClick={() => { onSelectCategory(cat.id); onSelectTopic(null, cat.id); }}
                    className={cn(
                      'w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors group',
                      isSelected
                        ? 'bg-primary/10 text-primary font-medium'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    )}
                  >
                    <ChevronRight className={cn(
                      'h-3 w-3 flex-shrink-0 transition-transform',
                      isOpen && 'rotate-90'
                    )} />
                    <Icon className="h-4 w-4 flex-shrink-0" />
                    <span className="flex-1 text-left truncate">{cat.name}</span>
                    {count > 0 && (
                      <Badge variant="secondary" className="h-5 px-1.5 text-[10px] font-mono">
                        {count}
                      </Badge>
                    )}
                  </button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="ml-5 pl-2 border-l border-border/50 space-y-0.5 mt-0.5">
                    {catTopics.map(topic => {
                      const topicCount = articleCounts[topic.id] || 0;
                      const isTopicSelected = selectedTopicId === topic.id;

                      return (
                        <button
                          key={topic.id}
                          onClick={() => { onSelectTopic(topic.id, cat.id); onSelectCategory(cat.id); }}
                          className={cn(
                            'w-full flex items-center gap-2 px-3 py-1.5 rounded-md text-xs transition-colors',
                            isTopicSelected
                              ? 'bg-primary/10 text-primary font-medium'
                              : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                          )}
                        >
                          <span className="flex-1 text-left truncate">{topic.name}</span>
                          {topicCount > 0 && (
                            <span className="text-[10px] text-muted-foreground font-mono">{topicCount}</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
