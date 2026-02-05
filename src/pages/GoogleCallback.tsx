import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useGoogleAuth } from '@/hooks/useGoogleAuth';
import { Loader2 } from 'lucide-react';

export default function GoogleCallback() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { handleOAuthCallback } = useGoogleAuth();
  const [processing, setProcessing] = useState(true);

  useEffect(() => {
    const code = searchParams.get('code');
    const error = searchParams.get('error');

    if (error) {
      console.error('OAuth error:', error);
      navigate('/');
      return;
    }

    if (code) {
      handleOAuthCallback(code).then((redirectPath) => {
        navigate(redirectPath);
      });
    } else {
      navigate('/');
    }
  }, [searchParams, handleOAuthCallback, navigate]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <Loader2 className="h-8 w-8 animate-spin mx-auto mb-4 text-primary" />
        <h2 className="text-lg font-medium">Connecting to Google...</h2>
        <p className="text-sm text-muted-foreground mt-2">Please wait while we complete the connection.</p>
      </div>
    </div>
  );
}
