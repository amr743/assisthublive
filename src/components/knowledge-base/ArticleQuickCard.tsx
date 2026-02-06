import { Hash, FileText, ScrollText, GitBranch } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface ArticleQuickCardProps {
  article: {
    id: string;
    title: string;
    summary?: string | null;
    content: string;
    article_number: string | null;
    category: string;
    tags?: any;
    score?: number;
  };
  onView: (articleId: string) => void;
  compact?: boolean;
}

export function ArticleQuickCard({ article, onView, compact }: ArticleQuickCardProps) {
  const summary = article.summary || article.content?.substring(0, 160) + '...';

  return (
    <Card
      className="hover:border-primary/50 transition-all duration-200 cursor-pointer shadow-sm hover:shadow-md"
      onClick={() => onView(article.id)}
    >
      <CardContent className={compact ? 'p-3' : 'p-4'}>
        <div className="flex items-start gap-3">
          <FileText className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              {article.article_number && (
                <Badge variant="outline" className="font-mono text-xs px-1.5 py-0">
                  <Hash className="h-2.5 w-2.5 mr-0.5" />
                  {article.article_number}
                </Badge>
              )}
              <h4 className="font-medium text-sm truncate">{article.title}</h4>
            </div>
            <p className="text-xs text-muted-foreground line-clamp-2">{summary}</p>
            {!compact && (
              <div className="flex items-center gap-2 pt-1">
                <Badge variant="secondary" className="text-[10px] capitalize">
                  {article.category?.replace(/-/g, ' ')}
                </Badge>
                {article.score !== undefined && article.score > 0 && (
                  <span className="text-[10px] text-muted-foreground font-mono">
                    {Math.round(article.score * 100)}% match
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1 flex-shrink-0">
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-2 text-xs"
              onClick={(e) => { e.stopPropagation(); onView(article.id); }}
            >
              <ScrollText className="h-3 w-3 mr-1" />
              View
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
