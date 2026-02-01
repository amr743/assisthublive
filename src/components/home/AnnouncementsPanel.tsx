import { Bell, AlertCircle, Info, Sparkles } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { formatDistanceToNow } from 'date-fns';

interface Announcement {
  id: string;
  title: string;
  content: string;
  category: string;
  created_at: string;
  author_name?: string;
}

interface AnnouncementsPanelProps {
  announcements: Announcement[];
}

export function AnnouncementsPanel({ announcements }: AnnouncementsPanelProps) {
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

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Bell className="h-5 w-5 text-primary" />
          Important News
        </CardTitle>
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
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-medium text-sm truncate">{announcement.title}</h4>
                        <Badge className={`text-xs ${categoryColors[announcement.category] || categoryColors.info}`}>
                          {announcement.category.toUpperCase()}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">{announcement.content}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {announcement.author_name && `Posted by ${announcement.author_name} • `}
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
