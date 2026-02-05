import { useState } from 'react';
import { GraduationCap, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

interface StudentSelectorProps {
  value: string;
  studentName: string;
  customerId: string | null;
  onChange: (studentId: string, studentName: string, customerId: string | null) => void;
}

export function StudentSelector({ value, studentName, customerId, onChange }: StudentSelectorProps) {
  const [searchInput, setSearchInput] = useState(value);
  const [isSearching, setIsSearching] = useState(false);

  const handleSearch = async () => {
    if (!searchInput.trim()) return;

    setIsSearching(true);
    try {
      // First check if customer exists in our customers table
      const { data, error } = await supabase
        .from('customers')
        .select('id, student_id, name')
        .eq('student_id', searchInput.trim())
        .single();

      if (error && error.code !== 'PGRST116') throw error;

      if (data) {
        onChange(data.student_id, data.name, data.id);
        toast({
          title: 'Student found',
          description: `${data.name} (${data.student_id})`,
        });
      } else {
        // Try to find in leads database using secure RPC function
        const { data: leadData, error: leadError } = await supabase
          .rpc('search_lead_by_student_id', { _student_id: searchInput.trim() });

        if (leadError) throw leadError;

        if (leadData && leadData.length > 0) {
          const lead = leadData[0];
          onChange(lead.student_id, lead.student_name || '', null);
          toast({
            title: 'Lead found',
            description: `${lead.student_name || 'Unknown'} (${lead.student_id}) - From leads database`,
          });
        } else {
          onChange(searchInput.trim(), '', null);
          toast({
            title: 'Student not found',
            description: 'Using entered ID. Student profile not found in system.',
            variant: 'default',
          });
        }
      }
    } catch (error) {
      console.error('Error searching student:', error);
      toast({
        title: 'Search error',
        description: 'Failed to search for student.',
        variant: 'destructive',
      });
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="space-y-2">
      <Label className="flex items-center gap-2">
        <GraduationCap className="h-4 w-4" />
        Student ID
      </Label>
      <div className="flex gap-2">
        <Input
          placeholder="Enter student ID"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
        />
        <Button variant="outline" size="icon" onClick={handleSearch} disabled={isSearching}>
          <Search className="h-4 w-4" />
        </Button>
      </div>
      {studentName && (
        <p className="text-sm text-muted-foreground">
          Found: <span className="font-medium text-foreground">{studentName}</span>
        </p>
      )}
    </div>
  );
}
