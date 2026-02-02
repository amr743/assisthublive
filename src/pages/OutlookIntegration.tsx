import { useState, useEffect, useCallback } from 'react';
import { Mail, Search, Plus, RefreshCw, Inbox, Send as SendIcon, FileText, Trash2, LogIn, LogOut, Folder } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { useMicrosoftAuth } from '@/contexts/MicrosoftAuthContext';
import { useMicrosoftGraph, EmailMessage, MailFolder } from '@/hooks/useMicrosoftGraph';
import { EmailList } from '@/components/outlook/EmailList';
import { EmailDetail } from '@/components/outlook/EmailDetail';
import { ComposeEmail } from '@/components/outlook/ComposeEmail';
import { cn } from '@/lib/utils';

const folderIcons: Record<string, React.ElementType> = {
  inbox: Inbox,
  sentitems: SendIcon,
  drafts: FileText,
  deleteditems: Trash2,
};

export default function OutlookIntegration() {
  const { isAuthenticated, isLoading: authLoading, account, signInWithMicrosoft, signOutFromMicrosoft, error: authError } = useMicrosoftAuth();
  const { getMessages, getMessage, sendMessage, markAsRead, deleteMessage, getMailFolders, loading: graphLoading } = useMicrosoftGraph();

  const [emails, setEmails] = useState<EmailMessage[]>([]);
  const [folders, setFolders] = useState<MailFolder[]>([]);
  const [selectedFolder, setSelectedFolder] = useState('inbox');
  const [selectedEmail, setSelectedEmail] = useState<EmailMessage | null>(null);
  const [detailedEmail, setDetailedEmail] = useState<EmailMessage | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const [composeData, setComposeData] = useState<{ to?: string; subject?: string; body?: string; isReply?: boolean; isForward?: boolean } | undefined>();
  const [isLoadingEmails, setIsLoadingEmails] = useState(false);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [isSending, setIsSending] = useState(false);

  // Fetch folders and emails when authenticated
  useEffect(() => {
    if (isAuthenticated) {
      loadFolders();
      loadEmails();
    }
  }, [isAuthenticated, selectedFolder]);

  const loadFolders = async () => {
    const result = await getMailFolders();
    if (result.data?.value) {
      setFolders(result.data.value);
    }
  };

  const loadEmails = async (search?: string) => {
    setIsLoadingEmails(true);
    try {
      const result = await getMessages(selectedFolder, { 
        top: 50,
        search: search || undefined 
      });
      if (result.data?.value) {
        setEmails(result.data.value);
      }
    } finally {
      setIsLoadingEmails(false);
    }
  };

  const handleSearch = useCallback((e: React.FormEvent) => {
    e.preventDefault();
    loadEmails(searchQuery);
  }, [searchQuery, selectedFolder]);

  const handleSelectEmail = async (email: EmailMessage) => {
    setSelectedEmail(email);
    setIsLoadingDetail(true);
    
    try {
      const result = await getMessage(email.id);
      if (result.data) {
        setDetailedEmail(result.data);
        
        // Mark as read if unread
        if (!email.isRead) {
          await markAsRead(email.id, true);
          setEmails(prev => prev.map(e => 
            e.id === email.id ? { ...e, isRead: true } : e
          ));
        }
      }
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const handleMarkAsRead = async (messageId: string, isRead: boolean) => {
    await markAsRead(messageId, isRead);
    setEmails(prev => prev.map(e => 
      e.id === messageId ? { ...e, isRead } : e
    ));
    if (detailedEmail?.id === messageId) {
      setDetailedEmail({ ...detailedEmail, isRead });
    }
    toast.success(isRead ? 'Marked as read' : 'Marked as unread');
  };

  const handleDelete = async (messageId: string) => {
    await deleteMessage(messageId);
    setEmails(prev => prev.filter(e => e.id !== messageId));
    if (selectedEmail?.id === messageId) {
      setSelectedEmail(null);
      setDetailedEmail(null);
    }
    toast.success('Email deleted');
  };

  const handleReply = (email: EmailMessage) => {
    setComposeData({
      to: email.from?.emailAddress?.address,
      subject: `Re: ${email.subject}`,
      body: `\n\n---\nOn ${new Date(email.receivedDateTime).toLocaleString()}, ${email.from?.emailAddress?.name} wrote:\n\n${email.bodyPreview}`,
      isReply: true,
    });
    setIsComposeOpen(true);
  };

  const handleForward = (email: EmailMessage) => {
    setComposeData({
      subject: `Fwd: ${email.subject}`,
      body: `\n\n---\nForwarded message:\nFrom: ${email.from?.emailAddress?.name} <${email.from?.emailAddress?.address}>\nDate: ${new Date(email.receivedDateTime).toLocaleString()}\nSubject: ${email.subject}\n\n${email.bodyPreview}`,
      isForward: true,
    });
    setIsComposeOpen(true);
  };

  const handleSendEmail = async (emailData: { to: string; cc?: string; subject: string; body: string; importance?: string }) => {
    setIsSending(true);
    try {
      await sendMessage(emailData.to, emailData.subject, emailData.body, {
        cc: emailData.cc,
        importance: emailData.importance,
      });
      toast.success('Email sent successfully');
      setIsComposeOpen(false);
      setComposeData(undefined);
    } catch (err) {
      toast.error('Failed to send email');
    } finally {
      setIsSending(false);
    }
  };

  const handleNewEmail = () => {
    setComposeData(undefined);
    setIsComposeOpen(true);
  };

  // Not authenticated view
  if (!isAuthenticated && !authLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
              <Mail className="h-8 w-8 text-primary" />
              Team Email
            </h1>
            <p className="text-muted-foreground mt-1">
              Connect your Microsoft account to access Outlook
            </p>
          </div>
        </div>

        <Card className="max-w-md mx-auto mt-12">
          <CardContent className="p-8 text-center">
            <div className="bg-primary/10 p-4 rounded-full w-20 h-20 mx-auto mb-6 flex items-center justify-center">
              <Mail className="h-10 w-10 text-primary" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Sign in with Microsoft</h2>
            <p className="text-muted-foreground text-sm mb-6">
              Connect your Microsoft 365 account to view and send emails directly from this app.
            </p>
            {authError && (
              <p className="text-destructive text-sm mb-4">{authError}</p>
            )}
            <Button onClick={signInWithMicrosoft} size="lg" className="w-full">
              <LogIn className="h-5 w-5 mr-2" />
              Sign in with Microsoft
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-4 h-[calc(100vh-120px)]">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
            <Mail className="h-8 w-8 text-primary" />
            Team Email
          </h1>
          <p className="text-muted-foreground mt-1">
            {account?.username}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => loadEmails()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button size="sm" onClick={handleNewEmail}>
            <Plus className="h-4 w-4 mr-2" />
            Compose
          </Button>
          <Button variant="ghost" size="sm" onClick={signOutFromMicrosoft}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Search */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search emails..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Button type="submit" variant="secondary">Search</Button>
      </form>

      {/* Main content */}
      <div className="grid grid-cols-12 gap-4 h-[calc(100%-100px)]">
        {/* Folders sidebar */}
        <Card className="col-span-2 overflow-hidden">
          <CardContent className="p-2 h-full">
            <div className="space-y-1">
              {folders.map((folder) => {
                const Icon = folderIcons[folder.id.toLowerCase()] || Folder;
                return (
                  <Button
                    key={folder.id}
                    variant={selectedFolder === folder.id ? 'secondary' : 'ghost'}
                    size="sm"
                    className="w-full justify-start"
                    onClick={() => setSelectedFolder(folder.id)}
                  >
                    <Icon className="h-4 w-4 mr-2" />
                    <span className="truncate flex-1 text-left">{folder.displayName}</span>
                    {folder.unreadItemCount > 0 && (
                      <span className="text-xs bg-primary text-primary-foreground rounded-full px-1.5">
                        {folder.unreadItemCount}
                      </span>
                    )}
                  </Button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Email list */}
        <Card className="col-span-4 overflow-hidden">
          <CardContent className="p-0 h-full">
            <EmailList
              emails={emails}
              selectedEmailId={selectedEmail?.id || null}
              onSelectEmail={handleSelectEmail}
              isLoading={isLoadingEmails || graphLoading}
            />
          </CardContent>
        </Card>

        {/* Email detail */}
        <Card className="col-span-6 overflow-hidden">
          <CardContent className="p-0 h-full">
            <EmailDetail
              email={detailedEmail}
              isLoading={isLoadingDetail}
              onBack={() => {
                setSelectedEmail(null);
                setDetailedEmail(null);
              }}
              onMarkAsRead={handleMarkAsRead}
              onDelete={handleDelete}
              onReply={handleReply}
              onForward={handleForward}
            />
          </CardContent>
        </Card>
      </div>

      {/* Compose dialog */}
      <ComposeEmail
        open={isComposeOpen}
        onClose={() => {
          setIsComposeOpen(false);
          setComposeData(undefined);
        }}
        onSend={handleSendEmail}
        initialData={composeData}
        isSending={isSending}
      />
    </div>
  );
}
