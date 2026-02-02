import { format } from 'date-fns';
import { ArrowLeft, Reply, Forward, Trash2, Star, Paperclip, MailOpen, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import type { EmailMessage } from '@/hooks/useMicrosoftGraph';

interface EmailDetailProps {
  email: EmailMessage | null;
  isLoading: boolean;
  onBack: () => void;
  onMarkAsRead: (messageId: string, isRead: boolean) => void;
  onDelete: (messageId: string) => void;
  onReply: (email: EmailMessage) => void;
  onForward: (email: EmailMessage) => void;
}

export function EmailDetail({
  email,
  isLoading,
  onBack,
  onMarkAsRead,
  onDelete,
  onReply,
  onForward,
}: EmailDetailProps) {
  if (isLoading) {
    return (
      <div className="p-6 space-y-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-4 w-48" />
        <Skeleton className="h-4 w-32" />
        <Separator />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!email) {
    return (
      <div className="flex flex-col items-center justify-center h-full py-12 text-center">
        <Mail className="h-16 w-16 text-muted-foreground/30 mb-4" />
        <p className="text-lg font-medium text-muted-foreground">Select an email</p>
        <p className="text-sm text-muted-foreground/70">Choose an email from the list to view its contents</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-2 mb-4">
          <Button variant="ghost" size="sm" onClick={onBack} className="md:hidden">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1 flex items-center gap-2 flex-wrap">
            <Button variant="ghost" size="sm" onClick={() => onReply(email)}>
              <Reply className="h-4 w-4 mr-1" />
              Reply
            </Button>
            <Button variant="ghost" size="sm" onClick={() => onForward(email)}>
              <Forward className="h-4 w-4 mr-1" />
              Forward
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => onMarkAsRead(email.id, !email.isRead)}
            >
              {email.isRead ? (
                <>
                  <Mail className="h-4 w-4 mr-1" />
                  Mark Unread
                </>
              ) : (
                <>
                  <MailOpen className="h-4 w-4 mr-1" />
                  Mark Read
                </>
              )}
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              className="text-destructive hover:text-destructive"
              onClick={() => onDelete(email.id)}
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Delete
            </Button>
          </div>
        </div>

        {/* Subject */}
        <div className="flex items-start gap-2 mb-3">
          {email.importance === 'high' && (
            <Star className="h-5 w-5 text-yellow-500 fill-yellow-500 flex-shrink-0 mt-1" />
          )}
          <h2 className="text-xl font-semibold">{email.subject || '(No subject)'}</h2>
        </div>

        {/* Sender info */}
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-medium">
              {email.from?.emailAddress?.name || email.from?.emailAddress?.address}
            </span>
            <span className="text-sm text-muted-foreground">
              &lt;{email.from?.emailAddress?.address}&gt;
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground flex-wrap">
            <span>
              {format(new Date(email.receivedDateTime), 'PPpp')}
            </span>
            {email.hasAttachments && (
              <Badge variant="secondary" className="text-xs">
                <Paperclip className="h-3 w-3 mr-1" />
                Attachments
              </Badge>
            )}
          </div>
          {email.toRecipients && email.toRecipients.length > 0 && (
            <div className="text-sm text-muted-foreground">
              To: {email.toRecipients.map(r => r.emailAddress.name || r.emailAddress.address).join(', ')}
            </div>
          )}
          {email.ccRecipients && email.ccRecipients.length > 0 && (
            <div className="text-sm text-muted-foreground">
              Cc: {email.ccRecipients.map(r => r.emailAddress.name || r.emailAddress.address).join(', ')}
            </div>
          )}
        </div>
      </div>

      {/* Body */}
      <ScrollArea className="flex-1">
        <div className="p-6">
          {email.body?.contentType === 'html' ? (
            <div 
              className="prose prose-sm max-w-none dark:prose-invert"
              dangerouslySetInnerHTML={{ __html: email.body.content }}
            />
          ) : (
            <div className="whitespace-pre-wrap text-sm">
              {email.body?.content || email.bodyPreview || 'No content'}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
