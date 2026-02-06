import { useState, useEffect, useCallback } from 'react';
import { BookOpen, Plus, Bot } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { NotionSearchModal } from '@/components/knowledge-base/NotionSearchModal';
import { DataverseImportModal } from '@/components/knowledge-base/DataverseImportModal';
import { KBCategorySidebar } from '@/components/knowledge-base/KBCategorySidebar';
import { KBViewModeSelector, type ViewMode } from '@/components/knowledge-base/KBViewModeSelector';
import { KBSmartSearchBar, type SearchResult } from '@/components/knowledge-base/KBSmartSearchBar';
import { QuickAnswerView } from '@/components/knowledge-base/QuickAnswerView';
import { WorkflowView } from '@/components/knowledge-base/WorkflowView';
import { LearningModuleView } from '@/components/knowledge-base/LearningModuleView';
import { KBAnalyticsDashboard } from '@/components/knowledge-base/KBAnalyticsDashboard';
import { KBCopilotPanel } from '@/components/knowledge-base/KBCopilotPanel';
import { ArticleDetailView } from '@/components/knowledge-base/ArticleDetailView';

const ANALYTICS_ROLES = ['admin', 'quality', 'business_line_manager', 'lnd_management'];

export default function KnowledgeBase() {
  const { role } = useAuth();

  // Navigation state
  const [viewMode, setViewMode] = useState<ViewMode>('quick-answer');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [copilotOpen, setCopilotOpen] = useState(false);

  // Data state
  const [categories, setCategories] = useState<any[]>([]);
  const [topics, setTopics] = useState<any[]>([]);
  const [articleCounts, setArticleCounts] = useState<Record<string, number>>({});
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Create dialog state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newArticle, setNewArticle] = useState({
    title: '', content: '', topic_id: '', summary: '',
    difficulty_level: 'beginner', visibility: 'all', is_published: false,
  });

  const canManageArticles = ['admin', 'trainer'].includes(role);
  const showAnalytics = ANALYTICS_ROLES.includes(role);

  useEffect(() => {
    fetchCategoriesAndTopics();
  }, []);

  const fetchCategoriesAndTopics = async () => {
    try {
      const [catRes, topicRes, countRes] = await Promise.all([
        supabase.from('kb_categories').select('*').eq('is_active', true).order('display_order'),
        supabase.from('kb_topics').select('*').eq('is_active', true).order('display_order'),
        supabase.from('knowledge_articles').select('topic_id').eq('is_published', true),
      ]);

      setCategories(catRes.data || []);
      setTopics(topicRes.data || []);

      // Count articles per topic
      const counts: Record<string, number> = {};
      (countRes.data || []).forEach((a: any) => {
        if (a.topic_id) counts[a.topic_id] = (counts[a.topic_id] || 0) + 1;
      });
      setArticleCounts(counts);
    } catch (err) {
      console.error('Error fetching KB data:', err);
    }
  };

  const handleViewArticle = useCallback((articleId: string) => {
    setSelectedArticleId(articleId);
  }, []);

  const handleViewArticleByNumber = useCallback(async (articleNumber: string) => {
    try {
      const { data } = await supabase
        .from('knowledge_articles')
        .select('id')
        .eq('article_number', articleNumber)
        .single();
      if (data) setSelectedArticleId(data.id);
    } catch {}
  }, []);

  const getCategorySlug = () => {
    if (!selectedCategoryId) return null;
    return categories.find(c => c.id === selectedCategoryId)?.slug || null;
  };

  const handleCreateArticle = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Generate article number
      const { data: existing } = await supabase
        .from('knowledge_articles')
        .select('article_number')
        .order('article_number', { ascending: false })
        .limit(1);

      const lastNum = existing?.[0]?.article_number
        ? parseInt(existing[0].article_number.replace('KB-', ''))
        : 0;
      const articleNumber = `KB-${String((lastNum || 0) + 1).padStart(3, '0')}`;

      // Get category from topic
      const topic = topics.find(t => t.id === newArticle.topic_id);
      const category = categories.find(c => c.id === topic?.category_id);

      const { data: insertedArticle, error } = await supabase.from('knowledge_articles').insert({
        title: newArticle.title,
        content: newArticle.content,
        summary: newArticle.summary || null,
        category: category?.slug || 'policies',
        topic_id: newArticle.topic_id || null,
        article_number: articleNumber,
        difficulty_level: newArticle.difficulty_level,
        visibility: newArticle.visibility,
        is_published: newArticle.is_published,
        created_by: user.id,
      }).select('id').single();

      if (error) throw error;

      // Fire-and-forget embedding generation
      if (insertedArticle) {
        supabase.functions.invoke('kb-generate-embeddings', {
          body: { article_id: insertedArticle.id },
        }).catch(err => console.error('Embedding generation failed:', err));
      }

      toast.success(`Article ${articleNumber} created`);
      setIsCreateOpen(false);
      setNewArticle({ title: '', content: '', topic_id: '', summary: '', difficulty_level: 'beginner', visibility: 'all', is_published: false });
      fetchCategoriesAndTopics();
    } catch (error) {
      console.error('Error creating article:', error);
      toast.error('Failed to create article');
    }
  };

  // If viewing an article detail
  if (selectedArticleId) {
    return (
      <div className="flex h-[calc(100vh-8rem)]">
        <KBCategorySidebar
          selectedCategoryId={selectedCategoryId}
          selectedTopicId={selectedTopicId}
          onSelectCategory={setSelectedCategoryId}
          onSelectTopic={(topicId, catId) => { setSelectedTopicId(topicId); if (catId) setSelectedCategoryId(catId); }}
          categories={categories}
          topics={topics}
          articleCounts={articleCounts}
        />
        <div className="flex-1 p-6 overflow-hidden">
          <ArticleDetailView
            articleId={selectedArticleId}
            onBack={() => setSelectedArticleId(null)}
          />
        </div>
        <KBCopilotPanel
          isOpen={copilotOpen}
          onClose={() => setCopilotOpen(false)}
          onViewArticle={handleViewArticleByNumber}
          categorySlug={getCategorySlug()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-0 h-[calc(100vh-8rem)] flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-border">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-2xl font-bold text-foreground flex items-center gap-2">
              <BookOpen className="h-6 w-6 text-primary" />
              Knowledge Base
            </h1>
          </div>
          <KBViewModeSelector
            activeMode={viewMode}
            onModeChange={setViewMode}
            showAnalytics={showAnalytics}
          />
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant={copilotOpen ? 'default' : 'outline'}
            size="sm"
            onClick={() => setCopilotOpen(!copilotOpen)}
            className="gap-1.5"
          >
            <Bot className="h-4 w-4" />
            Copilot
          </Button>
          <NotionSearchModal />
          {canManageArticles && (
            <DataverseImportModal
              onImportComplete={fetchCategoriesAndTopics}
              existingArticleNumbers={[]}
            />
          )}
          {canManageArticles && (
            <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="shadow-sm gap-1.5">
                  <Plus className="h-4 w-4" />
                  New Article
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Create New Article</DialogTitle>
                  <DialogDescription>Add documentation or training content</DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
                  <div className="space-y-2">
                    <Label>Title</Label>
                    <Input value={newArticle.title} onChange={(e) => setNewArticle({ ...newArticle, title: e.target.value })} placeholder="Article title" />
                  </div>
                  <div className="space-y-2">
                    <Label>Topic</Label>
                    <Select value={newArticle.topic_id} onValueChange={(v) => setNewArticle({ ...newArticle, topic_id: v })}>
                      <SelectTrigger><SelectValue placeholder="Select topic..." /></SelectTrigger>
                      <SelectContent>
                        {categories.map(cat => (
                          <div key={cat.id}>
                            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">{cat.name}</div>
                            {topics.filter(t => t.category_id === cat.id).map(topic => (
                              <SelectItem key={topic.id} value={topic.id}>{topic.name}</SelectItem>
                            ))}
                          </div>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Summary (TL;DR)</Label>
                    <Input value={newArticle.summary} onChange={(e) => setNewArticle({ ...newArticle, summary: e.target.value })} placeholder="Brief summary for quick answer mode" />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Difficulty</Label>
                      <Select value={newArticle.difficulty_level} onValueChange={(v) => setNewArticle({ ...newArticle, difficulty_level: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="beginner">🌱 Beginner</SelectItem>
                          <SelectItem value="intermediate">📚 Intermediate</SelectItem>
                          <SelectItem value="advanced">🎓 Advanced</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Visibility</Label>
                      <Select value={newArticle.visibility} onValueChange={(v) => setNewArticle({ ...newArticle, visibility: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="all">All Users</SelectItem>
                          <SelectItem value="management">Management Only</SelectItem>
                          <SelectItem value="admin">Admin Only</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>Content</Label>
                    <Textarea value={newArticle.content} onChange={(e) => setNewArticle({ ...newArticle, content: e.target.value })} placeholder="Article content" rows={8} />
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch checked={newArticle.is_published} onCheckedChange={(checked) => setNewArticle({ ...newArticle, is_published: checked })} />
                    <Label>Publish immediately</Label>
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

      {/* Main content */}
      <div className="flex flex-1 overflow-hidden">
        <KBCategorySidebar
          selectedCategoryId={selectedCategoryId}
          selectedTopicId={selectedTopicId}
          onSelectCategory={setSelectedCategoryId}
          onSelectTopic={(topicId, catId) => { setSelectedTopicId(topicId); if (catId) setSelectedCategoryId(catId); }}
          categories={categories}
          topics={topics}
          articleCounts={articleCounts}
        />

        {/* Center content */}
        <div className="flex-1 p-6 overflow-hidden flex flex-col">
          {viewMode !== 'analytics' && (
            <div className="mb-4">
              <KBSmartSearchBar
                onResults={setSearchResults}
                onSearching={setIsSearching}
                onQueryChange={setSearchQuery}
                categorySlug={getCategorySlug()}
              />
            </div>
          )}

          <div className="flex-1 overflow-hidden">
            {viewMode === 'quick-answer' && (
              <QuickAnswerView
                searchResults={searchResults}
                isSearching={isSearching}
                searchQuery={searchQuery}
                selectedCategoryId={selectedCategoryId}
                selectedTopicId={selectedTopicId}
                onViewArticle={handleViewArticle}
                topics={topics}
              />
            )}
            {viewMode === 'workflow' && (
              <WorkflowView
                selectedCategoryId={selectedCategoryId}
                selectedTopicId={selectedTopicId}
                topics={topics}
              />
            )}
            {viewMode === 'learning' && (
              <LearningModuleView
                selectedCategoryId={selectedCategoryId}
                selectedTopicId={selectedTopicId}
                onViewArticle={handleViewArticle}
                topics={topics}
              />
            )}
            {viewMode === 'analytics' && showAnalytics && (
              <KBAnalyticsDashboard />
            )}
          </div>
        </div>

        {/* Copilot panel */}
        <KBCopilotPanel
          isOpen={copilotOpen}
          onClose={() => setCopilotOpen(false)}
          onViewArticle={handleViewArticleByNumber}
          categorySlug={getCategorySlug()}
        />
      </div>
    </div>
  );
}
