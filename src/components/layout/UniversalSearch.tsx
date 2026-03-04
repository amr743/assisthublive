import { useState, useEffect, useRef } from 'react';
import { Search, FileText, User, Phone, BookOpen, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import { useNavigate } from 'react-router-dom';
import { useCustomerProfile } from '@/contexts/CustomerProfileContext';
import { supabase } from '@/integrations/supabase/client';

interface SearchResult {
  type: 'customer' | 'article' | 'ticket' | 'page';
  id: string;
  title: string;
  subtitle?: string;
  icon: React.ReactNode;
  href: string;
}

const QUICK_LINKS: SearchResult[] = [
  { type: 'page', id: 'home', title: 'Home', icon: <FileText className="h-4 w-4" />, href: '/' },
  { type: 'page', id: 'live-call', title: 'Start Live Call', icon: <Phone className="h-4 w-4" />, href: '/start-live-call' },
  { type: 'page', id: 'knowledge', title: 'Knowledge Base', icon: <BookOpen className="h-4 w-4" />, href: '/knowledge-base' },
  { type: 'page', id: 'metrics', title: 'Metrics Dashboard', icon: <FileText className="h-4 w-4" />, href: '/metrics-dashboard' },
];

export function UniversalSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const navigate = useNavigate();
  const { openCustomerProfile } = useCustomerProfile();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };

    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  useEffect(() => {
    const searchData = async () => {
      if (!query.trim()) {
        setResults([]);
        return;
      }

      setIsSearching(true);

      try {
        const searchResults: SearchResult[] = [];

        // Search customers
        const { data: customers } = await supabase
          .from('customers')
          .select('id, name, student_id')
          .or(`name.ilike.%${query}%,student_id.ilike.%${query}%`)
          .limit(5);

        if (customers) {
          searchResults.push(
            ...customers.map((c) => ({
              type: 'customer' as const,
              id: c.id,
              title: c.name,
              subtitle: `Student ID: ${c.student_id}`,
              icon: <User className="h-4 w-4" />,
              href: `/customer/${c.id}`,
            }))
          );
        }

        // Search knowledge articles
        const { data: articles } = await supabase
          .from('knowledge_articles')
          .select('id, title, article_number, category')
          .or(`title.ilike.%${query}%,article_number.ilike.%${query}%`)
          .eq('is_published', true)
          .limit(5);

        if (articles) {
          searchResults.push(
            ...articles.map((a) => ({
              type: 'article' as const,
              id: a.id,
              title: a.title,
              subtitle: `${a.article_number || ''} • ${a.category}`,
              icon: <BookOpen className="h-4 w-4" />,
              href: `/knowledge-base?article=${a.id}`,
            }))
          );
        }

        // Search tickets
        const { data: tickets } = await supabase
          .from('tickets')
          .select('id, subject, ticket_type')
          .ilike('subject', `%${query}%`)
          .limit(5);

        if (tickets) {
          searchResults.push(
            ...tickets.map((t) => ({
              type: 'ticket' as const,
              id: t.id,
              title: t.subject,
              subtitle: t.ticket_type,
              icon: <FileText className="h-4 w-4" />,
              href: `/tickets?id=${t.id}`,
            }))
          );
        }

        setResults(searchResults);
      } catch (error) {
        console.error('Search error:', error);
      } finally {
        setIsSearching(false);
      }
    };

    const debounce = setTimeout(searchData, 300);
    return () => clearTimeout(debounce);
  }, [query]);

  const handleSelect = (result: SearchResult) => {
    setOpen(false);
    setQuery('');
    if (result.type === 'customer') {
      openCustomerProfile(result.id);
    } else {
      navigate(result.href);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        className="relative h-9 w-full justify-start text-sm text-muted-foreground sm:pr-12 md:w-40 lg:w-64"
        onClick={() => setOpen(true)}
      >
        <Search className="mr-2 h-4 w-4" />
        <span className="hidden lg:inline-flex">Search...</span>
        <span className="inline-flex lg:hidden">Search</span>
        <kbd className="pointer-events-none absolute right-1.5 top-1.5 hidden h-6 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100 sm:flex">
          <span className="text-xs">⌘</span>K
        </kbd>
      </Button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput
          placeholder="Search customers, articles, tickets..."
          value={query}
          onValueChange={setQuery}
        />
        <CommandList>
          <CommandEmpty>
            {isSearching ? 'Searching...' : 'No results found.'}
          </CommandEmpty>
          
          {!query && (
            <CommandGroup heading="Quick Links">
              {QUICK_LINKS.map((link) => (
                <CommandItem
                  key={link.id}
                  onSelect={() => handleSelect(link)}
                  className="cursor-pointer"
                >
                  {link.icon}
                  <span className="ml-2">{link.title}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {results.filter((r) => r.type === 'customer').length > 0 && (
            <CommandGroup heading="Customers">
              {results
                .filter((r) => r.type === 'customer')
                .map((result) => (
                  <CommandItem
                    key={result.id}
                    onSelect={() => handleSelect(result)}
                    className="cursor-pointer"
                  >
                    {result.icon}
                    <div className="ml-2">
                      <p>{result.title}</p>
                      <p className="text-xs text-muted-foreground">{result.subtitle}</p>
                    </div>
                  </CommandItem>
                ))}
            </CommandGroup>
          )}

          {results.filter((r) => r.type === 'article').length > 0 && (
            <CommandGroup heading="Knowledge Base">
              {results
                .filter((r) => r.type === 'article')
                .map((result) => (
                  <CommandItem
                    key={result.id}
                    onSelect={() => handleSelect(result)}
                    className="cursor-pointer"
                  >
                    {result.icon}
                    <div className="ml-2">
                      <p>{result.title}</p>
                      <p className="text-xs text-muted-foreground">{result.subtitle}</p>
                    </div>
                  </CommandItem>
                ))}
            </CommandGroup>
          )}

          {results.filter((r) => r.type === 'ticket').length > 0 && (
            <CommandGroup heading="Tickets">
              {results
                .filter((r) => r.type === 'ticket')
                .map((result) => (
                  <CommandItem
                    key={result.id}
                    onSelect={() => handleSelect(result)}
                    className="cursor-pointer"
                  >
                    {result.icon}
                    <div className="ml-2">
                      <p>{result.title}</p>
                      <p className="text-xs text-muted-foreground">{result.subtitle}</p>
                    </div>
                  </CommandItem>
                ))}
            </CommandGroup>
          )}
        </CommandList>
      </CommandDialog>
    </>
  );
}
