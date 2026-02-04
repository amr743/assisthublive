import { useState } from 'react';
import { UserPlus, Mail, Phone, Key, Check, Send } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

const ROLES = [
  { value: 'agent', label: 'Agent' },
  { value: 'senior_agent', label: 'Senior Agent' },
  { value: 'coach', label: 'Coach' },
  { value: 'trainee', label: 'Trainee' },
  { value: 'trainer', label: 'Trainer' },
  { value: 'team_leader', label: 'Team Leader' },
  { value: 'quality', label: 'Quality Analyst' },
  { value: 'operation_manager', label: 'Operation Manager' },
  { value: 'business_line_manager', label: 'Business Line Manager' },
  { value: 'realtime_analyst', label: 'Real-time Analyst' },
  { value: 'reporting_team', label: 'Reporting Team' },
  { value: 'lnd_management', label: 'L&D Management' },
  { value: 'admin', label: 'Admin' },
];

interface CreateCredentialsDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  onSuccess?: () => void;
  triggerButton?: boolean;
}

export function CreateCredentialsDialog({ 
  open: controlledOpen, 
  onOpenChange: controlledOnOpenChange,
  onSuccess,
  triggerButton = true 
}: CreateCredentialsDialogProps = {}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState<{ 
    maskedEmail: string; 
    temporaryPassword?: string;
    crmName?: string;
    loginUrl?: string;
  } | null>(null);

  // Use controlled or internal state
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = isControlled ? (controlledOnOpenChange || (() => {})) : setInternalOpen;

  // Form state
  const [employeeName, setEmployeeName] = useState('');
  const [crmName, setCrmName] = useState('');
  const [position, setPosition] = useState('');
  const [role, setRole] = useState('');
  const [gmail, setGmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  const resetForm = () => {
    setEmployeeName('');
    setCrmName('');
    setPosition('');
    setRole('');
    setGmail('');
    setPhoneNumber('');
    setSuccess(null);
  };

  const handleGenerateCredentials = async () => {
    if (!employeeName || !crmName || !role || !gmail) {
      toast.error('Please fill in all required fields');
      return;
    }

    // Validate Gmail domain
    if (!gmail.toLowerCase().endsWith('@gmail.com')) {
      toast.error('Email must be a Gmail address (@gmail.com)');
      return;
    }

    setIsLoading(true);

    try {
      // Get current session to verify auth state
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.access_token) {
        toast.error('Session expired. Please log in again.');
        setIsLoading(false);
        return;
      }

      console.log('Invoking create-user-credentials:', { 
        hasAccessToken: !!session.access_token,
        userId: session.user?.id,
      });

      const { data, error } = await supabase.functions.invoke('create-user-credentials', {
        body: {
          employeeName,
          crmName,
          position,
          role,
          gmail,
          phoneNumber,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      console.log('Edge function response:', { data, error });

      if (error) {
        // Parse error response if it's JSON
        let errorMessage = error.message || 'Failed to create credentials';
        try {
          if (error.context?.body) {
            const body = JSON.parse(error.context.body);
            errorMessage = body.message || errorMessage;
          }
        } catch {
          // Ignore parse errors
        }
        console.error('Edge function error:', error);
        toast.error(errorMessage);
        return;
      }

      if (data?.success) {
        setSuccess({ 
          maskedEmail: data.maskedEmail,
          temporaryPassword: data.temporaryPassword,
          crmName: data.crmName,
          loginUrl: data.loginUrl
        });
        toast.success(data.message || 'Credentials generated and sent!');
        onSuccess?.();
      } else {
        toast.error(data?.message || 'Failed to generate credentials');
      }
    } catch (error: any) {
      console.error('Error creating credentials:', error);
      toast.error(error.message || 'Failed to create credentials');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => {
      setOpen(isOpen);
      if (!isOpen) resetForm();
    }}>
      {triggerButton && (
        <DialogTrigger asChild>
          <Button>
            <UserPlus className="mr-2 h-4 w-4" />
            Create Credentials
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create User Credentials</DialogTitle>
          <DialogDescription>
            Fill in the employee details. Login credentials will be sent to their Gmail.
          </DialogDescription>
        </DialogHeader>

        {!success ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="employeeName">Employee Name *</Label>
                <Input
                  id="employeeName"
                  placeholder="Full name"
                  value={employeeName}
                  onChange={(e) => setEmployeeName(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="crmName">CRM Name (Username) *</Label>
                <Input
                  id="crmName"
                  placeholder="e.g. john.doe"
                  value={crmName}
                  onChange={(e) => setCrmName(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="position">Position</Label>
                <Input
                  id="position"
                  placeholder="Job title"
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="role">Access Level *</Label>
                <Select value={role} onValueChange={setRole}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLES.map((r) => (
                      <SelectItem key={r.value} value={r.value}>
                        {r.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="gmail">Gmail Address *</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="gmail"
                  type="email"
                  placeholder="name@gmail.com"
                  value={gmail}
                  onChange={(e) => setGmail(e.target.value)}
                  className="pl-10"
                />
              </div>
              {gmail && !gmail.toLowerCase().endsWith('@gmail.com') && (
                <p className="text-xs text-destructive">
                  Email must be a Gmail address (@gmail.com)
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Login credentials and OTP verification codes will be sent to this address.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="phoneNumber">Phone Number</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="phoneNumber"
                  type="tel"
                  placeholder="+20..."
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <Button
              onClick={handleGenerateCredentials}
              className="w-full"
              disabled={isLoading}
            >
              <Key className="mr-2 h-4 w-4" />
              {isLoading ? 'Creating & Sending...' : 'Generate & Send Credentials'}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-6">
              <div className="mx-auto w-12 h-12 bg-green-500/20 rounded-full flex items-center justify-center mb-4">
                <Check className="h-6 w-6 text-green-600" />
              </div>
              <h4 className="font-semibold text-green-600 mb-2 text-center">Credentials Created!</h4>
              
              {/* Credentials Display */}
              <div className="space-y-3 mt-4">
                <div className="bg-background rounded-lg p-3 border">
                  <p className="text-xs text-muted-foreground mb-1">CRM Name (Username)</p>
                  <div className="flex items-center justify-between">
                    <code className="font-mono font-bold">{success.crmName || crmName}</code>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(success.crmName || crmName);
                        toast.success('CRM Name copied!');
                      }}
                    >
                      Copy
                    </Button>
                  </div>
                </div>
                
                {success.temporaryPassword && (
                  <div className="bg-background rounded-lg p-3 border">
                    <p className="text-xs text-muted-foreground mb-1">Temporary Password</p>
                    <div className="flex items-center justify-between">
                      <code className="font-mono font-bold text-destructive">{success.temporaryPassword}</code>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          navigator.clipboard.writeText(success.temporaryPassword!);
                          toast.success('Password copied!');
                        }}
                      >
                        Copy
                      </Button>
                    </div>
                  </div>
                )}
                
                <div className="bg-background rounded-lg p-3 border">
                  <p className="text-xs text-muted-foreground mb-1">Login URL</p>
                  <div className="flex items-center justify-between">
                    <code className="font-mono text-sm text-primary">{success.loginUrl || 'assisthubvo.lovable.app/auth'}</code>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        navigator.clipboard.writeText(success.loginUrl || 'https://assisthubvo.lovable.app/auth');
                        toast.success('URL copied!');
                      }}
                    >
                      Copy
                    </Button>
                  </div>
                </div>
              </div>

              {/* Copy All Button */}
              <Button
                variant="outline"
                className="w-full mt-4"
                onClick={() => {
                  const instructions = `51Talk AssistHub Login Credentials
----------------------------------------
Login URL: ${success.loginUrl || 'https://assisthubvo.lovable.app/auth'}
CRM Name: ${success.crmName || crmName}
Temporary Password: ${success.temporaryPassword || 'Check email'}

Instructions:
1. Go to the Login URL
2. Enter CRM Name and temporary password
3. Create a new permanent password on first login`;
                  navigator.clipboard.writeText(instructions);
                  toast.success('All credentials copied to clipboard!');
                }}
              >
                <Key className="mr-2 h-4 w-4" />
                Copy All Instructions
              </Button>

              <p className="text-xs text-muted-foreground mt-4 text-center">
                Email also sent to: {success.maskedEmail}
              </p>
            </div>

            <Button
              variant="outline"
              onClick={() => {
                resetForm();
              }}
              className="w-full"
            >
              Create Another User
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
