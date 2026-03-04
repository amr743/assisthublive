import { useState, useEffect } from 'react';
import { X, Phone, Loader2, Minus, Maximize2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { CustomerProfileCard } from '@/components/live-call/CustomerProfileCard';
import { CaseRemarks } from '@/components/live-call/CaseRemarks';
import { FollowUpScheduler } from '@/components/live-call/FollowUpScheduler';
import { SubmitTicketDialog } from '@/components/live-call/SubmitTicketDialog';
import { IURBookingDialog } from '@/components/live-call/IURBookingDialog';
import { FixedScheduleCalendar } from '@/components/live-call/FixedScheduleCalendar';
import { useCustomerProfile } from '@/contexts/CustomerProfileContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import type { Customer } from '@/components/live-call/CustomerSearch';
import { useNavigate } from 'react-router-dom';

interface Remark {
  id: string;
  remark_text: string;
  created_at: string;
  agent_id: string;
}

export function CustomerProfilePanel() {
  const { openCustomerId, isMinimized, closeCustomerProfile, toggleMinimize } = useCustomerProfile();
  const navigate = useNavigate();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [remarks, setRemarks] = useState<Remark[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (openCustomerId) {
      setIsLoading(true);
      setCustomer(null);
      setRemarks([]);
      loadCustomer(openCustomerId);
      loadRemarks(openCustomerId);
    }
  }, [openCustomerId]);

  // Escape key to close
  useEffect(() => {
    if (!openCustomerId || isMinimized) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeCustomerProfile();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [openCustomerId, isMinimized, closeCustomerProfile]);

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
      toast({ title: "Error", description: "Failed to load customer profile", variant: "destructive" });
      closeCustomerProfile();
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
    if (openCustomerId) {
      closeCustomerProfile();
      navigate(`/start-live-call?customerId=${openCustomerId}`);
    }
  };

  if (!openCustomerId) return null;

  // Minimized tab
  if (isMinimized) {
    return (
      <div className="fixed bottom-4 right-4 z-50 flex items-center gap-2 bg-card border border-border rounded-lg shadow-lg px-4 py-2.5 animate-in slide-in-from-bottom-2 duration-200">
        <span className="text-sm font-medium text-foreground truncate max-w-[140px]">
          {customer?.name || 'Customer'}
        </span>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={toggleMinimize}>
          <Maximize2 className="h-3.5 w-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="h-7 w-7" onClick={closeCustomerProfile}>
          <X className="h-3.5 w-3.5" />
        </Button>
      </div>
    );
  }

  // Expanded panel
  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-50 bg-black/60 animate-in fade-in-0 duration-200" onClick={toggleMinimize} />

      {/* Panel */}
      <div className="fixed inset-y-0 right-0 z-50 w-full sm:w-[65vw] bg-background border-l border-border shadow-lg flex flex-col animate-in slide-in-from-right duration-300">
        {/* Sticky Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-card shrink-0">
          <h2 className="text-lg font-semibold text-foreground">
            {isLoading ? 'Loading...' : customer?.name || 'Customer Profile'}
          </h2>
          <div className="flex items-center gap-2">
            {customer && (
              <>
                <SubmitTicketDialog customerId={customer.id} />
                <IURBookingDialog customerId={customer.id} customerName={customer.name} iurUnit={customer.iur_unit} />
                <Button size="sm" onClick={handleStartCall} className="gap-1.5">
                  <Phone className="h-3.5 w-3.5" />
                  Start Call
                </Button>
              </>
            )}
            <Button variant="ghost" size="icon" onClick={toggleMinimize} title="Minimize">
              <Minus className="h-5 w-5" />
            </Button>
            <Button variant="ghost" size="icon" onClick={closeCustomerProfile} title="Exit Profile (Esc)">
              <X className="h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* Body */}
        <ScrollArea className="flex-1">
          <div className="p-6">
            {isLoading ? (
              <div className="flex items-center justify-center min-h-[300px]">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : customer ? (
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
                <div className="space-y-6">
                  <CustomerProfileCard customer={customer} onUpdate={setCustomer} />
                  <FollowUpScheduler customerId={customer.id} customerName={customer.name} />
                </div>
                <div className="xl:col-span-2 space-y-6">
                  <CaseRemarks customerId={customer.id} remarks={remarks} onRemarksChange={setRemarks} />
                  <FixedScheduleCalendar customerId={customer.id} freezeMonths={customer.freeze_months || []} />
                </div>
              </div>
            ) : null}
          </div>
        </ScrollArea>
      </div>
    </>
  );
}
