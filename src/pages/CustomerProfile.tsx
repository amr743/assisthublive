import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Phone, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CustomerProfileCard } from '@/components/live-call/CustomerProfileCard';
import { CaseRemarks } from '@/components/live-call/CaseRemarks';
import { FollowUpScheduler } from '@/components/live-call/FollowUpScheduler';
import { SubmitTicketDialog } from '@/components/live-call/SubmitTicketDialog';
import { IURBookingDialog } from '@/components/live-call/IURBookingDialog';
import { FixedScheduleCalendar } from '@/components/live-call/FixedScheduleCalendar';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import type { Customer } from '@/components/live-call/CustomerSearch';

interface Remark {
  id: string;
  remark_text: string;
  created_at: string;
  agent_id: string;
}

export default function CustomerProfile() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const callType = searchParams.get('callType');
  
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [remarks, setRemarks] = useState<Remark[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (id) {
      loadCustomer(id);
      loadRemarks(id);
    }
  }, [id]);

  const loadCustomer = async (customerId: string) => {
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('id', customerId)
        .single();

      if (error) throw error;
      setCustomer(data as Customer);
    } catch (error) {
      console.error('Load customer error:', error);
      toast({
        title: "Error",
        description: "Failed to load customer profile",
        variant: "destructive",
      });
      navigate('/start-live-call');
    } finally {
      setIsLoading(false);
    }
  };

  const loadRemarks = async (customerId: string) => {
    try {
      const { data, error } = await supabase
        .from('customer_remarks')
        .select('*')
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setRemarks(data as Remark[]);
    } catch (error) {
      console.error('Load remarks error:', error);
    }
  };

  const handleStartCall = () => {
    if (callType) {
      // Navigate to start-live-call with pre-selected customer and call type
      navigate(`/start-live-call?customerId=${id}&callType=${callType}`);
    } else {
      navigate(`/start-live-call?customerId=${id}`);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!customer) {
    return null;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-foreground">Customer Profile</h1>
            <p className="text-muted-foreground">View and manage customer information</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <SubmitTicketDialog customerId={customer.id} />
          <IURBookingDialog 
            customerId={customer.id} 
            customerName={customer.name} 
            iurUnit={customer.iur_unit} 
          />
          <Button onClick={handleStartCall} className="gap-2">
            <Phone className="h-4 w-4" />
            Start Call
          </Button>
        </div>
      </div>

      {/* Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Profile & Follow-up */}
        <div className="space-y-6">
          <CustomerProfileCard 
            customer={customer}
            onUpdate={setCustomer}
          />
          <FollowUpScheduler customerId={customer.id} customerName={customer.name} />
        </div>

        {/* Right Column - Case Remarks + Fixed Schedule (spans 2 columns on lg) */}
        <div className="lg:col-span-2 space-y-6">
          <CaseRemarks 
            customerId={customer.id}
            remarks={remarks}
            onRemarksChange={setRemarks}
          />
          <FixedScheduleCalendar customerId={customer.id} freezeMonths={customer.freeze_months || []} />
        </div>
      </div>
    </div>
  );
}
