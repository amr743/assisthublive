
-- IUR availability slots created by agents
CREATE TABLE public.iur_slots (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  slot_date DATE NOT NULL,
  slot_time TIME NOT NULL,
  unit_number INTEGER NOT NULL CHECK (unit_number >= 1 AND unit_number <= 18),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- IUR bookings linking customers to slots
CREATE TABLE public.iur_bookings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  slot_id UUID NOT NULL REFERENCES public.iur_slots(id) ON DELETE CASCADE,
  customer_id UUID NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  booked_by UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_number INTEGER NOT NULL CHECK (week_number >= 1 AND week_number <= 4),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- RLS on iur_slots
ALTER TABLE public.iur_slots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own slots"
  ON public.iur_slots FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Authenticated can view all slots"
  ON public.iur_slots FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- RLS on iur_bookings
ALTER TABLE public.iur_bookings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can manage own bookings"
  ON public.iur_bookings FOR ALL
  USING (auth.uid() = booked_by)
  WITH CHECK (auth.uid() = booked_by);

CREATE POLICY "Authenticated can view all bookings"
  ON public.iur_bookings FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- Index for fast lookups
CREATE INDEX idx_iur_slots_user_date ON public.iur_slots(user_id, slot_date);
CREATE INDEX idx_iur_bookings_slot ON public.iur_bookings(slot_id);
CREATE INDEX idx_iur_bookings_customer ON public.iur_bookings(customer_id);
