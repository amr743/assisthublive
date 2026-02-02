import { useState } from 'react';
import { LayoutGrid, FileText, Table, GitBranch, ExternalLink, Eye, Loader2, Info } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';

interface MiroBoardItem {
  type: 'frame' | 'document' | 'table' | 'diagram' | 'prototype';
  title: string;
  url: string;
  id: string;
}

interface MiroBoard {
  id: string;
  name: string;
  url: string;
  items?: MiroBoardItem[];
}

// Note: This component displays Miro boards connected via MCP
// Actual board operations are performed by the agent using Miro MCP tools
// Default board URL for 51Talk process maps
const DEFAULT_MIRO_BOARD = 'https://miro.com/app/board/uXjVGHKq4pk=/';

export function MiroBoardViewer() {
  const [boards] = useState<MiroBoard[]>([]);
  const [boardUrl, setBoardUrl] = useState(DEFAULT_MIRO_BOARD);
  const [isExploring, setIsExploring] = useState(false);
  const [selectedBoard, setSelectedBoard] = useState<MiroBoard | null>(null);

  const handleExploreBoard = async () => {
    if (!boardUrl.trim()) return;
    
    setIsExploring(true);
    
    try {
      // Board exploration is done via agent using context_explore tool
      toast.info(
        `To explore this board, ask me: "Explore the Miro board at ${boardUrl}"`,
        { duration: 5000 }
      );
    } finally {
      setIsExploring(false);
    }
  };

  const handleViewItem = (item: MiroBoardItem) => {
    // Item viewing is done via agent using context_get tool
    toast.info(
      `To view "${item.title}", ask me: "Show me the ${item.type} content from Miro"`,
      { duration: 5000 }
    );
  };

  const itemTypeIcons: Record<string, React.ReactNode> = {
    frame: <LayoutGrid className="h-4 w-4" />,
    document: <FileText className="h-4 w-4" />,
    table: <Table className="h-4 w-4" />,
    diagram: <GitBranch className="h-4 w-4" />,
    prototype: <Eye className="h-4 w-4" />,
  };

  const itemTypeColors: Record<string, string> = {
    frame: 'bg-primary/10 text-primary',
    document: 'bg-secondary/10 text-secondary',
    table: 'bg-success/10 text-success',
    diagram: 'bg-warning/10 text-warning',
    prototype: 'bg-destructive/10 text-destructive',
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <LayoutGrid className="h-5 w-5" />
          Process Maps (Miro)
        </CardTitle>
        <CardDescription>View training diagrams and process flows from Miro boards</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Board URL Input */}
        <div className="flex gap-2">
          <Input
            placeholder="Paste Miro board URL..."
            value={boardUrl}
            onChange={(e) => setBoardUrl(e.target.value)}
            disabled={isExploring}
          />
          <Button onClick={handleExploreBoard} disabled={isExploring || !boardUrl.trim()}>
            {isExploring ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Explore'}
          </Button>
        </div>

        {/* Info Banner */}
        <div className="bg-muted/50 rounded-lg p-4 text-sm">
          <p className="font-medium mb-1 flex items-center gap-2">
            <Info className="h-4 w-4" />
            Miro Board Integration
          </p>
          <ul className="text-muted-foreground space-y-1 mt-2">
            <li>• Explore: "What's on the Miro board at [URL]?"</li>
            <li>• View content: "Show me the [frame/document] from Miro"</li>
            <li>• Read tables: "Get the data from the Miro table"</li>
            <li>• Analyze diagrams: "Explain the flowchart from Miro"</li>
          </ul>
        </div>

        {/* Board Content */}
        {selectedBoard ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-medium">{selectedBoard.name}</h4>
                <a
                  href={selectedBoard.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1"
                >
                  <ExternalLink className="h-3 w-3" />
                  Open in Miro
                </a>
              </div>
              <Button variant="outline" size="sm" onClick={() => setSelectedBoard(null)}>
                Close
              </Button>
            </div>

            {selectedBoard.items && selectedBoard.items.length > 0 ? (
              <ScrollArea className="h-[250px]">
                <div className="space-y-2 pr-4">
                  {selectedBoard.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded ${itemTypeColors[item.type] || 'bg-muted'}`}>
                          {itemTypeIcons[item.type] || <FileText className="h-4 w-4" />}
                        </div>
                        <div>
                          <p className="font-medium text-sm">{item.title}</p>
                          <Badge variant="outline" className="text-xs mt-1">
                            {item.type}
                          </Badge>
                        </div>
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => handleViewItem(item)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            ) : (
              <p className="text-center text-muted-foreground py-4">
                No items found on this board
              </p>
            )}
          </div>
        ) : boards.length > 0 ? (
          <ScrollArea className="h-[200px]">
            <div className="space-y-2 pr-4">
              {boards.map((board) => (
                <div
                  key={board.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 cursor-pointer transition-colors"
                  onClick={() => setSelectedBoard(board)}
                >
                  <div className="flex items-center gap-3">
                    <LayoutGrid className="h-5 w-5 text-primary" />
                    <p className="font-medium">{board.name}</p>
                  </div>
                  <ExternalLink className="h-4 w-4 text-muted-foreground" />
                </div>
              ))}
            </div>
          </ScrollArea>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <LayoutGrid className="h-12 w-12 mx-auto mb-3 opacity-50" />
            <p className="font-medium">No boards loaded</p>
            <p className="text-sm mt-1">
              Paste a Miro board URL above or ask me to explore a board
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
