import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { MessageCircleMore, ExternalLink, RefreshCw, AlertTriangle } from 'lucide-react';

const WA_WEB_URL = 'https://web.whatsapp.com/';

export default function WhatsApp() {
  const [iframeKey, setIframeKey] = useState(0);
  const [blocked, setBlocked] = useState(false);

  return (
    <div className="container mx-auto p-3 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground flex items-center gap-2">
            <MessageCircleMore className="h-7 w-7" /> WhatsApp Web
          </h1>
          <p className="text-sm text-muted-foreground">Embedded view of web.whatsapp.com</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setIframeKey(k => k + 1)} className="gap-1.5">
            <RefreshCw className="h-4 w-4" /> Reload
          </Button>
          <Button asChild size="sm" className="gap-1.5">
            <a href={WA_WEB_URL} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4" /> Open in new tab
            </a>
          </Button>
        </div>
      </div>

      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>Heads up</AlertTitle>
        <AlertDescription>
          WhatsApp Web blocks being embedded inside other sites for security reasons. The frame
          below will likely show a blank or refused page. Use <strong>Open in new tab</strong> to
          launch WhatsApp Web in a full browser window and scan the QR code with your phone.
        </AlertDescription>
      </Alert>

      <Card className="overflow-hidden h-[calc(100vh-260px)] min-h-[500px] relative">
        {blocked && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-background/95 p-6 text-center">
            <AlertTriangle className="h-10 w-10 text-muted-foreground" />
            <h3 className="font-semibold">WhatsApp Web refused to load in the frame</h3>
            <p className="text-sm text-muted-foreground max-w-md">
              This is a WhatsApp restriction (X-Frame-Options). Open it in a new tab instead.
            </p>
            <Button asChild className="gap-1.5">
              <a href={WA_WEB_URL} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" /> Open WhatsApp Web
              </a>
            </Button>
          </div>
        )}
        <iframe
          key={iframeKey}
          src={WA_WEB_URL}
          title="WhatsApp Web"
          className="w-full h-full border-0"
          allow="camera; microphone; clipboard-read; clipboard-write"
          onLoad={(e) => {
            try {
              // If we can't access contentDocument and it's empty, frame was blocked
              const doc = (e.target as HTMLIFrameElement).contentDocument;
              if (doc && doc.body && doc.body.childElementCount === 0) setBlocked(true);
            } catch {
              // Cross-origin access denied = it loaded successfully
            }
          }}
          onError={() => setBlocked(true)}
        />
      </Card>
    </div>
  );
}
