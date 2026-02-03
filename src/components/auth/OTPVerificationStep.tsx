import { useState, useEffect } from 'react';
import { Mail, RefreshCw, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface OTPVerificationStepProps {
  email: string;
  onSendOTP: () => Promise<{ success: boolean; error?: string }>;
  onVerifyOTP: (otp: string) => Promise<{ success: boolean; error?: string; remainingAttempts?: number }>;
  onVerified: () => void;
}

export function OTPVerificationStep({ 
  email, 
  onSendOTP, 
  onVerifyOTP, 
  onVerified 
}: OTPVerificationStepProps) {
  const [step, setStep] = useState<'request' | 'verify'>('request');
  const [otp, setOtp] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState(0);
  const [remainingAttempts, setRemainingAttempts] = useState(3);

  // Countdown timer for resend
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleSendOTP = async () => {
    setIsSending(true);
    setError(null);
    
    try {
      const result = await onSendOTP();
      if (result.success) {
        setStep('verify');
        setCountdown(60); // 60 second cooldown
        setRemainingAttempts(3);
      } else {
        setError(result.error || 'Failed to send verification code');
      }
    } catch (err) {
      setError('Failed to send verification code');
    } finally {
      setIsSending(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (otp.length !== 6) {
      setError('Please enter a 6-digit code');
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await onVerifyOTP(otp);
      if (result.success) {
        onVerified();
      } else {
        setError(result.error || 'Verification failed');
        if (result.remainingAttempts !== undefined) {
          setRemainingAttempts(result.remainingAttempts);
        }
        setOtp('');
      }
    } catch (err) {
      setError('Verification failed');
      setOtp('');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    setOtp('');
    await handleSendOTP();
  };

  // Mask email for display
  const maskedEmail = email ? 
    email.split('@')[0].substring(0, 2) + '****@' + email.split('@')[1] : 
    '****@51talk.com';

  if (step === 'request') {
    return (
      <div className="space-y-4">
        <Alert className="bg-primary/10 border-primary/30">
          <Mail className="h-4 w-4 text-primary" />
          <AlertDescription className="text-sm">
            To verify your identity, we'll send a one-time verification code to your 51talk email address.
          </AlertDescription>
        </Alert>

        <div className="text-center space-y-2">
          <p className="text-sm text-muted-foreground">Verification code will be sent to:</p>
          <p className="font-medium text-lg">{maskedEmail}</p>
        </div>

        <Button 
          onClick={handleSendOTP} 
          className="w-full" 
          disabled={isSending}
        >
          {isSending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <Mail className="mr-2 h-4 w-4" />
              Send Verification Code
            </>
          )}
        </Button>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="text-center space-y-2">
        <p className="text-sm text-muted-foreground">Enter the 6-digit code sent to:</p>
        <p className="font-medium">{maskedEmail}</p>
      </div>

      <div className="flex justify-center">
        <InputOTP
          value={otp}
          onChange={setOtp}
          maxLength={6}
          disabled={isLoading}
        >
          <InputOTPGroup>
            <InputOTPSlot index={0} />
            <InputOTPSlot index={1} />
            <InputOTPSlot index={2} />
            <InputOTPSlot index={3} />
            <InputOTPSlot index={4} />
            <InputOTPSlot index={5} />
          </InputOTPGroup>
        </InputOTP>
      </div>

      {remainingAttempts < 3 && (
        <p className="text-center text-sm text-muted-foreground">
          {remainingAttempts} attempt{remainingAttempts !== 1 ? 's' : ''} remaining
        </p>
      )}

      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Button 
        onClick={handleVerifyOTP} 
        className="w-full" 
        disabled={isLoading || otp.length !== 6}
      >
        {isLoading ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Verifying...
          </>
        ) : (
          'Verify Code'
        )}
      </Button>

      <div className="text-center">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleResend}
          disabled={countdown > 0 || isSending}
          className="text-sm"
        >
          {countdown > 0 ? (
            `Resend code in ${countdown}s`
          ) : isSending ? (
            <><Loader2 className="mr-1 h-3 w-3 animate-spin" /> Sending...</>
          ) : (
            <><RefreshCw className="mr-1 h-3 w-3" /> Resend code</>
          )}
        </Button>
      </div>
    </div>
  );
}
