import { useState, useEffect } from 'react';
import { BookOpen, Search, Folder, FileText, Plus, Edit, Trash2, Tag, Hash } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { TextToSpeechButton } from '@/components/shared/TextToSpeechButton';
import { NotionSearchModal } from '@/components/knowledge-base/NotionSearchModal';
import { DataverseImportModal } from '@/components/knowledge-base/DataverseImportModal';

interface Article {
  id: string;
  title: string;
  content: string;
  category: string;
  article_number: string | null;
  tags: string[];
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

const CATEGORIES = [
  { value: 'service-calls', label: 'Service Calls', color: 'text-secondary', icon: '📞' },
  { value: 'sales', label: 'Sales & Referrals', color: 'text-success', icon: '💰' },
  { value: 'technical', label: 'Technical Support', color: 'text-warning', icon: '🔧' },
  { value: 'customer-management', label: 'Customer Management', color: 'text-primary', icon: '👤' },
  { value: 'policies', label: 'Policies & Guidelines', color: 'text-destructive', icon: '📋' },
];

export default function KnowledgeBase() {
  const { role } = useAuth();
  const [articles, setArticles] = useState<Article[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedArticle, setSelectedArticle] = useState<Article | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newArticle, setNewArticle] = useState({
    title: '',
    content: '',
    category: 'service-calls',
    is_published: false,
  });

  const canManageArticles = ['admin', 'trainer'].includes(role);

  useEffect(() => {
    fetchArticles();
  }, []);

  const fetchArticles = async () => {
    try {
      const { data, error } = await supabase
        .from('knowledge_articles')
        .select('*')
        .order('article_number', { ascending: true });

      if (error) throw error;
      setArticles(data?.map((a) => ({ ...a, tags: a.tags as string[] || [] })) || []);
    } catch (error) {
      console.error('Error fetching articles:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const generateArticleNumber = () => {
    const existingNumbers = articles
      .filter(a => a.article_number)
      .map(a => parseInt(a.article_number!.replace('KB-', '')))
      .filter(n => !isNaN(n));
    const maxNumber = existingNumbers.length > 0 ? Math.max(...existingNumbers) : 0;
    return `KB-${String(maxNumber + 1).padStart(3, '0')}`;
  };

  const handleCreateArticle = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const articleNumber = generateArticleNumber();

      const { error } = await supabase.from('knowledge_articles').insert({
        title: newArticle.title,
        content: newArticle.content,
        category: newArticle.category,
        article_number: articleNumber,
        is_published: newArticle.is_published,
        created_by: user.id,
      });

      if (error) throw error;

      toast.success(`Article ${articleNumber} created successfully`);
      setIsCreateOpen(false);
      setNewArticle({ title: '', content: '', category: 'service-calls', is_published: false });
      fetchArticles();
    } catch (error) {
      console.error('Error creating article:', error);
      toast.error('Failed to create article');
    }
  };

  const filteredArticles = articles.filter((article) => {
    const query = searchQuery.toLowerCase();
    const matchesSearch = 
      article.title.toLowerCase().includes(query) ||
      article.content.toLowerCase().includes(query) ||
      (article.article_number?.toLowerCase().includes(query)) ||
      article.tags?.some(tag => tag.toLowerCase().includes(query));
    const matchesCategory = !selectedCategory || article.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const articlesByCategory = CATEGORIES.map((cat) => ({
    ...cat,
    count: articles.filter((a) => a.category === cat.value && a.is_published).length,
  }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Knowledge Base</h1>
          <p className="text-muted-foreground">Documentation and training resources</p>
        </div>
        <div className="flex items-center gap-2">
          <NotionSearchModal />
          {canManageArticles && (
            <DataverseImportModal 
              onImportComplete={fetchArticles}
              existingArticleNumbers={articles.map(a => a.article_number).filter(Boolean) as string[]}
            />
          )}
          {canManageArticles && (
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button className="shadow-sm">
                  <Plus className="mr-2 h-4 w-4" />
                  New Article
                </Button>
              </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create New Article</DialogTitle>
                <DialogDescription>Add documentation or training content</DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label htmlFor="title">Title</Label>
                  <Input
                    id="title"
                    value={newArticle.title}
                    onChange={(e) => setNewArticle({ ...newArticle, title: e.target.value })}
                    placeholder="Article title"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="category">Category</Label>
                  <Select value={newArticle.category} onValueChange={(v) => setNewArticle({ ...newArticle, category: v })}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((cat) => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {cat.icon} {cat.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="content">Content</Label>
                  <Textarea
                    id="content"
                    value={newArticle.content}
                    onChange={(e) => setNewArticle({ ...newArticle, content: e.target.value })}
                    placeholder="Article content (supports markdown)"
                    rows={10}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={newArticle.is_published}
                      onCheckedChange={(checked) => setNewArticle({ ...newArticle, is_published: checked })}
                    />
                    <Label>Publish immediately</Label>
                  </div>
                </div>
                <Button onClick={handleCreateArticle} className="w-full" disabled={!newArticle.title || !newArticle.content}>
                  Create Article
                </Button>
              </div>
            </DialogContent>
          </Dialog>
          )}
        </div>
      </div>

      {/* Search */}
      <Card className="shadow-sm">
        <CardContent className="pt-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by article number (KB-xxx), title, or tags..."
              className="pl-10"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Categories */}
      <div className="grid gap-4 md:grid-cols-5">
        {articlesByCategory.map((cat) => (
          <Card
            key={cat.value}
            className={`cursor-pointer hover:border-primary transition-all duration-200 shadow-sm hover:shadow-md ${selectedCategory === cat.value ? 'border-primary ring-2 ring-primary/20' : ''}`}
            onClick={() => setSelectedCategory(selectedCategory === cat.value ? null : cat.value)}
          >
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <span className="text-lg">{cat.icon}</span>
                <span className={cat.color}>{cat.label}</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold">{cat.count}</p>
              <p className="text-xs text-muted-foreground">articles</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Article List or Detail View */}
      {selectedArticle ? (
        <Card className="shadow-sm">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  {selectedArticle.article_number && (
                    <Badge variant="outline" className="font-mono text-primary">
                      <Hash className="h-3 w-3 mr-1" />
                      {selectedArticle.article_number}
                    </Badge>
                  )}
                  <Badge variant="outline">
                    {CATEGORIES.find((c) => c.value === selectedArticle.category)?.label}
                  </Badge>
                </div>
                <CardTitle className="text-xl">{selectedArticle.title}</CardTitle>
                <CardDescription>
                  Last updated {format(new Date(selectedArticle.updated_at), 'MMM d, yyyy')}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <TextToSpeechButton 
                  text={selectedArticle.content} 
                  size="md"
                />
                <Button variant="outline" onClick={() => setSelectedArticle(null)}>
                  Back to List
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="prose prose-sm dark:prose-invert max-w-none">
              {selectedArticle.content.split('\n').map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
            {selectedArticle.tags && selectedArticle.tags.length > 0 && (
              <div className="flex items-center gap-2 mt-6 pt-4 border-t">
                <Tag className="h-4 w-4 text-muted-foreground" />
                {selectedArticle.tags.map((tag, idx) => (
                  <Badge key={idx} variant="secondary" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>
              {selectedCategory
                ? CATEGORIES.find((c) => c.value === selectedCategory)?.label
                : 'All Articles'}
            </CardTitle>
            <CardDescription>{filteredArticles.length} articles found</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <p className="text-muted-foreground text-center py-8">Loading articles...</p>
            ) : filteredArticles.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">No articles found</p>
            ) : (
              <ScrollArea className="h-[400px]">
                <div className="space-y-3 pr-4">
                  {filteredArticles.map((article) => (
                    <div
                      key={article.id}
                      className="flex items-center gap-4 p-4 border rounded-xl hover:bg-muted/50 cursor-pointer transition-all duration-200 shadow-sm hover:shadow-md"
                      onClick={() => setSelectedArticle(article)}
                    >
                      <FileText className="h-5 w-5 text-primary flex-shrink-0" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          {article.article_number && (
                            <Badge variant="outline" className="font-mono text-xs">
                              {article.article_number}
                            </Badge>
                          )}
                          <p className="font-medium truncate">{article.title}</p>
                          {!article.is_published && (
                            <Badge variant="outline" className="text-xs bg-warning/10 text-warning">Draft</Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground line-clamp-1">{article.content}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Updated {format(new Date(article.updated_at), 'MMM d, yyyy')}
                        </p>
                      </div>
                      <Badge variant="outline" className="flex-shrink-0">
                        {CATEGORIES.find((c) => c.value === article.category)?.icon}{' '}
                        {CATEGORIES.find((c) => c.value === article.category)?.label || article.category}
                      </Badge>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
