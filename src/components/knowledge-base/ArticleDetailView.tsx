import { useState, useEffect } from 'react';
import { ArrowLeft, Hash, Tag, Clock, FileText, ScrollText, GitBranch, Link2, Target, Loader2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { format } from 'date-fns';
import { TextToSpeechButton } from '@/components/shared/TextToSpeechButton';
import { WorkflowStepCard } from './WorkflowStepCard';

interface ArticleDetailViewProps {
  articleId: string;
  onBack: () => void;
}

export function ArticleDetailView({ articleId, onBack }: ArticleDetailViewProps) {
  const [article, setArticle] = useState<any>(null);
  const [scripts, setScripts] = useState<any[]>([]);
  const [workflows, setWorkflows] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [kpis, setKpis] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchArticleDetails();
    incrementViewCount();
  }, [articleId]);

  const fetchArticleDetails = async () => {
    setLoading(true);
    try {
      const [articleRes, scriptsRes, workflowsRes, assetsRes, kpisRes] = await Promise.all([
        supabase.from('knowledge_articles').select('*').eq('id', articleId).single(),
        supabase.from('kb_article_scripts').select('*').eq('article_id', articleId).order('display_order'),
        supabase.from('kb_article_workflows').select('*').eq('article_id', articleId).order('step_number'),
        supabase.from('kb_article_assets').select('*').eq('article_id', articleId).order('created_at'),
        supabase.from('kb_article_kpis').select('*').eq('article_id', articleId).order('created_at'),
      ]);

      setArticle(articleRes.data);
      setScripts(scriptsRes.data || []);
      setWorkflows(workflowsRes.data || []);
      setAssets(assetsRes.data || []);
      setKpis(kpisRes.data || []);
    } catch (err) {
      console.error('Error fetching article:', err);
    } finally {
      setLoading(false);
    }
  };

  const incrementViewCount = async () => {
    try {
      const { data } = await supabase
        .from('knowledge_articles')
        .select('view_count')
        .eq('id', articleId)
        .single();
      if (data) {
        await supabase
          .from('knowledge_articles')
          .update({ view_count: ((data as any).view_count || 0) + 1 })
          .eq('id', articleId);
      }
    } catch {}
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!article) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Article not found</p>
        <Button variant="outline" onClick={onBack} className="mt-4">Back</Button>
      </div>
    );
  }

  const hasTabs = scripts.length > 0 || workflows.length > 0 || assets.length > 0 || kpis.length > 0;

  return (
    <ScrollArea className="h-[calc(100vh-14rem)]">
      <div className="space-y-4 pr-4">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <Button variant="ghost" size="sm" onClick={onBack} className="h-7 px-2 -ml-2">
                <ArrowLeft className="h-3.5 w-3.5 mr-1" />
                Back
              </Button>
              {article.article_number && (
                <Badge variant="outline" className="font-mono text-primary">
                  <Hash className="h-3 w-3 mr-1" />
                  {article.article_number}
                </Badge>
              )}
              <Badge variant="secondary" className="capitalize text-xs">
                {article.category?.replace(/-/g, ' ')}
              </Badge>
              {article.visibility !== 'all' && (
                <Badge variant="destructive" className="text-xs capitalize">
                  {article.visibility}
                </Badge>
              )}
              {!article.is_published && (
                <Badge variant="outline" className="text-xs bg-warning/10 text-warning">Draft</Badge>
              )}
            </div>
            <h2 className="text-xl font-bold text-foreground">{article.title}</h2>
            {article.summary && (
              <p className="text-sm text-muted-foreground">{article.summary}</p>
            )}
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                Updated {format(new Date(article.updated_at), 'MMM d, yyyy')}
              </span>
              {article.difficulty_level && (
                <Badge variant="outline" className="text-[10px] capitalize">
                  {article.difficulty_level}
                </Badge>
              )}
            </div>
          </div>
          <TextToSpeechButton text={article.content} size="md" />
        </div>

        {/* Content + Tabs */}
        {hasTabs ? (
          <Tabs defaultValue="content" className="w-full">
            <TabsList>
              <TabsTrigger value="content" className="gap-1">
                <FileText className="h-3 w-3" />
                Content
              </TabsTrigger>
              {scripts.length > 0 && (
                <TabsTrigger value="scripts" className="gap-1">
                  <ScrollText className="h-3 w-3" />
                  Scripts ({scripts.length})
                </TabsTrigger>
              )}
              {workflows.length > 0 && (
                <TabsTrigger value="workflow" className="gap-1">
                  <GitBranch className="h-3 w-3" />
                  Workflow ({workflows.length})
                </TabsTrigger>
              )}
              {assets.length > 0 && (
                <TabsTrigger value="assets" className="gap-1">
                  <Link2 className="h-3 w-3" />
                  Assets ({assets.length})
                </TabsTrigger>
              )}
              {kpis.length > 0 && (
                <TabsTrigger value="kpis" className="gap-1">
                  <Target className="h-3 w-3" />
                  KPIs ({kpis.length})
                </TabsTrigger>
              )}
            </TabsList>

            <TabsContent value="content" className="mt-4">
              <Card className="shadow-sm">
                <CardContent className="p-6">
                  <div className="prose prose-sm dark:prose-invert max-w-none">
                    {article.content.split('\n').map((paragraph: string, idx: number) => (
                      <p key={idx}>{paragraph}</p>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {scripts.length > 0 && (
              <TabsContent value="scripts" className="mt-4 space-y-3">
                {scripts.map(script => (
                  <Card key={script.id} className="shadow-sm">
                    <CardHeader className="pb-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="capitalize text-xs">{script.channel}</Badge>
                        <Badge variant="outline" className="text-xs">{script.language}</Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="bg-muted/50 rounded-lg p-4 text-sm whitespace-pre-wrap font-mono">
                        {script.script_text}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </TabsContent>
            )}

            {workflows.length > 0 && (
              <TabsContent value="workflow" className="mt-4">
                <div className="pt-2">
                  {workflows.map((step, i) => (
                    <WorkflowStepCard
                      key={step.id}
                      step={step}
                      isLast={i === workflows.length - 1}
                    />
                  ))}
                </div>
              </TabsContent>
            )}

            {assets.length > 0 && (
              <TabsContent value="assets" className="mt-4 space-y-2">
                {assets.map(asset => (
                  <Card key={asset.id} className="shadow-sm">
                    <CardContent className="p-3 flex items-center gap-3">
                      <Link2 className="h-4 w-4 text-primary flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{asset.title}</p>
                        <Badge variant="outline" className="text-[10px] capitalize">{asset.asset_type}</Badge>
                      </div>
                      <Button variant="outline" size="sm" asChild>
                        <a href={asset.url} target="_blank" rel="noopener noreferrer">Open</a>
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </TabsContent>
            )}

            {kpis.length > 0 && (
              <TabsContent value="kpis" className="mt-4 space-y-2">
                {kpis.map(kpi => (
                  <Card key={kpi.id} className="shadow-sm">
                    <CardContent className="p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium">{kpi.kpi_name}</p>
                          {kpi.measurement_method && (
                            <p className="text-xs text-muted-foreground">{kpi.measurement_method}</p>
                          )}
                        </div>
                        <Badge variant="secondary" className="font-mono">{kpi.target_value}</Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </TabsContent>
            )}
          </Tabs>
        ) : (
          <Card className="shadow-sm">
            <CardContent className="p-6">
              <div className="prose prose-sm dark:prose-invert max-w-none">
                {article.content.split('\n').map((paragraph: string, idx: number) => (
                  <p key={idx}>{paragraph}</p>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tags */}
        {article.tags && Array.isArray(article.tags) && article.tags.length > 0 && (
          <div className="flex items-center gap-2 pt-2">
            <Tag className="h-4 w-4 text-muted-foreground" />
            {article.tags.map((tag: string, idx: number) => (
              <Badge key={idx} variant="secondary" className="text-xs">{tag}</Badge>
            ))}
          </div>
        )}
      </div>
    </ScrollArea>
  );
}
