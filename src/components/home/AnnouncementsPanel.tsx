import { Bell, AlertCircle, Info, Sparkles, Database, BookOpen, Calendar, Plus } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { formatDistanceToNow } from 'date-fns';
import { CreateThreadDialog } from './CreateThreadDialog';

interface Announcement {
  id: string;
  title: string;
  content: string;
  category: string;
  created_at: string;
  author_name?: string;
  thread_type?: string;
  is_system_generated?: boolean;
}

interface AnnouncementsPanelProps {
  announcements: Announcement[];
  canPostThreads?: boolean;
  onThreadCreated?: () => void;
}

export function AnnouncementsPanel({ announcements, canPostThreads = false, onThreadCreated }: AnnouncementsPanelProps) {
  const categoryIcons: Record<string, React.ReactNode> = {
    new: <Sparkles className="h-4 w-4 text-green-500" />,
    urgent: <AlertCircle className="h-4 w-4 text-red-500" />,
    info: <Info className="h-4 w-4 text-blue-500" />,
  };

  const categoryColors: Record<string, string> = {
    new: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
    urgent: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300',
    info: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
  };

  const threadTypeIcons: Record<string, React.ReactNode> = {
    system_metrics: <Database className="h-3 w-3" />,
    system_knowledge: <BookOpen className="h-3 w-3" />,
    system_plan: <Calendar className="h-3 w-3" />,
    manual: null,
  };

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
        <CardTitle className="flex items-center gap-2 text-base">
          <Bell className="h-5 w-5 text-primary" />
          Important News
        </CardTitle>
        {canPostThreads && (
          <CreateThreadDialog onThreadCreated={onThreadCreated}>
            <Button variant="outline" size="sm">
              <Plus className="mr-1 h-3 w-3" />
              Post Update
            </Button>
          </CreateThreadDialog>
        )}
      </CardHeader>
      <CardContent>
        {announcements.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">
            No announcements at this time.
          </p>
        ) : (
          <ScrollArea className="h-[200px]">
            <div className="space-y-3 pr-2">
              {announcements.map((announcement) => (
                <div
                  key={announcement.id}
                  className="p-3 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-2">
                    {categoryIcons[announcement.category] || categoryIcons.info}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <h4 className="font-medium text-sm truncate">{announcement.title}</h4>
                        <Badge className={`text-xs ${categoryColors[announcement.category] || categoryColors.info}`}>
                          {announcement.category.toUpperCase()}
                        </Badge>
                        {announcement.is_system_generated && announcement.thread_type && (
                          <Badge variant="outline" className="text-xs flex items-center gap-1">
                            {threadTypeIcons[announcement.thread_type]}
                            Auto
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">{announcement.content}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {announcement.author_name && !announcement.is_system_generated && `Posted by ${announcement.author_name} • `}
                        {announcement.is_system_generated && 'System • '}
                        {formatDistanceToNow(new Date(announcement.created_at), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
