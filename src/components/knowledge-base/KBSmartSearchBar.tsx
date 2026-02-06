import { useState, useCallback, useRef, useEffect } from 'react';
import { Search, Loader2, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';

export interface SearchResult {
  id: string;
  title: string;
  summary: string | null;
  content: string;
  article_number: string | null;
  category: string;
  tags: any;
  score: number;
  source: 'keyword' | 'vector';
}

interface KBSmartSearchBarProps {
  onResults: (results: SearchResult[]) => void;
  onSearching: (isSearching: boolean) => void;
  onQueryChange: (query: string) => void;
  categorySlug?: string | null;
}

export function KBSmartSearchBar({ onResults, onSearching, onQueryChange, categorySlug }: KBSmartSearchBarProps) {
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [resultCount, setResultCount] = useState<number | null>(null);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  const performSearch = useCallback(async (searchQuery: string) => {
    if (searchQuery.trim().length < 2) {
      onResults([]);
      setResultCount(null);
      onSearching(false);
      return;
    }

    setIsSearching(true);
    onSearching(true);

    try {
      const { data, error } = await supabase.functions.invoke('kb-smart-search', {
        body: {
          query: searchQuery.trim(),
          category_slug: categorySlug || undefined,
          limit: 15,
        },
      });

      if (error) throw error;

      const results: SearchResult[] = data?.results || [];
      onResults(results);
      setResultCount(results.length);
    } catch (err) {
      console.error('Smart search error:', err);
      onResults([]);
      setResultCount(0);
    } finally {
      setIsSearching(false);
      onSearching(false);
    }
  }, [categorySlug, onResults, onSearching]);

  const handleChange = (value: string) => {
    setQuery(value);
    onQueryChange(value);

    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (value.trim().length < 2) {
      onResults([]);
      setResultCount(null);
      return;
    }

    debounceRef.current = setTimeout(() => performSearch(value), 400);
  };

  const clearSearch = () => {
    setQuery('');
    onQueryChange('');
    onResults([]);
    setResultCount(null);
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input
        placeholder="Search KB articles by number, title, or content..."
        className="pl-10 pr-20"
        value={query}
        onChange={(e) => handleChange(e.target.value)}
      />
      <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-2">
        {isSearching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
        {resultCount !== null && !isSearching && (
          <Badge variant="secondary" className="text-xs font-mono">
            {resultCount} results
          </Badge>
        )}
        {query && (
          <button onClick={clearSearch} className="text-muted-foreground hover:text-foreground">
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
