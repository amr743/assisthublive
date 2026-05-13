import { useEffect, useRef, useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import {
  MessageCircleMore,
  ExternalLink,
  RefreshCw,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  Smartphone,
  QrCode,
} from 'lucide-react';

const WA_WEB_URL = 'https://web.whatsapp.com/';
const LOAD_TIMEOUT_MS = 8000;

type FrameState = 'loading' | 'loaded' | 'blocked';

export default function WhatsApp() {
  const [iframeKey, setIframeKey] = useState(0);
  const [state, setState] = useState<FrameState>('loading');
  const [showSteps, setShowSteps] = useState(true);
  const timeoutRef = useRef<number | null>(null);
  const loadFiredRef = useRef(false);

  const reload = () => {
    setState('loading');
    loadFiredRef.current = false;
    setIframeKey((k) => k + 1);
  };

  // Timeout: if the iframe never reports `load`, it was almost certainly blocked
  // (X-Frame-Options / frame-ancestors). Browsers don't fire `error` for this.
  useEffect(() => {
    if (state !== 'loading') return;
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => {
      if (!loadFiredRef.current) setState('blocked');
    }, LOAD_TIMEOUT_MS);
    return () => {
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    };
  }, [state, iframeKey]);

  const handleLoad = (e: React.SyntheticEvent<HTMLIFrameElement>) => {
    loadFiredRef.current = true;
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current);
    // Best-effort: cross-origin throws => loaded successfully.
    try {
      const doc = (e.target as HTMLIFrameElement).contentDocument;
      if (doc && (!doc.body || doc.body.childElementCount === 0)) {
        setState('blocked');
        return;
      }
    } catch {
      /* cross-origin = loaded ok */
    }
    setState('loaded');
  };

  const StatusBadge = () => {
    if (state === 'loading')
      return (
        <Badge variant="secondary" className="gap-1">
          <Loader2 className="h-3 w-3 animate-spin" /> Loading
        </Badge>
      );
    if (state === 'loaded')
      return (
        <Badge className="gap-1 bg-green-600 hover:bg-green-600 text-white">
          <CheckCircle2 className="h-3 w-3" /> Loaded
        </Badge>
      );
    return (
      <Badge variant="destructive" className="gap-1">
        <AlertTriangle className="h-3 w-3" /> Blocked
      </Badge>
    );
  };

  return (
    <div className="container mx-auto p-3 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground flex items-center gap-2">
            <MessageCircleMore className="h-7 w-7" /> WhatsApp Web
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-sm text-muted-foreground">Embedded view of web.whatsapp.com</p>
            <StatusBadge />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowSteps((s) => !s)}
            className="gap-1.5"
          >
            <QrCode className="h-4 w-4" /> {showSteps ? 'Hide' : 'Show'} pairing steps
          </Button>
          <Button variant="outline" size="sm" onClick={reload} className="gap-1.5">
            <RefreshCw className="h-4 w-4" /> Reload
          </Button>
          <Button asChild size="sm" className="gap-1.5">
            <a href={WA_WEB_URL} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="h-4 w-4" /> Open in new tab
            </a>
          </Button>
        </div>
      </div>

      {showSteps && (
        <Card className="p-4 sm:p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Smartphone className="h-5 w-5 text-primary" />
            <h2 className="font-semibold">Link your phone via QR code</h2>
          </div>
          <ol className="text-sm space-y-1.5 list-decimal list-inside text-muted-foreground">
            <li>On your phone, open <strong>WhatsApp</strong>.</li>
            <li>
              Tap <strong>Menu</strong> (Android: ⋮) or <strong>Settings</strong> (iPhone), then{' '}
              <strong>Linked devices</strong>.
            </li>
            <li>Tap <strong>Link a device</strong> and unlock with your PIN/biometrics.</li>
            <li>Point your phone at the QR code shown in the frame below.</li>
            <li>Wait for chats to sync — the session stays active in this browser.</li>
          </ol>
          <p className="text-xs text-muted-foreground">
            Tip: tick <em>Stay signed in</em> on the QR screen to keep the session across reloads.
          </p>
        </Card>
      )}

      <Alert>
        <AlertTriangle className="h-4 w-4" />
        <AlertTitle>About embedding WhatsApp Web</AlertTitle>
        <AlertDescription>
          WhatsApp blocks being loaded inside other sites for security. If the frame below stays
          blank after {LOAD_TIMEOUT_MS / 1000}s it will be marked <strong>Blocked</strong> — use{' '}
          <strong>Open in new tab</strong> to scan the QR code in a real window.
        </AlertDescription>
      </Alert>

      <Card className="overflow-hidden h-[calc(100vh-360px)] min-h-[500px] relative">
        {state === 'loading' && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-background/95 p-6 text-center">
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <h3 className="font-semibold">Loading WhatsApp Web…</h3>
            <p className="text-sm text-muted-foreground max-w-md">
              Waiting for the QR code. This may take a few seconds.
            </p>
          </div>
        )}

        {state === 'blocked' && (
          <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-background/95 p-6 text-center">
            <AlertTriangle className="h-10 w-10 text-destructive" />
            <h3 className="font-semibold">WhatsApp Web refused to load in the frame</h3>
            <p className="text-sm text-muted-foreground max-w-md">
              This is a WhatsApp restriction (X-Frame-Options / Content-Security-Policy). Open it
              in a new tab to scan the QR and link your phone.
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={reload} className="gap-1.5">
                <RefreshCw className="h-4 w-4" /> Try again
              </Button>
              <Button asChild className="gap-1.5">
                <a href={WA_WEB_URL} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-4 w-4" /> Open WhatsApp Web
                </a>
              </Button>
            </div>
          </div>
        )}

        <iframe
          key={iframeKey}
          src={WA_WEB_URL}
          title="WhatsApp Web"
          className="w-full h-full border-0"
          allow="camera; microphone; clipboard-read; clipboard-write"
          onLoad={handleLoad}
          onError={() => setState('blocked')}
        />
      </Card>
    </div>
  );
}
