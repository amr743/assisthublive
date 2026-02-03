import { useState, useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { PasswordResetDialog } from '@/components/auth/PasswordResetDialog';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { isLoading, isAuthenticated, profile, getDefaultRoute, role } = useAuth();
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const hasRedirected = useRef(false);

  // Check if user needs to reset password
  useEffect(() => {
    if (profile?.must_reset_password) {
      setShowPasswordReset(true);
    }
  }, [profile?.must_reset_password]);

  // Role-based redirect on first login (when coming from /auth)
  useEffect(() => {
    if (!isLoading && isAuthenticated && profile && !profile.must_reset_password && !hasRedirected.current) {
      const defaultRoute = getDefaultRoute();
      // Only redirect if we're at root and role has a different default route
      if (location.pathname === '/' && defaultRoute !== '/') {
        hasRedirected.current = true;
        navigate(defaultRoute, { replace: true });
      }
    }
  }, [isLoading, isAuthenticated, profile, role, getDefaultRoute, location.pathname, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }

  // Show password reset dialog with OTP verification if needed
  if (showPasswordReset) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <PasswordResetDialog 
          open={showPasswordReset}
          userEmail={profile?.fiftyone_email || profile?.email || ''}
          onPasswordChanged={() => {
            setShowPasswordReset(false);
            // Force refresh the page to get updated profile
            window.location.reload();
          }}
        />
      </div>
    );
  }

  return <>{children}</>;
}
