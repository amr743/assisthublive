import { Button } from '@/components/ui/button';
import { useMicrosoftAuth } from '@/hooks/useMicrosoftAuth';
import { Loader2, Link, Unlink } from 'lucide-react';

interface MicrosoftAuthButtonProps {
  variant?: 'default' | 'outline' | 'ghost';
  size?: 'default' | 'sm' | 'lg';
  className?: string;
}

export function MicrosoftAuthButton({ 
  variant = 'outline', 
  size = 'default',
  className 
}: MicrosoftAuthButtonProps) {
  const { status, loading, initiateAuth, disconnect } = useMicrosoftAuth();

  if (loading) {
    return (
      <Button variant={variant} size={size} disabled className={className}>
        <Loader2 className="h-4 w-4 animate-spin mr-2" />
        Checking...
      </Button>
    );
  }

  if (status.connected && !status.expired) {
    return (
      <Button 
        variant="destructive" 
        size={size} 
        onClick={disconnect}
        className={className}
      >
        <Unlink className="h-4 w-4 mr-2" />
        Disconnect Microsoft 365
      </Button>
    );
  }

  return (
    <Button 
      variant={variant} 
      size={size} 
      onClick={initiateAuth}
      className={className}
    >
      <Link className="h-4 w-4 mr-2" />
      {status.expired ? 'Reconnect Microsoft 365' : 'Connect Microsoft 365'}
    </Button>
  );
}
