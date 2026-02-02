import { useState } from 'react';
import { LayoutGrid, FileText, Table, GitBranch, ExternalLink, Eye, Loader2, Info, ChevronDown, ChevronRight, BookOpen } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';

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

interface WorkflowDocument {
  id: string;
  title: string;
  description: string;
  type: 'overview' | 'detailed';
  widgetId: string;
}

// Pre-configured workflow documents from the Miro board
const WORKFLOW_DOCUMENTS: WorkflowDocument[] = [
  {
    id: 'overview',
    title: 'n8n Workflow Documentation - Overview',
    description: 'Complete overview of all n8n automation workflows including reports, routing, and data sync',
    type: 'overview',
    widgetId: '3458764621306662940'
  },
  {
    id: 'reports',
    title: 'Automated Reports - Detailed Flow',
    description: 'Daily DPR and weekly summary report generation workflow details',
    type: 'detailed',
    widgetId: '3458764621306662941'
  },
  {
    id: 'routing',
    title: 'Smart Ticket Routing - Detailed Flow',
    description: 'Intelligent ticket assignment based on role mapping and workload balancing',
    type: 'detailed',
    widgetId: '3458764621306662942'
  },
  {
    id: 'sync',
    title: 'Data Synchronization - Detailed Flow',
    description: 'Notion/Excel to database sync workflow for metrics and knowledge base',
    type: 'detailed',
    widgetId: '3458764621306662943'
  }
];

// Default board URL for 51Talk process maps
const DEFAULT_MIRO_BOARD = 'https://miro.com/app/board/uXjVGHKq4pk=/';
const BOARD_ID = 'uXjVGHKq4pk=';

export function MiroBoardViewer() {
  const [boards] = useState<MiroBoard[]>([]);
  const [boardUrl, setBoardUrl] = useState(DEFAULT_MIRO_BOARD);
  const [isExploring, setIsExploring] = useState(false);
  const [selectedBoard, setSelectedBoard] = useState<MiroBoard | null>(null);
  const [isOverviewOpen, setIsOverviewOpen] = useState(true);
  const [isDetailedOpen, setIsDetailedOpen] = useState(true);

  const handleExploreBoard = async () => {
    if (!boardUrl.trim()) return;
    
    setIsExploring(true);
    
    try {
      toast.info(
        `To explore this board, ask me: "Explore the Miro board at ${boardUrl}"`,
        { duration: 5000 }
      );
    } finally {
      setIsExploring(false);
    }
  };

  const handleViewItem = (item: MiroBoardItem) => {
    toast.info(
      `To view "${item.title}", ask me: "Show me the ${item.type} content from Miro"`,
      { duration: 5000 }
    );
  };

  const handleOpenDocument = (doc: WorkflowDocument) => {
    const url = `https://miro.com/app/board/${BOARD_ID}/?moveToWidget=${doc.widgetId}`;
    window.open(url, '_blank', 'noopener,noreferrer');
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

  const overviewDocs = WORKFLOW_DOCUMENTS.filter(d => d.type === 'overview');
  const detailedDocs = WORKFLOW_DOCUMENTS.filter(d => d.type === 'detailed');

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
        {/* Workflow Documentation Section */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-medium">
            <BookOpen className="h-4 w-4 text-primary" />
            n8n Workflow Documentation
          </div>
          
          {/* Overview Documents */}
          <Collapsible open={isOverviewOpen} onOpenChange={setIsOverviewOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-between p-2 h-auto">
                <div className="flex items-center gap-2">
                  {isOverviewOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  <span className="text-sm font-medium">Overview</span>
                  <Badge variant="secondary" className="text-xs">{overviewDocs.length}</Badge>
                </div>
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-2 pt-2">
              {overviewDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="p-2 rounded bg-primary/10 text-primary shrink-0">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{doc.title}</p>
                      <p className="text-xs text-muted-foreground line-clamp-1">{doc.description}</p>
                    </div>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="shrink-0 ml-2"
                    onClick={() => handleOpenDocument(doc)}
                  >
                    <ExternalLink className="h-4 w-4 mr-1" />
                    Open
                  </Button>
                </div>
              ))}
            </CollapsibleContent>
          </Collapsible>

          {/* Detailed Flow Documents */}
          <Collapsible open={isDetailedOpen} onOpenChange={setIsDetailedOpen}>
            <CollapsibleTrigger asChild>
              <Button variant="ghost" size="sm" className="w-full justify-between p-2 h-auto">
                <div className="flex items-center gap-2">
                  {isDetailedOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  <span className="text-sm font-medium">Detailed Flows</span>
                  <Badge variant="secondary" className="text-xs">{detailedDocs.length}</Badge>
                </div>
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-2 pt-2">
              {detailedDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="p-2 rounded bg-secondary/10 text-secondary shrink-0">
                      <GitBranch className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{doc.title}</p>
                      <p className="text-xs text-muted-foreground line-clamp-1">{doc.description}</p>
                    </div>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    className="shrink-0 ml-2"
                    onClick={() => handleOpenDocument(doc)}
                  >
                    <ExternalLink className="h-4 w-4 mr-1" />
                    Open
                  </Button>
                </div>
              ))}
            </CollapsibleContent>
          </Collapsible>
        </div>

        {/* Divider */}
        <div className="border-t pt-4">
          <p className="text-xs text-muted-foreground mb-3">Explore additional board content</p>
          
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
        ) : null}
      </CardContent>
    </Card>
  );
}
