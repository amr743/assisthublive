

## Plan: Multiple Manual Slots Per Day in Fixed Schedule

### Problem
Currently, `classMap` is a `Record<string, ClassEntry>` — one entry per date. Manual bookings overwrite each other (`prev.filter(c => c.date !== bookingDay)` removes existing ones), and recurring entries also only take the first matching rule per day.

### Changes (single file: `FixedScheduleCalendar.tsx`)

1. **Change `classMap` from `Record<string, ClassEntry>` to `Record<string, ClassEntry[]>`**
   - `recurringEntries` builds arrays per date (supports multiple recurring rules on same day too)
   - Manual classes are appended to the array, not replacing

2. **Update `confirmBooking`** — append new entry instead of replacing:
   ```
   setManualClasses(prev => [...prev, entry]);  // no more .filter(c => c.date !== bookingDay)
   ```

3. **Update `removeClass`** — remove by date+time combo instead of just date:
   ```
   prev.filter(c => !(c.date === dateKey && c.time === time))
   ```

4. **Update calendar cell rendering** — render an array of entries per day instead of a single entry, and always show "Book a class" button (even when slots exist) so users can add more

5. **Update `recurringEntries` memo** — push all matching rules per day into an array, not just the first one

No database or schema changes needed — `manualClasses` is already stored as a JSON array in `fixed_schedule_data`.

