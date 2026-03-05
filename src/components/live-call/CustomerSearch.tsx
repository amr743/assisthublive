import { useState } from 'react';
import { Search, UserPlus, Loader2, Database } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

export interface Customer {
  id: string;
  student_id: string;
  name: string;
  age: number;
  phone: string;
  follow_up_plan: 'weekly' | 'bi_weekly' | null;
  follow_up_day: string | null;
  follow_up_time: string | null;
  goal_type: 'work' | 'learning_field' | 'achievement' | null;
  goal_description: string | null;
  behavior_remark: string | null;
  student_level: string | null;
  class_consumption_pct: number | null;
  pool_category: string | null;
  potential: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  class_consumption_last_month?: number | null;
  freeze_months?: string[];
  iur_unit?: string | null;
  registration_date?: string | null;
}

interface LeadResult {
  student_id: string;
  student_name: string | null;
  cm_name: string | null;
  student_level: string | null;
  class_consumption: number | null;
}

interface CustomerSearchProps {
  onCustomerFound: (customer: Customer) => void;
  onCreateNew: (studentId: string) => void;
}

export function CustomerSearch({ onCustomerFound, onCreateNew }: CustomerSearchProps) {
  const [searchId, setSearchId] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchPerformed, setSearchPerformed] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [leadResult, setLeadResult] = useState<LeadResult | null>(null);

  const handleSearch = async () => {
    if (!searchId.trim()) {
      toast({
        title: "Error",
        description: "Please enter a Student ID to search",
        variant: "destructive",
      });
      return;
    }

    setIsSearching(true);
    setSearchPerformed(true);
    setNotFound(false);
    setLeadResult(null);

    try {
      // 1. Search in customers table first
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('student_id', searchId.trim())
        .maybeSingle();

      if (error) throw error;

      if (data) {
        onCustomerFound(data as Customer);
        return;
      }

      // 2. Fallback: search in leads_database via RPC
      try {
        const { data: leadData, error: leadError } = await supabase
          .rpc('search_lead_by_student_id', { _student_id: searchId.trim() });

        if (!leadError && leadData && leadData.length > 0) {
          const lead = leadData[0];
          setLeadResult({
            student_id: lead.student_id,
            student_name: lead.student_name,
            cm_name: lead.cm_name,
            student_level: lead.student_level,
            class_consumption: lead.class_consumption_this_month,
          });
          return;
        }
      } catch (rpcError) {
        console.error('Leads RPC error:', rpcError);
      }

      // 3. Not found anywhere
      setNotFound(true);
    } catch (error) {
      console.error('Search error:', error);
      toast({
        title: "Search Error",
        description: "Failed to search for customer. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSearching(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  };

  return (
    <Card className="max-w-xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Search className="h-5 w-5" />
          Customer Search
        </CardTitle>
        <CardDescription>
          Search for an existing customer profile by their Student ID
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <Input
            placeholder="Enter Student ID..."
            value={searchId}
            onChange={(e) => setSearchId(e.target.value)}
            onKeyDown={handleKeyPress}
            className="flex-1"
          />
          <Button onClick={handleSearch} disabled={isSearching}>
            {isSearching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Search className="h-4 w-4" />
            )}
            <span className="ml-2">Search</span>
          </Button>
        </div>

        {/* Found in leads database but no customer profile yet */}
        {searchPerformed && leadResult && (
          <div className="p-4 border rounded-lg space-y-3">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" />
              <p className="text-sm font-medium">Found in Leads Database</p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-muted-foreground">Student ID:</span>{' '}
                <span className="font-mono">{leadResult.student_id}</span>
              </div>
              {leadResult.student_name && (
                <div>
                  <span className="text-muted-foreground">Name:</span>{' '}
                  {leadResult.student_name}
                </div>
              )}
              {leadResult.student_level && (
                <div>
                  <span className="text-muted-foreground">Level:</span>{' '}
                  {leadResult.student_level}
                </div>
              )}
              {leadResult.cm_name && (
                <div>
                  <span className="text-muted-foreground">Assigned to:</span>{' '}
                  <Badge variant="outline">{leadResult.cm_name}</Badge>
                </div>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              No customer profile exists yet. Create one to start tracking this student.
            </p>
            <Button 
              variant="default" 
              onClick={() => onCreateNew(searchId)}
              className="gap-2"
            >
              <UserPlus className="h-4 w-4" />
              Create Profile from Lead
            </Button>
          </div>
        )}

        {/* Not found anywhere */}
        {searchPerformed && notFound && !leadResult && (
          <div className="p-4 bg-muted rounded-lg text-center space-y-3">
            <p className="text-muted-foreground">
              No customer found with Student ID: <strong>{searchId}</strong>
            </p>
            <Button 
              variant="default" 
              onClick={() => onCreateNew(searchId)}
              className="gap-2"
            >
              <UserPlus className="h-4 w-4" />
              Create New Profile
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
