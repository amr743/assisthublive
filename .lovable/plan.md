

## Plan: Multi-Select Recurring Days + 30-Min Fixed Slots (24hr availability)

### Summary
Three changes to `src/components/live-call/FixedScheduleCalendar.tsx`:

### 1. Allow Multiple Days in One Recurring Rule Setup
Replace the single day `Select` with a multi-select using checkboxes. Users select multiple weekdays at once, pick one start time, and clicking "Add" creates a recurring rule for each selected day simultaneously.

- Replace `newRuleDay: string` with `newRuleDays: string[]` (array)
- Render weekday checkboxes instead of a single `Select` dropdown
- `addRecurringRule` loops over `newRuleDays` and creates one rule per day (skipping days that already have rules)

### 2. Remove End Time — Classes Are Always 30 Minutes
- Remove the `endTime` field from `RecurringRule` interface (keep for backward compat but auto-calculate)
- Remove the "End" time `Select` from the recurring rule form
- Remove the "End" time `Select` from the manual booking popover
- Auto-calculate end time as `startTime + 30 min` for display labels (e.g., "09:00 – 09:30")
- Remove `selectedEndTime` and `newRuleEnd` state variables
- Helper function: `getEndTime(start: string) => string` adds 30 minutes

### 3. Expand Time Slots to Full 24 Hours
Replace the current `TIME_OPTIONS` (08:00–21:00) with 48 half-hour slots covering 00:00–23:30.

### File Changed
| File | Change |
|------|--------|
| `src/components/live-call/FixedScheduleCalendar.tsx` | Multi-day select, remove end time inputs, auto 30-min duration, 24hr slots |

