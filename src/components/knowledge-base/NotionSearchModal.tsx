import { useState } from 'react';
import { Search, FileText, ExternalLink, Import, Loader2, BookOpen } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';

interface NotionPage {
  id: string;
  title: string;
  url: string;
  preview?: string;
  lastEdited?: string;
}

interface NotionSearchModalProps {
  onImport?: (page: NotionPage) => void;
}

export function NotionSearchModal({ onImport }: NotionSearchModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<NotionPage[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);

  // Note: This component is designed to work with the Notion MCP connector
  // The actual search is performed by the agent using notion-search tool
  // This UI provides a way for users to request Notion searches

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    
    setIsSearching(true);
    setResults([]);
    
    // Display info that Notion search requires agent assistance
    toast.info(
      'To search Notion, ask me to "search Notion for [your query]" in the chat.',
      { duration: 5000 }
    );
    
    setIsSearching(false);
  };

  const handleImport = async (page: NotionPage) => {
    setImportingId(page.id);
    
    try {
      // Import would be handled by agent using notion-fetch
      toast.info(
        `To import "${page.title}", ask me to "import this Notion page to Knowledge Base"`,
        { duration: 5000 }
      );
      
      if (onImport) {
        onImport(page);
      }
    } finally {
      setImportingId(null);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <BookOpen className="h-4 w-4" />
          Search Notion
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Search Notion Workspace
          </DialogTitle>
          <DialogDescription>
            Search your connected Notion workspace for training materials and documentation
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Search Input */}
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search for training materials, SOPs, policies..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyPress={handleKeyPress}
                disabled={isSearching}
              />
            </div>
            <Button onClick={handleSearch} disabled={isSearching || !searchQuery.trim()}>
              {isSearching ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Search'}
            </Button>
          </div>

          {/* Info Banner */}
          <div className="bg-muted/50 rounded-lg p-4 text-sm">
            <p className="font-medium mb-1">How to use Notion Integration:</p>
            <ul className="text-muted-foreground space-y-1">
              <li>• Ask the assistant: "Search Notion for [topic]"</li>
              <li>• Request import: "Import this Notion page to Knowledge Base"</li>
              <li>• Browse documentation stored in your team's Notion workspace</li>
            </ul>
          </div>

          {/* Results */}
          {results.length > 0 && (
            <ScrollArea className="h-[300px]">
              <div className="space-y-2 pr-4">
                {results.map((page) => (
                  <div
                    key={page.id}
                    className="flex items-start gap-3 p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <FileText className="h-5 w-5 text-primary mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium truncate">{page.title}</p>
                        <a
                          href={page.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground hover:text-primary"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                      {page.preview && (
                        <p className="text-sm text-muted-foreground line-clamp-2 mt-1">
                          {page.preview}
                        </p>
                      )}
                      {page.lastEdited && (
                        <p className="text-xs text-muted-foreground mt-1">
                          Last edited: {page.lastEdited}
                        </p>
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleImport(page)}
                      disabled={importingId === page.id}
                    >
                      {importingId === page.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <>
                          <Import className="h-3 w-3 mr-1" />
                          Import
                        </>
                      )}
                    </Button>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}

          {/* Empty state after search */}
          {!isSearching && searchQuery && results.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <Search className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>Use the chat to search Notion:</p>
              <p className="text-sm mt-1">
                "Search Notion for {searchQuery}"
              </p>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
