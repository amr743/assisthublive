

## Plan: Add "Ask for Leave" Feature to Fixed Schedule Calendar

### Overview
Add a one-click "Ask for Leave" button that lets the agent select a date range for a student's leave. Leave dates will suppress recurring schedule entries on those days, visually marking them on the calendar.

### Data Model Change
Extend the `FixedScheduleData` interface to include a `leavePeriods` array stored alongside existing data in the `fixed_schedule_data` JSON column (no DB migration needed):

```typescript
interface LeavePeriod {
  startDate: string; // yyyy-MM-dd
  endDate: string;   // yyyy-MM-dd
  reason?: string;
}

interface FixedScheduleData {
  recurringRules: RecurringRule[];
  manualClasses: ClassEntry[];
  leavePeriods: LeavePeriod[];  // NEW
}
```

### Changes to `src/components/live-call/FixedScheduleCalendar.tsx`

1. **New state**: `leavePeriods`, `isLeaveDialogOpen`, `leaveStart`, `leaveEnd`, `leaveReason`

2. **"Ask for Leave" button** in the card header (next to Save) — opens a Dialog with two date pickers (start/end) and an optional reason field

3. **Filter logic in `classMap` memo**: Check each date against `leavePeriods` — if a date falls within any leave period, skip its recurring entries (effectively removing classes on leave days)

4. **Calendar visual**: Days on leave show a "Leave" badge with a muted/striped background instead of class slots

5. **Leave periods list**: Below the recurring rules section, show active leave periods as removable badges (similar to recurring rules display)

6. **Save integration**: Include `leavePeriods` in the `saveScheduleData` payload — no DB changes needed since it's stored in the existing JSON column

### Files to Modify
| File | Change |
|------|--------|
| `src/components/live-call/FixedScheduleCalendar.tsx` | Add leave periods state, dialog, filtering logic, and visual indicators |

