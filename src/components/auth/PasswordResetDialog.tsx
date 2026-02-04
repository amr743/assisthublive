import { useState } from 'react';
import { Lock, AlertTriangle, Check, ShieldCheck } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { z } from 'zod';
import { OTPVerificationStep } from './OTPVerificationStep';

const passwordSchema = z.object({
  newPassword: z.string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
    .regex(/[0-9]/, 'Password must contain at least one number')
    .regex(/[!@#$%^&*(),.?":{}|<>]/, 'Password must contain at least one special character'),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
});

interface PasswordResetDialogProps {
  open: boolean;
  onPasswordChanged: () => void;
  userEmail?: string;
}

type Step = 'otp-verification' | 'password-entry';

export function PasswordResetDialog({ open, onPasswordChanged, userEmail }: PasswordResetDialogProps) {
  const [step, setStep] = useState<Step>('otp-verification');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errors, setErrors] = useState<{ newPassword?: string; confirmPassword?: string }>({});

  const handleSendOTP = async (): Promise<{ success: boolean; error?: string }> => {
    try {
      // Get current session to ensure auth header is sent
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.access_token) {
        console.error('No active session for OTP send');
        return { success: false, error: 'Session expired. Please log in again.' };
      }

      const { data, error } = await supabase.functions.invoke('send-password-otp', {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      
      if (error) {
        console.error('Send OTP error:', error);
        // Try to extract error message from response body
        let errorMessage = error.message || 'Failed to send verification code';
        try {
          if (error.context?.body) {
            const body = JSON.parse(error.context.body);
            errorMessage = body.error || errorMessage;
          }
        } catch {
          // Ignore parse errors
        }
        
        // Check for specific edge function errors indicating service issues
        if (error.message?.includes('non-2xx') || error.message?.includes('500')) {
          errorMessage = 'Email service is temporarily unavailable. Please contact your administrator.';
        }
        
        return { success: false, error: errorMessage };
      }
      
      if (data?.success) {
        toast.success('Verification code sent to your email');
        return { success: true };
      } else {
        return { success: false, error: data?.error || 'Failed to send verification code' };
      }
    } catch (error: any) {
      console.error('Send OTP exception:', error);
      // Detect network or service errors
      if (error.message?.includes('Failed to fetch') || error.message?.includes('NetworkError')) {
        return { success: false, error: 'Network error. Please check your connection.' };
      }
      return { success: false, error: error.message || 'Failed to send verification code' };
    }
  };

  const handleVerifyOTP = async (otp: string): Promise<{ success: boolean; error?: string; remainingAttempts?: number }> => {
    try {
      // Get current session to ensure auth header is sent
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.access_token) {
        console.error('No active session for OTP verify');
        return { success: false, error: 'Session expired. Please log in again.' };
      }

      const { data, error } = await supabase.functions.invoke('verify-password-otp', {
        body: { otp },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });
      
      if (error) {
        console.error('Verify OTP error:', error);
        // Try to extract error message from response body
        let errorMessage = error.message || 'Verification failed';
        try {
          if (error.context?.body) {
            const body = JSON.parse(error.context.body);
            errorMessage = body.error || errorMessage;
          }
        } catch {
          // Ignore parse errors
        }
        return { success: false, error: errorMessage };
      }
      
      if (data?.success) {
        return { success: true };
      } else {
        return { 
          success: false, 
          error: data?.error || 'Verification failed',
          remainingAttempts: data?.remainingAttempts
        };
      }
    } catch (error: any) {
      console.error('Verify OTP exception:', error);
      return { success: false, error: error.message || 'Verification failed' };
    }
  };

  const handleOTPVerified = () => {
    toast.success('Identity verified! Please set your new password.');
    setStep('password-entry');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const validation = passwordSchema.safeParse({ newPassword, confirmPassword });
    
    if (!validation.success) {
      const fieldErrors: { newPassword?: string; confirmPassword?: string } = {};
      validation.error.errors.forEach((err) => {
        if (err.path[0] === 'newPassword') fieldErrors.newPassword = err.message;
        if (err.path[0] === 'confirmPassword') fieldErrors.confirmPassword = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setIsLoading(true);

    try {
      const { data, error } = await supabase.functions.invoke('update-user-password', {
        body: { newPassword },
      });

      if (error) throw error;

      if (data?.success) {
        toast.success('Password updated successfully!');
        onPasswordChanged();
      } else {
        toast.error(data?.message || 'Failed to update password');
      }
    } catch (error: any) {
      console.error('Password update error:', error);
      toast.error(error.message || 'Failed to update password');
    } finally {
      setIsLoading(false);
    }
  };

  // Password strength indicators
  const hasMinLength = newPassword.length >= 8;
  const hasUppercase = /[A-Z]/.test(newPassword);
  const hasLowercase = /[a-z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(newPassword);

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent className="sm:max-w-md" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {step === 'otp-verification' ? (
              <>
                <ShieldCheck className="h-5 w-5 text-primary" />
                Identity Verification Required
              </>
            ) : (
              <>
                <AlertTriangle className="h-5 w-5 text-amber-500" />
                Set Your New Password
              </>
            )}
          </DialogTitle>
          <DialogDescription>
            {step === 'otp-verification' 
              ? 'Verify your identity with a code sent to your Gmail address.'
              : 'Create a secure password that you\'ll remember. This password will not be visible to anyone.'
            }
          </DialogDescription>
        </DialogHeader>

        {step === 'otp-verification' ? (
          <OTPVerificationStep
            email={userEmail || ''}
            onSendOTP={handleSendOTP}
            onVerifyOTP={handleVerifyOTP}
            onVerified={handleOTPVerified}
          />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Alert className="bg-primary/10 border-primary/30">
              <ShieldCheck className="h-4 w-4 text-primary" />
              <AlertDescription className="text-sm">
                Identity verified! You can now set your new password.
              </AlertDescription>
            </Alert>

            <div className="space-y-2">
              <Label htmlFor="new-password">New Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="new-password"
                  type="password"
                  placeholder="Enter new password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="pl-10"
                  autoComplete="new-password"
                />
              </div>
              {errors.newPassword && (
                <p className="text-sm text-destructive">{errors.newPassword}</p>
              )}
            </div>

            {/* Password strength indicators */}
            <div className="space-y-1 text-xs">
              <p className="text-muted-foreground font-medium">Password requirements:</p>
              <div className="grid grid-cols-2 gap-1">
                <div className={`flex items-center gap-1 ${hasMinLength ? 'text-green-500' : 'text-muted-foreground'}`}>
                  <Check className={`h-3 w-3 ${hasMinLength ? 'opacity-100' : 'opacity-30'}`} />
                  <span>At least 8 characters</span>
                </div>
                <div className={`flex items-center gap-1 ${hasUppercase ? 'text-green-500' : 'text-muted-foreground'}`}>
                  <Check className={`h-3 w-3 ${hasUppercase ? 'opacity-100' : 'opacity-30'}`} />
                  <span>One uppercase letter</span>
                </div>
                <div className={`flex items-center gap-1 ${hasLowercase ? 'text-green-500' : 'text-muted-foreground'}`}>
                  <Check className={`h-3 w-3 ${hasLowercase ? 'opacity-100' : 'opacity-30'}`} />
                  <span>One lowercase letter</span>
                </div>
                <div className={`flex items-center gap-1 ${hasNumber ? 'text-green-500' : 'text-muted-foreground'}`}>
                  <Check className={`h-3 w-3 ${hasNumber ? 'opacity-100' : 'opacity-30'}`} />
                  <span>One number</span>
                </div>
                <div className={`flex items-center gap-1 col-span-2 ${hasSpecial ? 'text-green-500' : 'text-muted-foreground'}`}>
                  <Check className={`h-3 w-3 ${hasSpecial ? 'opacity-100' : 'opacity-30'}`} />
                  <span>One special character (!@#$%^&*...)</span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirm-password">Confirm Password</Label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="confirm-password"
                  type="password"
                  placeholder="Confirm new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="pl-10"
                  autoComplete="new-password"
                />
              </div>
              {errors.confirmPassword && (
                <p className="text-sm text-destructive">{errors.confirmPassword}</p>
              )}
            </div>

            <Button type="submit" className="w-full" disabled={isLoading}>
              {isLoading ? 'Updating...' : 'Set New Password'}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
