import { useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export type ImportType = 'class_consumption' | 'sop' | 'referrals' | 'unknown';

export interface ParsedRow {
  crmName: string;
  teamName: string;
  matchedUserId: string | null;
  matchedProfileName: string | null;
  matchStatus: 'matched' | 'unmatched' | 'error';
  rawData: Record<string, any>;
  totalLeads?: number;
  class12PlusPct?: number;
  sopFirstCallTotal?: number;
  sopFirstCallPct?: number;
  sopAbsenceTotal?: number;
  sopAbsencePct?: number;
  sopClassInterruptionTotal?: number;
  sopClassInterruptionPct?: number;
  sopTotalScore?: number;
  sopAveragePct?: number;
  referralLeadsTarget?: number;
  referralLeadsAchieved?: number;
  referralPaidTarget?: number;
  referralPaidAchieved?: number;
}

interface Profile {
  user_id: string;
  name: string;
  crm_name: string | null;
}

// Parse file to JSON array (supports both XLSX and CSV)
async function parseFileToJson(file: File): Promise<{ data: Record<string, any>[]; headers: string[] }> {
  const isExcel = file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls');

  if (isExcel) {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!firstSheet) return { data: [], headers: [] };

    const data = XLSX.utils.sheet_to_json<Record<string, any>>(firstSheet, { defval: '', raw: false });
    const headers = data.length > 0 ? Object.keys(data[0]) : [];
    return { data, headers };
  }

  // CSV path
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (header: string) => header.replace(/^\uFEFF/, '').trim(),
      complete: (results) => {
        resolve({
          data: results.data as Record<string, any>[],
          headers: results.meta.fields || [],
        });
      },
      error: (error: any) => reject(error),
    });
  });
}

export function useMetricsImport() {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedRow[]>([]);
  const [importType, setImportType] = useState<ImportType>('unknown');
  const [profiles, setProfiles] = useState<Profile[]>([]);

  const detectImportType = useCallback((headers: string[]): ImportType => {
    const headerStr = headers.join(',').toLowerCase();
    if (headerStr.includes('total leads') && headerStr.includes('>=12')) return 'class_consumption';
    if (headerStr.includes('first call') && headerStr.includes('service warning')) return 'sop';
    if (headerStr.includes('leads target') || headerStr.includes('paid ach')) return 'referrals';
    return 'unknown';
  }, []);

  const fetchProfiles = useCallback(async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('user_id, name, crm_name')
      .not('crm_name', 'is', null);
    if (error) { console.error('Error fetching profiles:', error); return []; }
    setProfiles(data || []);
    return data || [];
  }, []);

  const matchCrmName = useCallback((crmName: string, profileList: Profile[]): Profile | null => {
    if (!crmName) return null;
    const normalizedName = crmName.trim().toLowerCase();
    return profileList.find(p => p.crm_name?.trim().toLowerCase() === normalizedName) || null;
  }, []);

  const parseNumeric = (value: any): number | undefined => {
    if (value === null || value === undefined || value === '') return undefined;
    const num = parseFloat(String(value).replace(/[%,]/g, ''));
    return isNaN(num) ? undefined : num;
  };

  const calculateSOPTotalScore = (
    firstCallPct: number | undefined,
    absencePct: number | undefined,
    ciPct: number | undefined
  ): number => {
    const applyMultiplier = (pct: number | undefined): number => {
      if (pct === undefined) return 0;
      if (pct < 85) return pct * 0.6;
      if (pct === 100) return pct * 1.1;
      return pct;
    };
    const fcScore = applyMultiplier(firstCallPct);
    const avgWarning = ((applyMultiplier(absencePct) + applyMultiplier(ciPct)) / 2);
    return (fcScore * 0.5) + (avgWarning * 0.5);
  };

  // Parse Excel/CSV file — now supports XLSX via SheetJS
  const parseFile = useCallback(async (file: File) => {
    setIsLoading(true);
    try {
      const profileList = await fetchProfiles();
      const { data: rows, headers } = await parseFileToJson(file);

      if (rows.length === 0) {
        toast.error('No data rows found in the file');
        setIsLoading(false);
        return;
      }

      const detectedType = detectImportType(headers);
      setImportType(detectedType);

      if (detectedType === 'unknown') {
        toast.error('Could not detect report type. Please check the file format.');
        setIsLoading(false);
        return;
      }

      const parsedRows: ParsedRow[] = rows.map(row => {
        let crmName = '';
        let teamName = '';

        if (detectedType === 'class_consumption') {
          crmName = row['CM'] || row['cm'] || '';
          teamName = row['Team'] || row['team'] || '';
        } else if (detectedType === 'sop') {
          crmName = row['Agent Name'] || row['agent name'] || '';
          teamName = row['Group'] || row['group'] || '';
        } else if (detectedType === 'referrals') {
          crmName = row['CM Name'] || row['cm name'] || row['CM'] || '';
          teamName = row['Team'] || row['team'] || '';
        }

        const matchedProfile = matchCrmName(crmName, profileList);

        const parsedRow: ParsedRow = {
          crmName,
          teamName,
          matchedUserId: matchedProfile?.user_id || null,
          matchedProfileName: matchedProfile?.name || null,
          matchStatus: matchedProfile ? 'matched' : 'unmatched',
          rawData: row,
        };

        if (detectedType === 'class_consumption') {
          parsedRow.totalLeads = parseNumeric(row['Total Leads'] || row['total leads']);
          parsedRow.class12PlusPct = parseNumeric(row['>=12 %'] || row['>=12%'] || row['class 12+']);
        } else if (detectedType === 'sop') {
          parsedRow.sopFirstCallTotal = parseNumeric(row['First call Total'] || row['first call total']);
          parsedRow.sopFirstCallPct = parseNumeric(row['First call On-Time %'] || row['first call on-time %']);
          parsedRow.sopAbsenceTotal = parseNumeric(row['Service warning - absence Total'] || row['absence total']);
          parsedRow.sopAbsencePct = parseNumeric(row['Service warning - absence On-Time %'] || row['absence on-time %']);
          parsedRow.sopClassInterruptionTotal = parseNumeric(row['Service warning - class interruption Total'] || row['ci total']);
          parsedRow.sopClassInterruptionPct = parseNumeric(row['Service warning - class interruption On-Time %'] || row['ci on-time %']);
          parsedRow.sopTotalScore = calculateSOPTotalScore(parsedRow.sopFirstCallPct, parsedRow.sopAbsencePct, parsedRow.sopClassInterruptionPct);
          const validPcts = [parsedRow.sopFirstCallPct, parsedRow.sopAbsencePct, parsedRow.sopClassInterruptionPct].filter(p => p !== undefined) as number[];
          parsedRow.sopAveragePct = validPcts.length > 0 ? validPcts.reduce((a, b) => a + b, 0) / validPcts.length : undefined;
        } else if (detectedType === 'referrals') {
          parsedRow.referralLeadsTarget = parseNumeric(row['Leads Target'] || row['leads target']);
          parsedRow.referralLeadsAchieved = parseNumeric(row['Leads Ach.'] || row['leads ach'] || row['Leads Achieved']);
          parsedRow.referralPaidTarget = parseNumeric(row['Paid target'] || row['paid target']);
          parsedRow.referralPaidAchieved = parseNumeric(row['Paid Ach.'] || row['paid ach'] || row['Paid Achieved']);
        }

        return parsedRow;
      }).filter(row => row.crmName && row.crmName.trim() !== '');

      setParsedData(parsedRows);
      setIsLoading(false);
      const matchedCount = parsedRows.filter(r => r.matchStatus === 'matched').length;
      toast.success(`Parsed ${parsedRows.length} rows. ${matchedCount} matched to profiles.`);
    } catch (error) {
      console.error('File processing error:', error);
      toast.error('Error processing file');
      setIsLoading(false);
    }
  }, [fetchProfiles, detectImportType, matchCrmName]);

  // Archive existing DPR records to history before overwriting
  const archiveExistingRecords = useCallback(async (agentIds: string[], reportDate: string) => {
    try {
      // Fetch current records for these agents on this date
      const { data: existingRecords, error } = await supabase
        .from('dpr_reports')
        .select('*')
        .in('agent_id', agentIds)
        .eq('report_date', reportDate);

      if (error || !existingRecords || existingRecords.length === 0) return;

      // Insert into history table with archived_at timestamp
      const historyRecords = existingRecords.map((record: any) => ({
        original_dpr_id: record.id,
        agent_id: record.agent_id,
        agent_crm_name: record.agent_crm_name,
        team_name: record.team_name,
        report_date: record.report_date,
        total_leads: record.total_leads,
        class_12_plus_pct: record.class_12_plus_pct,
        referral_leads_target: record.referral_leads_target,
        referral_leads_achieved: record.referral_leads_achieved,
        referral_paid_target: record.referral_paid_target,
        referral_paid_achieved: record.referral_paid_achieved,
        sop_first_call_total: record.sop_first_call_total,
        sop_first_call_pct: record.sop_first_call_pct,
        sop_absence_total: record.sop_absence_total,
        sop_absence_pct: record.sop_absence_pct,
        sop_class_interruption_total: record.sop_class_interruption_total,
        sop_class_interruption_pct: record.sop_class_interruption_pct,
        sop_total_score: record.sop_total_score,
        sop_average_pct: record.sop_average_pct,
        quality_score: record.quality_score,
        total_audits: record.total_audits,
        import_source: record.import_source,
        import_batch_id: record.import_batch_id,
        archived_at: new Date().toISOString(),
        original_imported_at: record.imported_at,
      }));

      await supabase
        .from('dpr_reports_history' as any)
        .insert(historyRecords);
    } catch (err) {
      console.error('Archive error (non-blocking):', err);
    }
  }, []);

  // Import data to database — archives old metrics before upserting updated ones
  const importToDatabase = useCallback(async (fileName: string): Promise<boolean> => {
    if (!user?.id || parsedData.length === 0 || importType === 'unknown') {
      toast.error('No valid data to import');
      return false;
    }

    setIsLoading(true);
    try {
      const matchedRows = parsedData.filter(r => r.matchStatus === 'matched' && r.matchedUserId);
      if (matchedRows.length === 0) {
        toast.error('No matched profiles to import');
        setIsLoading(false);
        return false;
      }

      const { data: batchRecord, error: batchError } = await supabase
        .from('metrics_import_history')
        .insert({
          import_type: importType,
          imported_by: user.id,
          record_count: matchedRows.length,
          file_name: fileName,
          matched_count: matchedRows.length,
          unmatched_count: parsedData.length - matchedRows.length,
        })
        .select()
        .single();

      if (batchError) throw batchError;

      const reportDate = new Date().toISOString().split('T')[0];

      // Archive existing records before overwriting — saves old performance numbers by date/time
      const agentIds = matchedRows.map(r => r.matchedUserId).filter(Boolean) as string[];
      await archiveExistingRecords(agentIds, reportDate);

      const upsertData = matchedRows.map(row => {
        const baseData: any = {
          agent_id: row.matchedUserId,
          agent_crm_name: row.crmName,
          team_name: row.teamName,
          report_date: reportDate,
          import_source: importType,
          imported_at: new Date().toISOString(),
          import_batch_id: batchRecord.id,
        };

        if (importType === 'class_consumption') {
          baseData.total_leads = row.totalLeads || 0;
          baseData.class_12_plus_pct = row.class12PlusPct || 0;
        } else if (importType === 'sop') {
          baseData.sop_first_call_total = row.sopFirstCallTotal || 0;
          baseData.sop_first_call_pct = row.sopFirstCallPct || 0;
          baseData.sop_absence_total = row.sopAbsenceTotal || 0;
          baseData.sop_absence_pct = row.sopAbsencePct || 0;
          baseData.sop_class_interruption_total = row.sopClassInterruptionTotal || 0;
          baseData.sop_class_interruption_pct = row.sopClassInterruptionPct || 0;
          baseData.sop_total_score = row.sopTotalScore || 0;
          baseData.sop_average_pct = row.sopAveragePct || 0;
        } else if (importType === 'referrals') {
          baseData.referral_leads_target = row.referralLeadsTarget || 0;
          baseData.referral_leads_achieved = row.referralLeadsAchieved || 0;
          baseData.referral_paid_target = row.referralPaidTarget || 0;
          baseData.referral_paid_achieved = row.referralPaidAchieved || 0;
        }

        return baseData;
      });

      const { error: upsertError } = await supabase
        .from('dpr_reports')
        .upsert(upsertData, { onConflict: 'agent_id,report_date', ignoreDuplicates: false });

      if (upsertError) throw upsertError;

      toast.success(`Successfully imported ${matchedRows.length} records (previous values archived)`);
      setParsedData([]);
      setImportType('unknown');
      setIsLoading(false);
      return true;
    } catch (error) {
      console.error('Import error:', error);
      toast.error('Failed to import data');
      setIsLoading(false);
      return false;
    }
  }, [user?.id, parsedData, importType, archiveExistingRecords]);

  const clearData = useCallback(() => {
    setParsedData([]);
    setImportType('unknown');
  }, []);

  return {
    isLoading,
    parsedData,
    importType,
    profiles,
    parseFile,
    importToDatabase,
    clearData,
    matchedCount: parsedData.filter(r => r.matchStatus === 'matched').length,
    unmatchedCount: parsedData.filter(r => r.matchStatus === 'unmatched').length,
  };
}
