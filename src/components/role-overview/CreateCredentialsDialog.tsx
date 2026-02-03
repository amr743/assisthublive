import { useState } from 'react';
import { UserPlus, Mail, Phone, Key, Copy, Check } from 'lucide-react';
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

interface GeneratedCredentials {
  email: string;
  temporaryPassword: string;
  crmName: string;
}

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
  const [credentials, setCredentials] = useState<GeneratedCredentials | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  // Use controlled or internal state
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = isControlled ? (controlledOnOpenChange || (() => {})) : setInternalOpen;

  // Form state
  const [employeeName, setEmployeeName] = useState('');
  const [crmName, setCrmName] = useState('');
  const [position, setPosition] = useState('');
  const [role, setRole] = useState('');
  const [fiftyOneEmail, setFiftyOneEmail] = useState('');
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  const resetForm = () => {
    setEmployeeName('');
    setCrmName('');
    setPosition('');
    setRole('');
    setFiftyOneEmail('');
    setRecoveryEmail('');
    setPhoneNumber('');
    setCredentials(null);
  };

  const handleGenerateCredentials = async () => {
    if (!employeeName || !crmName || !role || !fiftyOneEmail) {
      toast.error('Please fill in all required fields');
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
        tokenPreview: session.access_token.substring(0, 20) + '...'
      });

      const { data, error } = await supabase.functions.invoke('create-user-credentials', {
        body: {
          employeeName,
          crmName,
          position,
          role,
          fiftyOneEmail,
          recoveryEmail,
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
        setCredentials({
          email: fiftyOneEmail,
          temporaryPassword: data.temporaryPassword,
          crmName: crmName,
        });
        toast.success('Credentials generated successfully!');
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

  const copyToClipboard = (text: string, field: string) => {
    navigator.clipboard.writeText(text);
    setCopied(field);
    setTimeout(() => setCopied(null), 2000);
    toast.success('Copied to clipboard');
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
            Fill in the employee details to generate login credentials
          </DialogDescription>
        </DialogHeader>

        {!credentials ? (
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
              <Label htmlFor="fiftyOneEmail">51Talk Email *</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="fiftyOneEmail"
                  type="email"
                  placeholder="name@51talk.com"
                  value={fiftyOneEmail}
                  onChange={(e) => setFiftyOneEmail(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="recoveryEmail">Recovery Email (Gmail recommended)</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="recoveryEmail"
                  type="email"
                  placeholder="name@gmail.com"
                  value={recoveryEmail}
                  onChange={(e) => setRecoveryEmail(e.target.value)}
                  className="pl-10"
                />
              </div>
              {recoveryEmail && !recoveryEmail.toLowerCase().endsWith('@gmail.com') && (
                <p className="text-xs text-amber-600">
                  We recommend using a Gmail account for identity verification and recovery.
                </p>
              )}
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
              {isLoading ? 'Generating...' : 'Generate Credentials'}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="bg-green-500/10 border border-green-500/30 rounded-lg p-4">
              <h4 className="font-semibold text-green-600 mb-3">Credentials Generated Successfully!</h4>
              
              <div className="space-y-3">
                <div className="flex items-center justify-between p-2 bg-background rounded border">
                  <div>
                    <p className="text-xs text-muted-foreground">Username (CRM Name)</p>
                    <p className="font-mono">{credentials.crmName}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyToClipboard(credentials.crmName, 'crm')}
                  >
                    {copied === 'crm' ? (
                      <Check className="h-4 w-4 text-green-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>

                <div className="flex items-center justify-between p-2 bg-background rounded border">
                  <div>
                    <p className="text-xs text-muted-foreground">Email</p>
                    <p className="font-mono">{credentials.email}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyToClipboard(credentials.email, 'email')}
                  >
                    {copied === 'email' ? (
                      <Check className="h-4 w-4 text-green-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>

                <div className="flex items-center justify-between p-2 bg-background rounded border">
                  <div>
                    <p className="text-xs text-muted-foreground">Temporary Password</p>
                    <p className="font-mono">{credentials.temporaryPassword}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copyToClipboard(credentials.temporaryPassword, 'password')}
                  >
                    {copied === 'password' ? (
                      <Check className="h-4 w-4 text-green-500" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>

              <p className="text-xs text-muted-foreground mt-3">
                The user will be prompted to change their password on first login.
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
