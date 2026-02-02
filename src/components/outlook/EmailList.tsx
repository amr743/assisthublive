import { useState } from 'react';
import { Mail, Star, Paperclip, ChevronRight } from 'lucide-react';
import { format, isToday, isYesterday, formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import type { EmailMessage } from '@/hooks/useMicrosoftGraph';

interface EmailListProps {
  emails: EmailMessage[];
  selectedEmailId: string | null;
  onSelectEmail: (email: EmailMessage) => void;
  isLoading: boolean;
}

function formatEmailDate(dateString: string): string {
  const date = new Date(dateString);
  if (isToday(date)) {
    return format(date, 'h:mm a');
  }
  if (isYesterday(date)) {
    return 'Yesterday';
  }
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 7) {
    return format(date, 'EEEE');
  }
  return format(date, 'MMM d');
}

export function EmailList({ emails, selectedEmailId, onSelectEmail, isLoading }: EmailListProps) {
  if (isLoading) {
    return (
      <div className="space-y-2 p-2">
        {[...Array(8)].map((_, i) => (
          <div key={i} className="p-3 space-y-2">
            <div className="flex items-center justify-between">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-16" />
            </div>
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3 w-full" />
          </div>
        ))}
      </div>
    );
  }

  if (emails.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-12 text-center">
        <Mail className="h-12 w-12 text-muted-foreground/40 mb-4" />
        <p className="text-muted-foreground font-medium">No emails found</p>
        <p className="text-sm text-muted-foreground/70">Your inbox is empty</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="divide-y divide-border">
        {emails.map((email) => (
          <button
            key={email.id}
            onClick={() => onSelectEmail(email)}
            className={cn(
              'w-full text-left p-3 hover:bg-accent/50 transition-colors focus:outline-none focus:bg-accent/50',
              selectedEmailId === email.id && 'bg-accent',
              !email.isRead && 'bg-primary/5'
            )}
          >
            <div className="flex items-start gap-3">
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className={cn(
                    'text-sm truncate',
                    !email.isRead && 'font-semibold text-foreground'
                  )}>
                    {email.from?.emailAddress?.name || email.from?.emailAddress?.address || 'Unknown'}
                  </span>
                  <span className="text-xs text-muted-foreground whitespace-nowrap">
                    {formatEmailDate(email.receivedDateTime)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {email.importance === 'high' && (
                    <Star className="h-3 w-3 text-yellow-500 fill-yellow-500 flex-shrink-0" />
                  )}
                  <span className={cn(
                    'text-sm truncate',
                    !email.isRead ? 'font-medium text-foreground' : 'text-muted-foreground'
                  )}>
                    {email.subject || '(No subject)'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {email.hasAttachments && (
                    <Paperclip className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                  )}
                  <span className="text-xs text-muted-foreground truncate">
                    {email.bodyPreview || 'No preview available'}
                  </span>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground/50 flex-shrink-0 mt-1" />
            </div>
          </button>
        ))}
      </div>
    </ScrollArea>
  );
}
