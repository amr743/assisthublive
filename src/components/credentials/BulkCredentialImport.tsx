import { useState, useCallback } from 'react';
import { Upload, FileSpreadsheet, CheckCircle, XCircle, AlertCircle, Download, Loader2 } from 'lucide-react';
import Papa from 'papaparse';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';

const VALID_ROLES = [
  'agent', 'senior_agent', 'coach', 'trainee', 'trainer',
  'team_leader', 'quality', 'operation_manager', 'business_line_manager',
  'realtime_analyst', 'reporting_team', 'lnd_management', 'admin'
];

interface ImportRow {
  employee_name: string;
  crm_name: string;
  role: string;
  gmail?: string;
  fiftyone_email?: string;
  position?: string;
  phone_number?: string;
  // Validation
  isValid: boolean;
  errors: string[];
  // Result
  status?: 'pending' | 'success' | 'error';
  message?: string;
  systemEmail?: string;
  tempPassword?: string;
}

function validateRow(row: Record<string, string>): ImportRow {
  const errors: string[] = [];

  const employeeName = row.employee_name?.trim() || '';
  const crmName = row.crm_name?.trim() || '';
  const role = row.role?.trim().toLowerCase() || '';
  const gmail = row.gmail?.trim() || '';
  const fiftyoneEmail = row.fiftyone_email?.trim() || '';
  const position = row.position?.trim() || '';
  const phoneNumber = row.phone_number?.trim() || '';

  // Required fields
  if (!employeeName) errors.push('Employee name is required');
  if (!crmName) errors.push('CRM name is required');
  if (!role) errors.push('Role is required');
  else if (!VALID_ROLES.includes(role)) {
    errors.push(`Invalid role. Must be one of: ${VALID_ROLES.join(', ')}`);
  }

  // Gmail validation
  if (gmail && !gmail.toLowerCase().endsWith('@gmail.com')) {
    errors.push('Gmail must be a @gmail.com address');
  }

  // 51talk email validation
  if (fiftyoneEmail && !fiftyoneEmail.toLowerCase().includes('@51talk')) {
    errors.push('51talk email must contain @51talk');
  }

  return {
    employee_name: employeeName,
    crm_name: crmName,
    role,
    gmail: gmail || undefined,
    fiftyone_email: fiftyoneEmail || undefined,
    position: position || undefined,
    phone_number: phoneNumber || undefined,
    isValid: errors.length === 0,
    errors,
    status: 'pending',
  };
}

export function BulkCredentialImport() {
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [importComplete, setImportComplete] = useState(false);

  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // Reset state
    setRows([]);
    setImportComplete(false);
    setProgress(0);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const parsedRows = results.data.map((row: any) => validateRow(row));
        setRows(parsedRows);
        toast.success(`Loaded ${parsedRows.length} rows from ${file.name}`);
      },
      error: (error) => {
        toast.error(`Failed to parse file: ${error.message}`);
      },
    });

    // Reset input
    event.target.value = '';
  }, []);

  const handleImport = async () => {
    const validRows = rows.filter(r => r.isValid);
    if (validRows.length === 0) {
      toast.error('No valid rows to import');
      return;
    }

    setIsProcessing(true);
    setProgress(0);

    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) {
      toast.error('Session expired. Please log in again.');
      setIsProcessing(false);
      return;
    }

    const updatedRows = [...rows];
    let successCount = 0;
    let errorCount = 0;

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      
      if (!row.isValid) {
        updatedRows[i] = { ...row, status: 'error', message: row.errors.join('; ') };
        errorCount++;
        continue;
      }

      try {
        const { data, error } = await supabase.functions.invoke('create-user-credentials', {
          body: {
            employeeName: row.employee_name,
            crmName: row.crm_name,
            role: row.role,
            gmail: row.gmail || null,
            fiftyoneEmail: row.fiftyone_email || null,
            position: row.position || null,
            phoneNumber: row.phone_number || null,
          },
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });

        if (error || !data?.success) {
          updatedRows[i] = {
            ...row,
            status: 'error',
            message: data?.message || error?.message || 'Failed to create',
          };
          errorCount++;
        } else {
          updatedRows[i] = {
            ...row,
            status: 'success',
            message: data.isReset ? 'Password reset' : 'Created',
            systemEmail: data.systemEmail,
            tempPassword: data.temporaryPassword,
          };
          successCount++;
        }
      } catch (err: any) {
        updatedRows[i] = {
          ...row,
          status: 'error',
          message: err.message || 'Unexpected error',
        };
        errorCount++;
      }

      setProgress(Math.round(((i + 1) / rows.length) * 100));
      setRows([...updatedRows]);

      // Small delay to avoid rate limits
      if (i < rows.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    setIsProcessing(false);
    setImportComplete(true);
    toast.success(`Import complete: ${successCount} created, ${errorCount} failed`);
  };

  const downloadTemplate = () => {
    const template = 'employee_name,crm_name,role,gmail,fiftyone_email,position,phone_number\nJohn Doe,EGLP-johndoe,agent,john@gmail.com,john@51talk.com,Customer Manager,+201234567890';
    const blob = new Blob([template], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'credentials_import_template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadResults = () => {
    const results = rows.map(r => ({
      employee_name: r.employee_name,
      crm_name: r.crm_name,
      role: r.role,
      system_email: r.systemEmail || '',
      temp_password: r.tempPassword || '',
      status: r.status,
      message: r.message || '',
    }));

    const csv = Papa.unparse(results);
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `credentials_import_results_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const validCount = rows.filter(r => r.isValid).length;
  const invalidCount = rows.length - validCount;
  const successCount = rows.filter(r => r.status === 'success').length;
  const errorCount = rows.filter(r => r.status === 'error').length;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5" />
          Bulk Credential Import
        </CardTitle>
        <CardDescription>
          Import multiple users from a CSV file. Each user will receive @assisthub.live credentials.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Upload Section */}
        <div className="flex items-center gap-4">
          <Button variant="outline" onClick={downloadTemplate}>
            <Download className="mr-2 h-4 w-4" />
            Download Template
          </Button>
          
          <div className="flex-1">
            <label htmlFor="csv-upload" className="cursor-pointer">
              <div className="flex items-center justify-center gap-2 border-2 border-dashed rounded-lg p-6 hover:border-primary transition-colors">
                <Upload className="h-5 w-5 text-muted-foreground" />
                <span className="text-muted-foreground">
                  Click to upload CSV file or drag and drop
                </span>
              </div>
              <input
                id="csv-upload"
                type="file"
                accept=".csv"
                className="hidden"
                onChange={handleFileUpload}
                disabled={isProcessing}
              />
            </label>
          </div>
        </div>

        {/* Progress */}
        {isProcessing && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span>Processing imports...</span>
              <span>{progress}%</span>
            </div>
            <Progress value={progress} />
          </div>
        )}

        {/* Summary */}
        {rows.length > 0 && (
          <div className="flex items-center gap-4">
            <Badge variant="outline">{rows.length} Total</Badge>
            <Badge variant="default" className="bg-green-500">{validCount} Valid</Badge>
            {invalidCount > 0 && (
              <Badge variant="destructive">{invalidCount} Invalid</Badge>
            )}
            {importComplete && (
              <>
                <Badge variant="default" className="bg-green-600">{successCount} Created</Badge>
                {errorCount > 0 && (
                  <Badge variant="destructive">{errorCount} Failed</Badge>
                )}
              </>
            )}
          </div>
        )}

        {/* Preview Table */}
        {rows.length > 0 && (
          <div className="border rounded-lg overflow-hidden">
            <div className="max-h-[400px] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Status</TableHead>
                    <TableHead>Employee Name</TableHead>
                    <TableHead>CRM Name</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Gmail</TableHead>
                    <TableHead>System Email</TableHead>
                    <TableHead>Message</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((row, index) => (
                    <TableRow key={index} className={!row.isValid ? 'bg-destructive/5' : ''}>
                      <TableCell>
                        {row.status === 'success' && <CheckCircle className="h-4 w-4 text-green-500" />}
                        {row.status === 'error' && <XCircle className="h-4 w-4 text-destructive" />}
                        {row.status === 'pending' && (
                          row.isValid ? (
                            <AlertCircle className="h-4 w-4 text-yellow-500" />
                          ) : (
                            <XCircle className="h-4 w-4 text-destructive" />
                          )
                        )}
                      </TableCell>
                      <TableCell className="font-medium">{row.employee_name}</TableCell>
                      <TableCell className="font-mono text-sm">{row.crm_name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{row.role}</Badge>
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {row.gmail || '-'}
                      </TableCell>
                      <TableCell className="font-mono text-sm text-primary">
                        {row.systemEmail || '-'}
                      </TableCell>
                      <TableCell className="text-sm">
                        {row.message || (row.errors.length > 0 ? row.errors[0] : 'Ready')}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>
        )}

        {/* Actions */}
        {rows.length > 0 && (
          <div className="flex items-center gap-4">
            {!importComplete && validCount > 0 && (
              <Button onClick={handleImport} disabled={isProcessing}>
                {isProcessing ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Processing...
                  </>
                ) : (
                  <>
                    <Upload className="mr-2 h-4 w-4" />
                    Import {validCount} Users
                  </>
                )}
              </Button>
            )}

            {importComplete && (
              <Button variant="outline" onClick={downloadResults}>
                <Download className="mr-2 h-4 w-4" />
                Download Results
              </Button>
            )}

            <Button
              variant="ghost"
              onClick={() => {
                setRows([]);
                setImportComplete(false);
              }}
              disabled={isProcessing}
            >
              Clear
            </Button>
          </div>
        )}

        {/* Help */}
        <Alert>
          <AlertCircle className="h-4 w-4" />
          <AlertDescription>
            <strong>CSV Format:</strong> employee_name, crm_name, role, gmail (optional), fiftyone_email (optional), position (optional), phone_number (optional).
            <br />
            <strong>Valid Roles:</strong> agent, senior_agent, coach, trainee, trainer, team_leader, quality, operation_manager, business_line_manager, realtime_analyst, reporting_team, lnd_management, admin
          </AlertDescription>
        </Alert>
      </CardContent>
    </Card>
  );
}
