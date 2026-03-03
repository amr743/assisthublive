import { useState, useEffect } from 'react';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { CalendarIcon, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

interface IURBookingDialogProps {
  customerId: string;
  customerName: string;
  iurUnit: string | null;
}

interface AvailableSlot {
  id: string;
  slot_date: string;
  slot_time: string;
  unit_number: number;
}

export function IURBookingDialog({ customerId, customerName, iurUnit }: IURBookingDialogProps) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [weekNumber, setWeekNumber] = useState<string>('');
  const [availableSlots, setAvailableSlots] = useState<AvailableSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const [isBooking, setIsBooking] = useState(false);

  const unitNum = iurUnit ? parseInt(iurUnit.replace(/\D/g, '')) || null : null;

  useEffect(() => {
    if (open && user && unitNum) {
      loadAvailableSlots();
    }
  }, [open, user, unitNum]);

  const loadAvailableSlots = async () => {
    if (!user || !unitNum) return;
    setIsLoading(true);
    try {
      const now = new Date();
      const start = format(startOfMonth(now), 'yyyy-MM-dd');
      const end = format(endOfMonth(now), 'yyyy-MM-dd');

      const { data, error } = await supabase
        .from('iur_slots')
        .select('*')
        .eq('user_id', user.id)
        .eq('unit_number', unitNum)
        .gte('slot_date', start)
        .lte('slot_date', end)
        .order('slot_date')
        .order('slot_time');

      if (error) throw error;
      setAvailableSlots((data || []) as AvailableSlot[]);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredSlots = weekNumber
    ? availableSlots.filter(slot => {
        const day = new Date(slot.slot_date + 'T00:00:00').getDate();
        const wk = Math.ceil(day / 7);
        return wk === parseInt(weekNumber);
      })
    : availableSlots;

  const handleBook = async () => {
    if (!user || !selectedSlot || !weekNumber) return;
    setIsBooking(true);
    try {
      const { error } = await supabase.from('iur_bookings').insert({
        slot_id: selectedSlot,
        customer_id: customerId,
        booked_by: user.id,
        week_number: parseInt(weekNumber),
      });
      if (error) throw error;
      toast({
        title: 'IUR Booking Confirmed',
        description: `${customerName} booked for Unit ${unitNum}, Week ${weekNumber}`,
      });
      setOpen(false);
      setWeekNumber('');
      setSelectedSlot('');
    } catch (e: any) {
      toast({ title: 'Booking Error', description: e.message, variant: 'destructive' });
    } finally {
      setIsBooking(false);
    }
  };

  

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <CalendarIcon className="h-4 w-4" />
          IUR Booking
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>IUR Booking — {customerName}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="text-sm text-muted-foreground">IUR Unit:</span>
            {iurUnit ? (
              <Badge variant="secondary">{iurUnit}</Badge>
            ) : (
              <Badge variant="outline" className="text-muted-foreground">No IUR unit assigned</Badge>
            )}
          </div>

          {!iurUnit && (
            <p className="text-sm text-muted-foreground">This customer has no IUR unit assigned. IUR units are set via the admin IUR report import on the My Customers page.</p>
          )}

          <div>
            <label className="text-sm font-medium">Select Week</label>
            <Select value={weekNumber} onValueChange={(v) => { setWeekNumber(v); setSelectedSlot(''); }}>
              <SelectTrigger><SelectValue placeholder="Choose week..." /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Week 1 (Days 1–7)</SelectItem>
                <SelectItem value="2">Week 2 (Days 8–14)</SelectItem>
                <SelectItem value="3">Week 3 (Days 15–21)</SelectItem>
                <SelectItem value="4">Week 4 (Days 22–end)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {weekNumber && (
            <div>
              <label className="text-sm font-medium">Available Slot</label>
              {isLoading ? (
                <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>
              ) : filteredSlots.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No Unit {unitNum} slots available in Week {weekNumber}. Create slots on the Intensive Unit Review page first.
                </p>
              ) : (
                <Select value={selectedSlot} onValueChange={setSelectedSlot}>
                  <SelectTrigger><SelectValue placeholder="Choose a slot..." /></SelectTrigger>
                  <SelectContent>
                    {filteredSlots.map(slot => (
                      <SelectItem key={slot.id} value={slot.id}>
                        {format(new Date(slot.slot_date + 'T00:00:00'), 'EEE, MMM d')} at {slot.slot_time.slice(0, 5)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={handleBook} disabled={isBooking || !selectedSlot || !weekNumber}>
            {isBooking ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Confirm Booking
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
