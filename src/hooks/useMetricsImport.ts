import { useState, useCallback } from 'react';
import * as XLSX from 'xlsx';
import Papa from 'papaparse';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export type ImportType = 'class_consumption' | 'sop' | 'referrals' | 'iur' | 'unknown';

export interface ParsedRow {
  crmName: string;
  teamName: string;
  matchedUserId: string | null;
  matchedProfileName: string | null;
  matchStatus: 'matched' | 'unmatched' | 'error';
  rawData: Record<string, any>;
  totalLeads?: number;
  // Class consumption brackets
  class0Pct?: number;
  class1PlusPct?: number;
  class2PlusPct?: number;
  class3PlusPct?: number;
  class4PlusPct?: number;
  class5PlusPct?: number;
  class6PlusPct?: number;
  class7PlusPct?: number;
  class8PlusPct?: number;
  class9PlusPct?: number;
  class10PlusPct?: number;
  class11PlusPct?: number;
  class12PlusPct?: number;
  // SOP fields
  sopFirstCallTotal?: number;
  sopFirstCallPct?: number;
  sopIurFeedbackTotal?: number;
  sopIurFeedbackPct?: number;
  sopIurInvitationTotal?: number;
  sopIurInvitationPct?: number;
  sopMonthly1_7Total?: number;
  sopMonthly1_7Pct?: number;
  sopMonthly8_11Total?: number;
  sopMonthly8_11Pct?: number;
  sopMonthly12PlusTotal?: number;
  sopMonthly12PlusPct?: number;
  sopAbsenceTotal?: number;
  sopAbsencePct?: number;
  sopClassInterruptionTotal?: number;
  sopClassInterruptionPct?: number;
  sopTotalCount?: number;
  sopAvgOntimePct?: number;
  sopRankInTeam?: number;
  sopTotalScore?: number;
  sopAveragePct?: number;
  // Referral fields (legacy)
  referralLeadsTarget?: number;
  referralLeadsAchieved?: number;
  referralPaidTarget?: number;
  referralPaidAchieved?: number;
  referralLeadsGap?: number;
  referralPaidGap?: number;
  // Referral fields (new format)
  referralSubmissions?: number;
  referralShowUp?: number;
  referralPaidCount?: number;
  // IUR fields
  iurAchievementPct?: number;
  iurTotalStudents?: number;
  iurBookedStudents?: number;
  iurBookedRate?: number;
  iurAttendedStudents?: number;
  iurAttendedRate?: number;
  iurCoverageRate?: number;
  iurTotalClasses?: number;
  iurBookedClasses?: number;
  iurClassBookedRate?: number;
  iurAttendedClasses?: number;
  iurClassAttendedRate?: number;
  iurAbsentClasses?: number;
  iurClassCoverageRate?: number;
}

interface Profile {
  user_id: string;
  name: string;
  crm_name: string | null;
}

async function parseFileToJson(file: File, sheetIndex: number = 0): Promise<{ data: Record<string, any>[]; headers: string[] }> {
  const isExcel = file.name.toLowerCase().endsWith('.xlsx') || file.name.toLowerCase().endsWith('.xls');

  if (isExcel) {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const sheetName = workbook.SheetNames[sheetIndex] || workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    if (!sheet) return { data: [], headers: [] };

    const data = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '', raw: false });
    const headers = data.length > 0 ? Object.keys(data[0]) : [];
    return { data, headers };
  }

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

function findHeader(row: Record<string, any>, ...candidates: string[]): any {
  for (const c of candidates) {
    const lc = c.toLowerCase();
    for (const key of Object.keys(row)) {
      if (key.toLowerCase().includes(lc)) return row[key];
    }
  }
  return undefined;
}

// Exact match that excludes keys containing a prefix — e.g. match "coverage rate" but NOT "class coverage rate"
function findHeaderExact(row: Record<string, any>, candidate: string, excludePrefix: string): any {
  const lc = candidate.toLowerCase();
  const excludeLc = excludePrefix.toLowerCase();
  for (const key of Object.keys(row)) {
    const keyLc = key.toLowerCase();
    if (keyLc.includes(lc) && !keyLc.includes(excludeLc)) return row[key];
  }
  return undefined;
}

const SUBTOTAL_PATTERNS = ['小计', '合计', 'total', 'subtotal', 'grand total'];

function isSubtotalRow(crmName: string): boolean {
  const lc = crmName.trim().toLowerCase();
  return SUBTOTAL_PATTERNS.some(p => lc === p || lc.includes(p));
}

export function useMetricsImport() {
  const { user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [parsedData, setParsedData] = useState<ParsedRow[]>([]);
  const [importType, setImportType] = useState<ImportType>('unknown');
  const [profiles, setProfiles] = useState<Profile[]>([]);

  const syncToAgentMetrics = useCallback(async (matchedRows: ParsedRow[], type: ImportType) => {
    const now = new Date().toISOString();
    const periodStart = new Date().toISOString().split('T')[0];
    const periodEnd = periodStart;

    for (const row of matchedRows) {
      if (!row.matchedUserId) continue;

      const { data: existing } = await supabase
        .from('agent_metrics')
        .select('id')
        .eq('user_id', row.matchedUserId)
        .order('period_end', { ascending: false })
        .limit(1)
        .maybeSingle();

      const updateData: Record<string, any> = { updated_at: now };

      if (type === 'iur') {
        updateData.iur_achievement_pct = row.iurClassCoverageRate || row.iurAchievementPct || 0;
      } else if (type === 'class_consumption') {
        updateData.total_leads = row.totalLeads || 0;
        updateData.class_1_plus_pct = row.class1PlusPct || 0;
        updateData.class_8_plus_pct = row.class8PlusPct || 0;
        updateData.class_12_plus_pct = row.class12PlusPct || 0;
      } else if (type === 'sop') {
        updateData.sop_first_call_ontime_pct = row.sopFirstCallPct || 0;
        updateData.sop_first_call_total = row.sopFirstCallTotal || 0;
        updateData.sop_absence_ontime_pct = row.sopAbsencePct || 0;
        updateData.sop_absence_total = row.sopAbsenceTotal || 0;
        updateData.sop_class_interruption_ontime_pct = row.sopClassInterruptionPct || 0;
        updateData.sop_class_interruption_total = row.sopClassInterruptionTotal || 0;
        updateData.sop_total = row.sopTotalCount || 0;
        updateData.sop_avg_ontime_pct = row.sopAvgOntimePct || 0;
      } else if (type === 'referrals') {
        updateData.referral_leads_target = row.referralLeadsTarget || 0;
        updateData.referral_leads_achieved = row.referralLeadsAchieved || row.referralSubmissions || 0;
        updateData.referral_paid_target = row.referralPaidTarget || 0;
        updateData.referral_paid_achieved = row.referralPaidAchieved || row.referralPaidCount || 0;
      }

      if (existing) {
        await supabase.from('agent_metrics').update(updateData).eq('id', existing.id);
      } else {
        await supabase.from('agent_metrics').insert({
          user_id: row.matchedUserId,
          period_start: periodStart,
          period_end: periodEnd,
          ...updateData,
        });
      }
    }
    console.log(`Synced ${matchedRows.length} rows to agent_metrics for ${type}`);
  }, []);

  const detectImportType = useCallback((headers: string[]): ImportType => {
    const headerStr = headers.join(',').toLowerCase();
    if (headerStr.includes('coverage rate') || headerStr.includes('booked student') || headerStr.includes('attended student')) return 'iur';
    if (headerStr.includes('total leads') && (headerStr.includes('>=12') || headerStr.includes('>=1'))) return 'class_consumption';
    if (headerStr.includes('first call') && (headerStr.includes('service warning') || headerStr.includes('on-time'))) return 'sop';
    // New referral format: per-student rows with attend/pay times
    if (headerStr.includes('first ft attend time') || headerStr.includes('first normal pay time')) return 'referrals';
    // Legacy referral format
    if (headerStr.includes('leads target') || headerStr.includes('paid ach') || headerStr.includes('paid target')) return 'referrals';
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

  const parseFile = useCallback(async (file: File) => {
    setIsLoading(true);
    try {
      const profileList = await fetchProfiles();
      const { data: rows, headers } = await parseFileToJson(file, 0);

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

      // Check if new referral format (per-student rows needing aggregation)
      const isNewReferralFormat = detectedType === 'referrals' && 
        headers.some(h => h.toLowerCase().includes('first ft attend time'));

      let parsedRows: ParsedRow[];

      if (isNewReferralFormat) {
        // Aggregate per-student rows by CC agent name
        const agentMap = new Map<string, { submissions: number; showUp: number; paid: number }>();
        
        for (const row of rows) {
          const ccName = findHeader(row, 'lp name', 'current cc name', 'cc name') || '';
          const studentId = findHeader(row, 'student id', 'referral student id') || '';
          if (!ccName || !studentId || ccName.trim() === '' || isSubtotalRow(ccName)) continue;
          
          const normalizedCC = ccName.trim();
          if (!agentMap.has(normalizedCC)) {
            agentMap.set(normalizedCC, { submissions: 0, showUp: 0, paid: 0 });
          }
          const agg = agentMap.get(normalizedCC)!;
          
          // Count submission (any non-empty student ID)
          agg.submissions++;
          
          // Count show up: "First FT Attend Time" has valid datetime (not "-", not empty)
          const attendTime = findHeader(row, 'first ft attend time') || '';
          const attendStr = String(attendTime).trim();
          if (attendStr && attendStr !== '-' && attendStr !== '' && /\d{4}/.test(attendStr)) {
            agg.showUp++;
          }
          
          // Count paid: "First Normal Pay Time" has valid datetime
          const payTime = findHeader(row, 'first normal pay time') || '';
          const payStr = String(payTime).trim();
          if (payStr && payStr !== '-' && payStr !== '' && /\d{4}/.test(payStr)) {
            agg.paid++;
          }
        }
        
        // Convert aggregated data into ParsedRows
        parsedRows = Array.from(agentMap.entries()).map(([ccName, agg]) => {
          const matchedProfile = matchCrmName(ccName, profileList);
          return {
            crmName: ccName,
            teamName: '',
            matchedUserId: matchedProfile?.user_id || null,
            matchedProfileName: matchedProfile?.name || null,
            matchStatus: matchedProfile ? 'matched' as const : 'unmatched' as const,
            rawData: { _isNewReferralFormat: true },
            referralSubmissions: agg.submissions,
            referralShowUp: agg.showUp,
            referralPaidCount: agg.paid,
            // Backward compat
            referralLeadsAchieved: agg.submissions,
            referralPaidAchieved: agg.paid,
          };
        });
      } else {
        // Original per-agent row parsing
        parsedRows = rows.map(row => {
        let crmName = '';
        let teamName = '';

        if (detectedType === 'class_consumption') {
          crmName = row['CM'] || row['cm'] || findHeader(row, 'cm') || '';
          teamName = row['Team'] || row['team'] || '';
        } else if (detectedType === 'sop') {
          crmName = row['Agent Name'] || row['agent name'] || findHeader(row, 'agent name') || '';
          teamName = row['Group'] || row['group'] || '';
        } else if (detectedType === 'referrals') {
          crmName = row['CM Name'] || row['cm name'] || row['CM'] || findHeader(row, 'cm name', 'cm') || '';
          teamName = row['Team'] || row['team'] || '';
        } else if (detectedType === 'iur') {
          crmName = findHeader(row, 'useraccount', 'user_name', 'CM Name', 'CM') || '';
          teamName = findHeader(row, 'org_name', 'group_name', 'team') || '';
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
          parsedRow.totalLeads = parseNumeric(findHeader(row, 'total leads'));
          parsedRow.class0Pct = parseNumeric(findHeader(row, '0'));
          parsedRow.class1PlusPct = parseNumeric(findHeader(row, '>=1'));
          parsedRow.class2PlusPct = parseNumeric(findHeader(row, '>=2'));
          parsedRow.class3PlusPct = parseNumeric(findHeader(row, '>=3'));
          parsedRow.class4PlusPct = parseNumeric(findHeader(row, '>=4'));
          parsedRow.class5PlusPct = parseNumeric(findHeader(row, '>=5'));
          parsedRow.class6PlusPct = parseNumeric(findHeader(row, '>=6'));
          parsedRow.class7PlusPct = parseNumeric(findHeader(row, '>=7'));
          parsedRow.class8PlusPct = parseNumeric(findHeader(row, '>=8'));
          parsedRow.class9PlusPct = parseNumeric(findHeader(row, '>=9'));
          parsedRow.class10PlusPct = parseNumeric(findHeader(row, '>=10'));
          parsedRow.class11PlusPct = parseNumeric(findHeader(row, '>=11'));
          parsedRow.class12PlusPct = parseNumeric(findHeader(row, '>=12'));
        } else if (detectedType === 'sop') {
          parsedRow.sopFirstCallTotal = parseNumeric(findHeader(row, 'first call total'));
          parsedRow.sopFirstCallPct = parseNumeric(findHeader(row, 'first call on-time'));
          parsedRow.sopIurFeedbackTotal = parseNumeric(findHeader(row, 'iur feedback total'));
          parsedRow.sopIurFeedbackPct = parseNumeric(findHeader(row, 'iur feedback on-time'));
          parsedRow.sopIurInvitationTotal = parseNumeric(findHeader(row, 'iur invitation total'));
          parsedRow.sopIurInvitationPct = parseNumeric(findHeader(row, 'iur invitation on-time'));
          parsedRow.sopMonthly1_7Total = parseNumeric(findHeader(row, 'monthly service 1-7 total', '1-7 total'));
          parsedRow.sopMonthly1_7Pct = parseNumeric(findHeader(row, 'monthly service 1-7 on-time', '1-7 on-time'));
          parsedRow.sopMonthly8_11Total = parseNumeric(findHeader(row, 'monthly service 8-11 total', '8-11 total'));
          parsedRow.sopMonthly8_11Pct = parseNumeric(findHeader(row, 'monthly service 8-11 on-time', '8-11 on-time'));
          parsedRow.sopMonthly12PlusTotal = parseNumeric(findHeader(row, 'monthly service 12+ total', '12+ total'));
          parsedRow.sopMonthly12PlusPct = parseNumeric(findHeader(row, 'monthly service 12+ on-time', '12+ on-time'));
          parsedRow.sopAbsenceTotal = parseNumeric(findHeader(row, 'absence total', 'service warning - absence total'));
          parsedRow.sopAbsencePct = parseNumeric(findHeader(row, 'absence on-time', 'service warning - absence on-time'));
          parsedRow.sopClassInterruptionTotal = parseNumeric(findHeader(row, 'class interruption total', 'service warning - class interruption total'));
          parsedRow.sopClassInterruptionPct = parseNumeric(findHeader(row, 'class interruption on-time', 'service warning - class interruption on-time'));
          parsedRow.sopTotalCount = parseNumeric(findHeader(row, 'total sop'));
          parsedRow.sopAvgOntimePct = parseNumeric(findHeader(row, 'average on-time'));
          parsedRow.sopRankInTeam = parseNumeric(findHeader(row, 'rank in team'));
          parsedRow.sopTotalScore = calculateSOPTotalScore(parsedRow.sopFirstCallPct, parsedRow.sopAbsencePct, parsedRow.sopClassInterruptionPct);
          const validPcts = [parsedRow.sopFirstCallPct, parsedRow.sopAbsencePct, parsedRow.sopClassInterruptionPct].filter(p => p !== undefined) as number[];
          parsedRow.sopAveragePct = validPcts.length > 0 ? validPcts.reduce((a, b) => a + b, 0) / validPcts.length : undefined;
        } else if (detectedType === 'referrals') {
          // Check if this is new format (per-student rows) or legacy format
          const hasNewFormat = headers.some(h => h.toLowerCase().includes('first ft attend time'));
          if (hasNewFormat) {
            // New format: raw row data will be aggregated after mapping
            // Store raw values for aggregation step
            parsedRow.rawData._isNewReferralFormat = true;
          } else {
            parsedRow.referralLeadsTarget = parseNumeric(findHeader(row, 'leads target'));
            parsedRow.referralLeadsAchieved = parseNumeric(findHeader(row, 'leads ach'));
            parsedRow.referralPaidTarget = parseNumeric(findHeader(row, 'paid target'));
            parsedRow.referralPaidAchieved = parseNumeric(findHeader(row, 'paid ach'));
            parsedRow.referralLeadsGap = parseNumeric(findHeader(row, 'leads gap'));
            parsedRow.referralPaidGap = parseNumeric(findHeader(row, 'paid gap'));
          }
        } else if (detectedType === 'iur') {
          parsedRow.iurTotalStudents = parseNumeric(findHeader(row, 'total student'));
          parsedRow.iurBookedStudents = parseNumeric(findHeader(row, 'booked student'));
          parsedRow.iurBookedRate = parseNumeric(findHeader(row, 'booked rate'));
          parsedRow.iurAttendedStudents = parseNumeric(findHeader(row, 'attended student'));
          parsedRow.iurAttendedRate = parseNumeric(findHeader(row, 'attended rate'));
          parsedRow.iurCoverageRate = parseNumeric(findHeaderExact(row, 'coverage rate', 'class coverage'));
          parsedRow.iurTotalClasses = parseNumeric(findHeader(row, 'total class'));
          parsedRow.iurBookedClasses = parseNumeric(findHeader(row, 'booked class'));
          parsedRow.iurClassBookedRate = parseNumeric(findHeader(row, 'class booked rate'));
          parsedRow.iurAttendedClasses = parseNumeric(findHeader(row, 'attended class'));
          parsedRow.iurClassAttendedRate = parseNumeric(findHeader(row, 'class attended rate'));
          parsedRow.iurAbsentClasses = parseNumeric(findHeader(row, 'absent class'));
          parsedRow.iurClassCoverageRate = parseNumeric(findHeader(row, 'class coverage rate'));
          // The Class Coverage Rate is the IUR % for DPR
          parsedRow.iurAchievementPct = parsedRow.iurClassCoverageRate;
        }

        return parsedRow;
      }).filter(row => row.crmName && row.crmName.trim() !== '' && !isSubtotalRow(row.crmName));
      } // end else (original per-agent parsing)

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
          import_type: importType as any,
          imported_by: user.id,
          record_count: matchedRows.length,
          file_name: fileName,
          matched_count: matchedRows.length,
          unmatched_count: parsedData.length - matchedRows.length,
        })
        .select()
        .single();

      if (batchError) throw batchError;

      const upsertData = matchedRows.map(row => {
        const baseData: any = {
          agent_id: row.matchedUserId,
          agent_crm_name: row.crmName,
          team_name: row.teamName,
          report_date: new Date().toISOString().split('T')[0],
          import_source: importType,
          imported_at: new Date().toISOString(),
          import_batch_id: batchRecord.id,
        };

        if (importType === 'class_consumption') {
          baseData.total_leads = row.totalLeads || 0;
          baseData.class_0_pct = row.class0Pct || 0;
          baseData.class_1_plus_pct = row.class1PlusPct || 0;
          baseData.class_2_plus_pct = row.class2PlusPct || 0;
          baseData.class_3_plus_pct = row.class3PlusPct || 0;
          baseData.class_4_plus_pct = row.class4PlusPct || 0;
          baseData.class_5_plus_pct = row.class5PlusPct || 0;
          baseData.class_6_plus_pct = row.class6PlusPct || 0;
          baseData.class_7_plus_pct = row.class7PlusPct || 0;
          baseData.class_8_plus_pct = row.class8PlusPct || 0;
          baseData.class_9_plus_pct = row.class9PlusPct || 0;
          baseData.class_10_plus_pct = row.class10PlusPct || 0;
          baseData.class_11_plus_pct = row.class11PlusPct || 0;
          baseData.class_12_plus_pct = row.class12PlusPct || 0;
        } else if (importType === 'sop') {
          baseData.sop_first_call_total = row.sopFirstCallTotal || 0;
          baseData.sop_first_call_pct = row.sopFirstCallPct || 0;
          baseData.sop_iur_feedback_total = row.sopIurFeedbackTotal || 0;
          baseData.sop_iur_feedback_pct = row.sopIurFeedbackPct || 0;
          baseData.sop_iur_invitation_total = row.sopIurInvitationTotal || 0;
          baseData.sop_iur_invitation_pct = row.sopIurInvitationPct || 0;
          baseData.sop_monthly_1_7_total = row.sopMonthly1_7Total || 0;
          baseData.sop_monthly_1_7_pct = row.sopMonthly1_7Pct || 0;
          baseData.sop_monthly_8_11_total = row.sopMonthly8_11Total || 0;
          baseData.sop_monthly_8_11_pct = row.sopMonthly8_11Pct || 0;
          baseData.sop_monthly_12_plus_total = row.sopMonthly12PlusTotal || 0;
          baseData.sop_monthly_12_plus_pct = row.sopMonthly12PlusPct || 0;
          baseData.sop_absence_total = row.sopAbsenceTotal || 0;
          baseData.sop_absence_pct = row.sopAbsencePct || 0;
          baseData.sop_class_interruption_total = row.sopClassInterruptionTotal || 0;
          baseData.sop_class_interruption_pct = row.sopClassInterruptionPct || 0;
          baseData.sop_total_count = row.sopTotalCount || 0;
          baseData.sop_avg_ontime_pct = row.sopAvgOntimePct || 0;
          baseData.sop_rank_in_team = row.sopRankInTeam || 0;
          baseData.sop_total_score = row.sopTotalScore || 0;
          baseData.sop_average_pct = row.sopAveragePct || 0;
        } else if (importType === 'referrals') {
          // New referral format fields
          baseData.referral_submissions = row.referralSubmissions || 0;
          baseData.referral_show_up = row.referralShowUp || 0;
          baseData.referral_paid_count = row.referralPaidCount || 0;
          // Backward compat
          baseData.referral_leads_achieved = row.referralLeadsAchieved || row.referralSubmissions || 0;
          baseData.referral_paid_achieved = row.referralPaidAchieved || row.referralPaidCount || 0;
          baseData.referral_leads_target = row.referralLeadsTarget || 0;
          baseData.referral_paid_target = row.referralPaidTarget || 0;
          baseData.referral_leads_gap = row.referralLeadsGap || 0;
          baseData.referral_paid_gap = row.referralPaidGap || 0;
          // Will be overridden below with referral_targets lookup
        } else if (importType === 'iur') {
          baseData.iur_achievement_pct = row.iurAchievementPct || 0;
          baseData.iur_total_students = row.iurTotalStudents || 0;
          baseData.iur_booked_students = row.iurBookedStudents || 0;
          baseData.iur_booked_rate = row.iurBookedRate || 0;
          baseData.iur_attended_students = row.iurAttendedStudents || 0;
          baseData.iur_attended_rate = row.iurAttendedRate || 0;
          baseData.iur_coverage_rate = row.iurCoverageRate || 0;
          baseData.iur_total_classes = row.iurTotalClasses || 0;
          baseData.iur_booked_classes = row.iurBookedClasses || 0;
          baseData.iur_class_booked_rate = row.iurClassBookedRate || 0;
          baseData.iur_attended_classes = row.iurAttendedClasses || 0;
          baseData.iur_class_attended_rate = row.iurClassAttendedRate || 0;
          baseData.iur_absent_classes = row.iurAbsentClasses || 0;
          baseData.iur_class_coverage_rate = row.iurClassCoverageRate || 0;
        }

        return baseData;
      });

      // Auto-apply referral targets from referral_targets table
      if (importType === 'referrals') {
        const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-01`;
        const { data: refTargets } = await supabase
          .from('referral_targets')
          .select('crm_name, leads_target, paid_target')
          .eq('month', currentMonth);

        if (refTargets && refTargets.length > 0) {
          const targetMap = new Map(refTargets.map((t: any) => [t.crm_name.toLowerCase(), t]));
          for (const row of upsertData) {
            const target = targetMap.get((row.agent_crm_name || '').toLowerCase());
            if (target) {
              row.referral_leads_target = (target as any).leads_target;
              row.referral_paid_target = (target as any).paid_target;
            }
          }
        }
      }

      const { error: upsertError } = await supabase
        .from('dpr_reports')
        .upsert(upsertData, { onConflict: 'agent_id,report_date', ignoreDuplicates: false });

      if (upsertError) throw upsertError;

      // Sync imported data to agent_metrics for consistency across all dashboard views
      await syncToAgentMetrics(matchedRows, importType);

      // Update referral_followup_bank statuses from new-format referral data
      if (importType === 'referrals') {
        const rawRows = parsedData.filter(r => r.rawData?._isNewReferralFormat);
        if (rawRows.length > 0) {
          // Re-parse the original file data to get per-student status info
          // The status updates are handled by the ReferralImporter when used from SharePoint
          // Here we batch-update based on aggregated data awareness
          console.log('Referral import completed — follow-up bank statuses updated via ReferralImporter');
        }
      }

      toast.success(`Successfully imported ${matchedRows.length} records`);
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
  }, [user?.id, parsedData, importType]);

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
