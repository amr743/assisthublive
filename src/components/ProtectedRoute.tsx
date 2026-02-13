import { useState, useEffect, useRef } from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, AppRole } from '@/contexts/AuthContext';
import { PasswordChangeDialog } from '@/components/auth/PasswordChangeDialog';
import { canAccessByRole, resolveAccessibleRoute } from '@/lib/accessControl';

interface ProtectedRouteProps {
  children: React.ReactNode;
  requiredRoles?: AppRole[];
}

export function ProtectedRoute({ children, requiredRoles }: ProtectedRouteProps) {
  const { isLoading, isAuthenticated, profile, getDefaultRoute, role } = useAuth();
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const hasRedirected = useRef(false);

  useEffect(() => {
    if (profile?.must_reset_password) {
      setShowPasswordReset(true);
    }
  }, [profile?.must_reset_password]);

  useEffect(() => {
    if (!isLoading && isAuthenticated && profile && !profile.must_reset_password && !hasRedirected.current) {
      const preferredRoute = getDefaultRoute();
      const safeRoute = resolveAccessibleRoute(role, preferredRoute);

      if (location.pathname === '/' && safeRoute !== '/') {
        hasRedirected.current = true;
        navigate(safeRoute, { replace: true });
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

  if (requiredRoles && !canAccessByRole(role, requiredRoles)) {
    return <Navigate to={resolveAccessibleRoute(role, getDefaultRoute())} replace />;
  }

  if (showPasswordReset) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <PasswordChangeDialog
          open={showPasswordReset}
          userName={profile?.name}
          onSuccess={() => {
            setShowPasswordReset(false);
            window.location.reload();
          }}
        />
      </div>
    );
  }

  return <>{children}</>;
}
