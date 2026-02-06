import { useState } from 'react';
import { UserPlus, Mail, Phone, Key, Check, Send, AlertTriangle, Copy, ExternalLink } from 'lucide-react';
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

interface CredentialResult {
  maskedEmail: string;
  systemEmail?: string;
  temporaryPassword?: string;
  crmName?: string;
  loginUrl?: string;
  emailSent?: boolean;
  isReset?: boolean;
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
  const [success, setSuccess] = useState<CredentialResult | null>(null);

  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : internalOpen;
  const setOpen = isControlled ? (controlledOnOpenChange || (() => {})) : setInternalOpen;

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

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied!`);
  };

  const copyAllCredentials = () => {
    if (!success) return;
    const instructions = `51Talk AssistHub Login Credentials
----------------------------------------
Login URL: ${success.loginUrl || 'https://assisthublive.lovable.app/auth'}
System Email: ${success.systemEmail || ''}
CRM Name: ${success.crmName || crmName}
Temporary Password: ${success.temporaryPassword || 'Check email'}

Instructions:
1. Go to the Login URL
2. Enter CRM Name and temporary password
3. Create a new permanent password on first login`;
    navigator.clipboard.writeText(instructions);
    toast.success('All credentials copied to clipboard!');
  };

  const handleGenerateCredentials = async () => {
    if (!employeeName || !crmName || !role) {
      toast.error('Please fill in all required fields (Name, CRM Name, Role)');
      return;
    }

    if (gmail && !gmail.toLowerCase().endsWith('@gmail.com')) {
      toast.error('Email must be a Gmail address (@gmail.com)');
      return;
    }

    setIsLoading(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      
      if (!session?.access_token) {
        toast.error('Session expired. Please log in again.');
        setIsLoading(false);
        return;
      }

      const { data, error } = await supabase.functions.invoke('create-user-credentials', {
        body: { employeeName, crmName, position, role, gmail, phoneNumber },
        headers: { Authorization: `Bearer ${session.access_token}` },
      });

      if (error) {
        let errorMessage = error.message || 'Failed to create credentials';
        try {
          if (error.context?.body) {
            const body = JSON.parse(error.context.body);
            errorMessage = body.message || errorMessage;
          }
        } catch { /* ignore parse errors */ }
        console.error('Edge function error:', error);
        toast.error(errorMessage);
        return;
      }

      if (data?.success) {
        setSuccess({
          maskedEmail: data.maskedEmail,
          systemEmail: data.systemEmail,
          temporaryPassword: data.temporaryPassword,
          crmName: data.crmName,
          loginUrl: data.loginUrl,
          emailSent: data.emailSent,
          isReset: data.isReset,
        });
        
        if (data.emailSent) {
          toast.success(data.isReset ? 'Password reset! Email sent.' : 'Credentials created & email sent!');
        } else {
          toast.warning('Credentials created but email was NOT sent. Share them manually below.');
        }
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
    <Dialog open={open} onOpenChange={(isOpen) => { setOpen(isOpen); if (!isOpen) resetForm(); }}>
      {triggerButton && (
        <DialogTrigger asChild>
          <Button>
            <UserPlus className="mr-2 h-4 w-4" />
            Create Credentials
          </Button>
        </DialogTrigger>
      )}
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create User Credentials</DialogTitle>
          <DialogDescription>
            Fill in the employee details. Login credentials will be generated with an @assisthub.live email.
          </DialogDescription>
        </DialogHeader>

        {!success ? (
          <CredentialForm
            employeeName={employeeName} setEmployeeName={setEmployeeName}
            crmName={crmName} setCrmName={setCrmName}
            position={position} setPosition={setPosition}
            role={role} setRole={setRole}
            gmail={gmail} setGmail={setGmail}
            phoneNumber={phoneNumber} setPhoneNumber={setPhoneNumber}
            isLoading={isLoading}
            onSubmit={handleGenerateCredentials}
          />
        ) : (
          <CredentialSuccessView
            result={success}
            fallbackCrmName={crmName}
            onCopy={copyToClipboard}
            onCopyAll={copyAllCredentials}
            onCreateAnother={resetForm}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ─── Form Sub-Component ─── */

interface CredentialFormProps {
  employeeName: string; setEmployeeName: (v: string) => void;
  crmName: string; setCrmName: (v: string) => void;
  position: string; setPosition: (v: string) => void;
  role: string; setRole: (v: string) => void;
  gmail: string; setGmail: (v: string) => void;
  phoneNumber: string; setPhoneNumber: (v: string) => void;
  isLoading: boolean;
  onSubmit: () => void;
}

function CredentialForm({
  employeeName, setEmployeeName, crmName, setCrmName,
  position, setPosition, role, setRole,
  gmail, setGmail, phoneNumber, setPhoneNumber,
  isLoading, onSubmit,
}: CredentialFormProps) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="employeeName">Employee Name *</Label>
          <Input id="employeeName" placeholder="Full name" value={employeeName} onChange={(e) => setEmployeeName(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="crmName">CRM Name (Username) *</Label>
          <Input id="crmName" placeholder="e.g. EGLP-john.doe" value={crmName} onChange={(e) => setCrmName(e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="position">Position</Label>
          <Input id="position" placeholder="Job title" value={position} onChange={(e) => setPosition(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="role">Access Level *</Label>
          <Select value={role} onValueChange={setRole}>
            <SelectTrigger><SelectValue placeholder="Select role" /></SelectTrigger>
            <SelectContent>
              {ROLES.map((r) => (
                <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="gmail">Personal Gmail (for notifications)</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input id="gmail" type="email" placeholder="name@gmail.com (optional)" value={gmail} onChange={(e) => setGmail(e.target.value)} className="pl-10" />
        </div>
        {gmail && !gmail.toLowerCase().endsWith('@gmail.com') && (
          <p className="text-xs text-destructive">Email must be a Gmail address (@gmail.com)</p>
        )}
        <p className="text-xs text-muted-foreground">
          If provided, welcome email with credentials will be sent here. Otherwise, share credentials manually.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="phoneNumber">Phone Number</Label>
        <div className="relative">
          <Phone className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input id="phoneNumber" type="tel" placeholder="+20..." value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} className="pl-10" />
        </div>
      </div>

      <Button onClick={onSubmit} className="w-full" disabled={isLoading}>
        <Key className="mr-2 h-4 w-4" />
        {isLoading ? 'Creating & Sending...' : 'Generate & Send Credentials'}
      </Button>
    </div>
  );
}

/* ─── Success / Fallback Sub-Component ─── */

interface CredentialSuccessViewProps {
  result: CredentialResult;
  fallbackCrmName: string;
  onCopy: (text: string, label: string) => void;
  onCopyAll: () => void;
  onCreateAnother: () => void;
}

function CredentialSuccessView({ result, fallbackCrmName, onCopy, onCopyAll, onCreateAnother }: CredentialSuccessViewProps) {
  const displayCrmName = result.crmName || fallbackCrmName;

  return (
    <div className="space-y-4">
      {/* Email delivery status banner */}
      {result.emailSent ? (
        <div className="flex items-center gap-3 rounded-lg border border-green-500/30 bg-green-500/10 p-3">
          <Send className="h-5 w-5 text-green-600 shrink-0" />
          <div>
            <p className="text-sm font-medium text-green-700">Email delivered to {result.maskedEmail}</p>
            <p className="text-xs text-green-600/80">The user has received their login credentials via email.</p>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0" />
          <div>
            <p className="text-sm font-medium text-amber-700">Email not sent — share credentials manually</p>
            <p className="text-xs text-amber-600/80">
              Copy the credentials below and send them to the employee securely.
            </p>
          </div>
        </div>
      )}

      {/* Credentials card */}
      <div className="rounded-xl border bg-card p-5 space-y-3">
        <div className="flex items-center gap-2 mb-3">
          <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
            <Check className="h-4 w-4 text-primary" />
          </div>
          <h4 className="font-semibold text-card-foreground">
            {result.isReset ? 'Password Reset Complete' : 'Credentials Created'}
          </h4>
        </div>

        {/* System Email */}
        {result.systemEmail && (
          <CredentialRow label="System Email" value={result.systemEmail} onCopy={() => onCopy(result.systemEmail!, 'System Email')} />
        )}

        {/* CRM Name */}
        <CredentialRow label="CRM Name (Username)" value={displayCrmName} onCopy={() => onCopy(displayCrmName, 'CRM Name')} />

        {/* Temporary Password */}
        {result.temporaryPassword && (
          <CredentialRow label="Temporary Password" value={result.temporaryPassword} onCopy={() => onCopy(result.temporaryPassword!, 'Password')} highlight />
        )}

        {/* Login URL */}
        <CredentialRow
          label="Login URL"
          value={result.loginUrl || 'https://assisthublive.lovable.app/auth'}
          onCopy={() => onCopy(result.loginUrl || 'https://assisthublive.lovable.app/auth', 'URL')}
        />
      </div>

      {/* Action buttons */}
      <div className="flex flex-col gap-2">
        <Button variant="outline" className="w-full" onClick={onCopyAll}>
          <Copy className="mr-2 h-4 w-4" />
          Copy All Instructions
        </Button>
        <Button variant="secondary" onClick={onCreateAnother} className="w-full">
          <UserPlus className="mr-2 h-4 w-4" />
          Create Another User
        </Button>
      </div>
    </div>
  );
}

/* ─── Credential Row ─── */

function CredentialRow({
  label, value, onCopy, highlight = false
}: { label: string; value: string; onCopy: () => void; highlight?: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-lg border bg-background p-3">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <code className={`font-mono text-sm font-semibold break-all ${highlight ? 'text-destructive' : 'text-foreground'}`}>
          {value}
        </code>
      </div>
      <Button variant="ghost" size="sm" className="shrink-0 ml-2" onClick={onCopy}>
        <Copy className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
