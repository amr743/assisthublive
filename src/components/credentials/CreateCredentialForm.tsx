import { useState } from 'react';
import { UserPlus, Mail, Phone, Key, Check, Copy, User, Briefcase, AtSign, Building } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Alert, AlertDescription } from '@/components/ui/alert';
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

const SYSTEM_DOMAIN = '@assisthub.live';
const LOGIN_URL = 'https://assisthublive.lovable.app/auth';

// Generate system email from CRM name
function generateSystemEmail(crmName: string): string {
  const prefixPattern = /^[A-Z]{2,4}-/i;
  const username = crmName.replace(prefixPattern, '').toLowerCase();
  const sanitized = username
    .replace(/[^a-z0-9.-]/g, '')
    .replace(/\.+/g, '.')
    .replace(/^\.+|\.+$/g, '');
  return `${sanitized}${SYSTEM_DOMAIN}`;
}

interface SuccessData {
  systemEmail: string;
  crmName: string;
  temporaryPassword: string;
  loginUrl: string;
  emailSent: boolean;
}

export function CreateCredentialForm() {
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState<SuccessData | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Form state
  const [employeeName, setEmployeeName] = useState('');
  const [crmName, setCrmName] = useState('');
  const [position, setPosition] = useState('');
  const [role, setRole] = useState('');
  const [gmail, setGmail] = useState('');
  const [fiftyoneEmail, setFiftyoneEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');

  // Preview email
  const previewEmail = crmName ? generateSystemEmail(crmName) : '';

  const resetForm = () => {
    setEmployeeName('');
    setCrmName('');
    setPosition('');
    setRole('');
    setGmail('');
    setFiftyoneEmail('');
    setPhoneNumber('');
    setSuccess(null);
  };

  const handleCopy = async (text: string, field: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(field);
      toast.success(`${field} copied!`);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  const handleCreateCredentials = async () => {
    if (!employeeName || !crmName || !role) {
      toast.error('Please fill in all required fields');
      return;
    }

    // Validate Gmail if provided
    if (gmail && !gmail.toLowerCase().endsWith('@gmail.com')) {
      toast.error('Personal email must be a Gmail address (@gmail.com)');
      return;
    }

    // Validate 51talk email if provided
    if (fiftyoneEmail && !fiftyoneEmail.toLowerCase().includes('@51talk')) {
      toast.error('51Talk email must contain @51talk');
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
        body: {
          employeeName: employeeName.trim(),
          crmName: crmName.trim(),
          position: position.trim(),
          role,
          gmail: gmail?.trim() || null,
          fiftyoneEmail: fiftyoneEmail?.trim() || null,
          phoneNumber: phoneNumber?.trim() || null,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      });

      if (error) {
        let errorMessage = error.message || 'Failed to create credentials';
        try {
          if (error.context?.body) {
            const body = JSON.parse(error.context.body);
            errorMessage = body.message || errorMessage;
          }
        } catch {
          // Ignore parse errors
        }
        toast.error(errorMessage);
        return;
      }

      if (data?.success) {
        setSuccess({
          systemEmail: data.systemEmail,
          crmName: data.crmName,
          temporaryPassword: data.temporaryPassword,
          loginUrl: data.loginUrl || LOGIN_URL,
          emailSent: data.emailSent
        });
        toast.success(data.message || 'Credentials created successfully!');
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

  if (success) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-green-600">
            <Check className="h-5 w-5" />
            Credentials Created Successfully
          </CardTitle>
          <CardDescription>
            Copy these credentials and share them securely with the user.
            The user will be required to change their password on first login.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* System Email */}
          <div className="space-y-2">
            <Label className="text-muted-foreground">System Email (Login)</Label>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-muted px-3 py-2 rounded font-mono text-sm">
                {success.systemEmail}
              </code>
              <Button
                variant="outline"
                size="icon"
                onClick={() => handleCopy(success.systemEmail, 'System Email')}
              >
                {copiedField === 'System Email' ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          {/* CRM Name */}
          <div className="space-y-2">
            <Label className="text-muted-foreground">CRM Name (Username)</Label>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-muted px-3 py-2 rounded font-mono text-sm font-bold">
                {success.crmName}
              </code>
              <Button
                variant="outline"
                size="icon"
                onClick={() => handleCopy(success.crmName, 'CRM Name')}
              >
                {copiedField === 'CRM Name' ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          {/* Temporary Password */}
          <div className="space-y-2">
            <Label className="text-muted-foreground">Temporary Password</Label>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-destructive/10 text-destructive px-3 py-2 rounded font-mono text-sm font-bold">
                {success.temporaryPassword}
              </code>
              <Button
                variant="outline"
                size="icon"
                onClick={() => handleCopy(success.temporaryPassword, 'Password')}
              >
                {copiedField === 'Password' ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          {/* Login URL */}
          <div className="space-y-2">
            <Label className="text-muted-foreground">Login URL</Label>
            <div className="flex items-center gap-2">
              <code className="flex-1 bg-muted px-3 py-2 rounded font-mono text-sm text-primary">
                {success.loginUrl}
              </code>
              <Button
                variant="outline"
                size="icon"
                onClick={() => handleCopy(success.loginUrl, 'Login URL')}
              >
                {copiedField === 'Login URL' ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          {/* Copy All */}
          <Button
            variant="default"
            className="w-full"
            onClick={() => {
              const allCredentials = `AssistHub Login Credentials
========================================
Login URL: ${success.loginUrl}
System Email: ${success.systemEmail}
CRM Name (Username): ${success.crmName}
Temporary Password: ${success.temporaryPassword}

IMPORTANT: You will be required to change your password on first login.

Password Requirements:
- At least 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number
- At least one special character (!@#$%^&*)

Instructions:
1. Go to the Login URL
2. Enter CRM Name and temporary password
3. Change your password when prompted
4. Access the dashboard`;
              handleCopy(allCredentials, 'All Credentials');
            }}
          >
            <Key className="mr-2 h-4 w-4" />
            Copy All Credentials
          </Button>

          {success.emailSent && (
            <Alert>
              <Mail className="h-4 w-4" />
              <AlertDescription>
                Welcome email with credentials has been sent to the user's personal Gmail.
              </AlertDescription>
            </Alert>
          )}

          <Alert className="bg-yellow-50 border-yellow-200">
            <AlertDescription className="text-yellow-800">
              <strong>First Login:</strong> The user will be required to change their temporary password when they first log in.
            </AlertDescription>
          </Alert>

          <Button variant="outline" className="w-full" onClick={resetForm}>
            Create Another User
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserPlus className="h-5 w-5" />
          Create User Credentials
        </CardTitle>
        <CardDescription>
          Create a new user account with @assisthub.live credentials.
          System email is auto-generated from CRM name.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Employee Name & CRM Name */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="employeeName">
              <User className="inline h-4 w-4 mr-1" />
              Employee Name *
            </Label>
            <Input
              id="employeeName"
              placeholder="Full name"
              value={employeeName}
              onChange={(e) => setEmployeeName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="crmName">
              <AtSign className="inline h-4 w-4 mr-1" />
              CRM Name (Username) *
            </Label>
            <Input
              id="crmName"
              placeholder="e.g. EGLP-johndoe"
              value={crmName}
              onChange={(e) => setCrmName(e.target.value)}
            />
          </div>
        </div>

        {/* System Email Preview */}
        {previewEmail && (
          <Alert>
            <Mail className="h-4 w-4" />
            <AlertDescription>
              <strong>System Email (Login):</strong>{' '}
              <code className="font-mono bg-muted px-1 rounded">{previewEmail}</code>
            </AlertDescription>
          </Alert>
        )}

        {/* Position & Role */}
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="position">
              <Briefcase className="inline h-4 w-4 mr-1" />
              Position
            </Label>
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

        {/* Personal Gmail (Optional) */}
        <div className="space-y-2">
          <Label htmlFor="gmail">
            <Mail className="inline h-4 w-4 mr-1" />
            Personal Gmail (Optional)
          </Label>
          <Input
            id="gmail"
            type="email"
            placeholder="name@gmail.com (for welcome email & notifications)"
            value={gmail}
            onChange={(e) => setGmail(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            If provided, welcome credentials will be sent to this address. Not used for login.
          </p>
        </div>

        {/* 51Talk Email (Optional) */}
        <div className="space-y-2">
          <Label htmlFor="fiftyoneEmail">
            <Building className="inline h-4 w-4 mr-1" />
            51Talk Email (Optional)
          </Label>
          <Input
            id="fiftyoneEmail"
            type="email"
            placeholder="name@51talk.com (for reference)"
            value={fiftyoneEmail}
            onChange={(e) => setFiftyoneEmail(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Legacy 51Talk email address preserved for reference purposes.
          </p>
        </div>

        {/* Phone Number (Optional) */}
        <div className="space-y-2">
          <Label htmlFor="phoneNumber">
            <Phone className="inline h-4 w-4 mr-1" />
            Phone Number (Optional)
          </Label>
          <Input
            id="phoneNumber"
            type="tel"
            placeholder="+20..."
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
          />
        </div>

        {/* Submit Button */}
        <Button
          onClick={handleCreateCredentials}
          className="w-full"
          disabled={isLoading || !employeeName || !crmName || !role}
        >
          <Key className="mr-2 h-4 w-4" />
          {isLoading ? 'Creating Credentials...' : 'Generate Credentials'}
        </Button>
      </CardContent>
    </Card>
  );
}
