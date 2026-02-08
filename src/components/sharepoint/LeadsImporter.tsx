import { useState, useCallback } from 'react';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, Users, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import Papa from 'papaparse';

interface LeadRecord {
  student_id: string;
  student_name?: string;
  cm_name?: string;
  team_name?: string;
  class_consumption_this_month?: number;
  class_consumption_total?: number;
  pool_category?: string;
  follow_up_status?: string;
  last_contact_date?: string;
  student_level?: string;
}

interface ImportResult {
  total: number;
  imported: number;
  updated: number;
  failed: number;
  profilesCreated: number;
  profilesUpdated: number;
  errors: string[];
}

export function LeadsImporter() {
  const [isImporting, setIsImporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [previewData, setPreviewData] = useState<LeadRecord[]>([]);
  const [allParsedData, setAllParsedData] = useState<LeadRecord[]>([]);

  const parseExcelData = (data: any[]): LeadRecord[] => {
    return data.map(row => {
      // Normalize: lowercase, strip spaces/underscores/parens/special chars
      const normalize = (s: string) => s.toLowerCase().replace(/[_\s()\-\/.,]/g, '');
      
      const findValue = (keys: string[]) => {
        for (const key of keys) {
          const normKey = normalize(key);
          const found = Object.keys(row).find(k => normalize(k) === normKey);
          if (found && row[found] !== undefined && row[found] !== null && row[found] !== '') return row[found];
        }
        return undefined;
      };

      const consumption = parseFloat(findValue([
        'classconsumptionthismonth',
        'class_consumption_this_month',
        'classconsumptionlastmonth',
        'class_consumption_last_month',
        'Class consumption this month'
      ]) || '0') || 0;

      // Auto-calculate pool category from consumption
      const poolCategory = consumption === 0 ? 'Pool 0' : consumption <= 7 ? 'Pool 1-7' : 'Pool 8+';

      return {
        student_id: String(findValue(['studentid', 'student_id', 'id', 'sid', 'Student ID']) || '').trim(),
        student_name: findValue(['studentname', 'student_name', 'name', 'Student Name']),
        cm_name: findValue([
          'thelastcurrentnameofthelpemployeeassigned',
          'The last current name of the LP employee assigned',
          'cmname', 'cm_name', 'crm', 'crmname', 'agent',
          'thelastcurrentnameofthelpassigned',
          'lpemployee', 'lpname'
        ]),
        team_name: findValue([
          'lastcurrentassignedlpemployeegroupname',
          'The last current assigned LP employee group name',
          'teamname', 'team_name', 'team'
        ]),
        class_consumption_this_month: consumption,
        class_consumption_total: parseFloat(findValue([
          'totalnumberofcards', 'Total number of cards',
          'classconsumptiontotal', 'class_consumption_total', 'totalconsumption'
        ]) || '0') || 0,
        pool_category: poolCategory,
        follow_up_status: findValue(['followupstatus', 'follow_up_status', 'status', 'followup']),
        last_contact_date: findValue(['lastcontactdate', 'last_contact_date', 'lastcontact', 'lplastnotetime', 'LP Last note time']),
        student_level: findValue(['studentlevel', 'student_level', 'level', 'currentlevel', 'Student level']),
      };
    }).filter(lead => lead.student_id);
  };

  const handleFileUpload = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setResult(null);
    setProgress(0);
    setProgressLabel('');

    const isCSV = file.name.endsWith('.csv');
    const isExcel = file.name.endsWith('.xlsx') || file.name.endsWith('.xls');

    if (!isCSV && !isExcel) {
      toast.error('Please upload a CSV or Excel file');
      return;
    }

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const leads = parseExcelData(results.data);
        setPreviewData(leads.slice(0, 10));
        setAllParsedData(leads);
        toast.success(`Parsed ${leads.length} leads. Ready to import.`);
      },
      error: (error) => {
        toast.error(`Failed to parse file: ${error.message}`);
      }
    });
  }, []);

  const handleImport = async () => {
    if (allParsedData.length === 0) {
      toast.error('No data to import');
      return;
    }

    setIsImporting(true);
    setProgress(0);
    setResult(null);

    const importResult: ImportResult = {
      total: allParsedData.length,
      imported: 0,
      updated: 0,
      failed: 0,
      profilesCreated: 0,
      profilesUpdated: 0,
      errors: []
    };

    const batchSize = 50;

    // Phase 1: Import leads into leads_database
    setProgressLabel('Importing leads...');
    for (let i = 0; i < allParsedData.length; i += batchSize) {
      const batch = allParsedData.slice(i, i + batchSize);
      
      for (const lead of batch) {
        try {
          const { error } = await supabase
            .from('leads_database')
            .upsert({
              student_id: lead.student_id,
              student_name: lead.student_name,
              cm_name: lead.cm_name,
              team_name: lead.team_name,
              class_consumption_this_month: lead.class_consumption_this_month,
              class_consumption_total: lead.class_consumption_total,
              pool_category: lead.pool_category,
              follow_up_status: lead.follow_up_status,
              last_contact_date: lead.last_contact_date ? new Date(lead.last_contact_date).toISOString().split('T')[0] : null,
              student_level: lead.student_level,
              import_batch_id: crypto.randomUUID(),
              import_date: new Date().toISOString().split('T')[0],
              updated_at: new Date().toISOString()
            }, {
              onConflict: 'student_id'
            });

          if (error) {
            importResult.failed++;
            importResult.errors.push(`${lead.student_id}: ${error.message}`);
          } else {
            importResult.imported++;
          }
        } catch (err: any) {
          importResult.failed++;
          importResult.errors.push(`${lead.student_id}: ${err.message}`);
        }
      }

      setProgress(Math.round(((i + batch.length) / allParsedData.length) * 50));
    }

    // Phase 2: Smart sync — create/update customer profiles
    setProgressLabel('Syncing customer profiles...');
    
    // Build a map of CRM name → user_id
    const uniqueCrmNames = [...new Set(allParsedData.map(l => l.cm_name).filter(Boolean))] as string[];
    const crmToUserId = new Map<string, string>();

    // Batch lookup CRM names in profiles (case-insensitive)
    if (uniqueCrmNames.length > 0) {
      // Fetch ALL profiles with crm_name set, then match case-insensitively
      const { data: profileMatches } = await supabase
        .from('profiles')
        .select('user_id, crm_name')
        .not('crm_name', 'is', null);

      if (profileMatches) {
        for (const p of profileMatches) {
          if (p.crm_name) {
            crmToUserId.set(p.crm_name.toLowerCase(), p.user_id);
          }
        }
      }
    }

    // Now sync each lead to customer profile
    for (let i = 0; i < allParsedData.length; i += batchSize) {
      const batch = allParsedData.slice(i, i + batchSize);

      for (const lead of batch) {
        if (!lead.cm_name) continue;
        
        const userId = crmToUserId.get(lead.cm_name.toLowerCase());
        if (!userId) continue; // No matching user found

        try {
          // Check if customer profile exists for this student + user
          const { data: existing } = await supabase
            .from('customers')
            .select('id')
            .eq('student_id', lead.student_id)
            .eq('created_by', userId)
            .maybeSingle();

          if (existing) {
            // Update existing profile with fresh data
            const { error } = await supabase
              .from('customers')
              .update({
                student_level: lead.student_level || null,
                class_consumption_pct: lead.class_consumption_this_month ?? null,
                pool_category: lead.pool_category || null,
                updated_at: new Date().toISOString()
              })
              .eq('id', existing.id);

            if (!error) importResult.profilesUpdated++;
          } else {
            // Create new customer profile from lead data
            const { error } = await supabase
              .from('customers')
              .insert({
                student_id: lead.student_id,
                name: lead.student_name || `Student ${lead.student_id}`,
                age: 0,
                phone: '—',
                student_level: lead.student_level || null,
                class_consumption_pct: lead.class_consumption_this_month ?? null,
                pool_category: lead.pool_category || null,
                created_by: userId,
              });

            if (!error) importResult.profilesCreated++;
          }
        } catch (err: any) {
          console.error('Profile sync error for', lead.student_id, err.message);
        }
      }

      setProgress(50 + Math.round(((i + batch.length) / allParsedData.length) * 50));
    }

    setResult(importResult);
    setIsImporting(false);
    setProgressLabel('');
    
    if (importResult.failed === 0) {
      toast.success(`Imported ${importResult.imported} leads. Created ${importResult.profilesCreated} profiles, updated ${importResult.profilesUpdated}.`);
    } else {
      toast.warning(`Imported ${importResult.imported} leads (${importResult.failed} failed). Profiles: ${importResult.profilesCreated} created, ${importResult.profilesUpdated} updated.`);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Users className="h-5 w-5" />
          Leads Database Import
        </CardTitle>
        <CardDescription>
          Upload daily leads data from Excel/CSV. Customer profiles are auto-synced to assigned agents.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* File Upload */}
        <div className="border-2 border-dashed rounded-lg p-6 text-center">
          <FileSpreadsheet className="h-10 w-10 mx-auto mb-4 text-muted-foreground" />
          <Input
            id="leads-file"
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleFileUpload}
            className="hidden"
          />
          <Button 
            variant="outline" 
            onClick={() => document.getElementById('leads-file')?.click()}
            disabled={isImporting}
          >
            <Upload className="mr-2 h-4 w-4" />
            Select File
          </Button>
          <p className="text-xs text-muted-foreground mt-2">
            Supported formats: CSV, Excel (.xlsx, .xls)
          </p>
        </div>

        {/* Preview */}
        {previewData.length > 0 && !isImporting && !result && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Preview (first 10 of {allParsedData.length} records)</h4>
            <ScrollArea className="h-[200px] border rounded-lg">
              <div className="p-2 space-y-2">
                {previewData.map((lead, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 bg-muted/50 rounded">
                    <div>
                      <p className="font-medium text-sm">{lead.student_name || lead.student_id}</p>
                      <p className="text-xs text-muted-foreground">
                        ID: {lead.student_id} • LP: {lead.cm_name || 'N/A'} • Level: {lead.student_level || '—'}
                      </p>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline">{lead.pool_category || 'No Pool'}</Badge>
                      <p className="text-xs text-muted-foreground mt-1">
                        Consumption: {lead.class_consumption_this_month || 0}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <Button 
              onClick={handleImport} 
              disabled={isImporting}
              className="w-full"
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              Import All Leads & Sync Profiles
            </Button>
          </div>
        )}

        {/* Progress */}
        {isImporting && (
          <div className="space-y-2">
            <Progress value={progress} />
            <p className="text-sm text-center text-muted-foreground">
              {progressLabel} {progress}%
            </p>
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-primary">{result.imported}</p>
                <p className="text-xs text-muted-foreground">Leads Imported</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-destructive">{result.failed}</p>
                <p className="text-xs text-muted-foreground">Failed</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-green-600">{result.profilesCreated}</p>
                <p className="text-xs text-muted-foreground">Profiles Created</p>
              </div>
              <div className="bg-muted/50 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-amber-600">{result.profilesUpdated}</p>
                <p className="text-xs text-muted-foreground">Profiles Updated</p>
              </div>
            </div>
            
            {result.errors.length > 0 && (
              <div className="bg-destructive/10 rounded-lg p-3">
                <p className="text-sm font-medium text-destructive mb-2">Errors:</p>
                <ScrollArea className="h-[100px]">
                  {result.errors.slice(0, 10).map((err, idx) => (
                    <p key={idx} className="text-xs text-muted-foreground">{err}</p>
                  ))}
                  {result.errors.length > 10 && (
                    <p className="text-xs text-muted-foreground">
                      ...and {result.errors.length - 10} more
                    </p>
                  )}
                </ScrollArea>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
