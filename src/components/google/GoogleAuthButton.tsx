import { Button } from '@/components/ui/button';
import { useGoogleAuth } from '@/hooks/useGoogleAuth';
import { Loader2, LogIn, LogOut, RefreshCw, AlertCircle } from 'lucide-react';

export function GoogleAuthButton() {
  const { status, loading, initiateAuth, refreshToken, disconnect } = useGoogleAuth();

  if (loading) {
    return (
      <Button variant="outline" size="sm" disabled>
        <Loader2 className="h-4 w-4 animate-spin mr-2" />
        Checking...
      </Button>
    );
  }

  if (status.connected && status.expired) {
    return (
      <div className="flex gap-2">
        <Button variant="outline" size="sm" onClick={refreshToken}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh Token
        </Button>
        <Button variant="ghost" size="sm" onClick={disconnect}>
          <LogOut className="h-4 w-4" />
        </Button>
      </div>
    );
  }

  if (status.connected) {
    return (
      <Button variant="ghost" size="sm" onClick={disconnect}>
        <LogOut className="h-4 w-4 mr-2" />
        Disconnect Google
      </Button>
    );
  }

  return (
    <Button variant="default" size="sm" onClick={initiateAuth}>
      <LogIn className="h-4 w-4 mr-2" />
      Connect Google
    </Button>
  );
}
