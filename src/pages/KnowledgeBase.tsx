import { useState, useEffect } from 'react';
import { BookOpen, Search, Folder, FileText, Plus, Edit, Trash2 } from 'lucide-react';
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

interface Article {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

const CATEGORIES = [
  { value: 'getting-started', label: 'Getting Started', color: 'text-blue-500' },
  { value: 'call-handling', label: 'Call Handling', color: 'text-green-500' },
  { value: 'troubleshooting', label: 'Troubleshooting', color: 'text-purple-500' },
  { value: 'policies', label: 'Policies & Guidelines', color: 'text-orange-500' },
  { value: 'tools', label: 'Tools & Systems', color: 'text-cyan-500' },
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
    category: 'getting-started',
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
        .order('updated_at', { ascending: false });

      if (error) throw error;
      setArticles(data?.map((a) => ({ ...a, tags: a.tags as string[] || [] })) || []);
    } catch (error) {
      console.error('Error fetching articles:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateArticle = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase.from('knowledge_articles').insert({
        title: newArticle.title,
        content: newArticle.content,
        category: newArticle.category,
        is_published: newArticle.is_published,
        created_by: user.id,
      });

      if (error) throw error;

      toast.success('Article created successfully');
      setIsCreateOpen(false);
      setNewArticle({ title: '', content: '', category: 'getting-started', is_published: false });
      fetchArticles();
    } catch (error) {
      console.error('Error creating article:', error);
      toast.error('Failed to create article');
    }
  };

  const filteredArticles = articles.filter((article) => {
    const matchesSearch = article.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      article.content.toLowerCase().includes(searchQuery.toLowerCase());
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
        {canManageArticles && (
          <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
            <DialogTrigger asChild>
              <Button>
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
                        <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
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

      {/* Search */}
      <Card>
        <CardContent className="pt-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search knowledge base..."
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
            className={`cursor-pointer hover:border-primary transition-colors ${selectedCategory === cat.value ? 'border-primary' : ''}`}
            onClick={() => setSelectedCategory(selectedCategory === cat.value ? null : cat.value)}
          >
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Folder className={`h-4 w-4 ${cat.color}`} />
                {cat.label}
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
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>{selectedArticle.title}</CardTitle>
                <CardDescription>
                  Last updated {format(new Date(selectedArticle.updated_at), 'MMM d, yyyy')}
                </CardDescription>
              </div>
              <Button variant="outline" onClick={() => setSelectedArticle(null)}>
                Back to List
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="prose prose-sm dark:prose-invert max-w-none">
              {selectedArticle.content.split('\n').map((paragraph, idx) => (
                <p key={idx}>{paragraph}</p>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card>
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
                      className="flex items-center gap-4 p-4 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                      onClick={() => setSelectedArticle(article)}
                    >
                      <FileText className="h-5 w-5 text-muted-foreground" />
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <p className="font-medium">{article.title}</p>
                          {!article.is_published && (
                            <Badge variant="outline" className="text-xs">Draft</Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground line-clamp-1">{article.content}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Updated {format(new Date(article.updated_at), 'MMM d, yyyy')}
                        </p>
                      </div>
                      <Badge variant="outline">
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
