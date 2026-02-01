import { useState } from 'react';
import { Search, UserPlus, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
  created_by: string;
  created_at: string;
  updated_at: string;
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

    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('student_id', searchId.trim())
        .maybeSingle();

      if (error) throw error;

      if (data) {
        onCustomerFound(data as Customer);
      } else {
        setNotFound(true);
      }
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
            onKeyPress={handleKeyPress}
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

        {searchPerformed && notFound && (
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
