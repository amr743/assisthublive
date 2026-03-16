

# Plan: Fix Team IUR Percentage to Reflect Weighted Class Coverage

## Problem

The team IUR percentage (in `TeamPerformanceDashboard.tsx`, lines 44-49) currently computes a simple average of each agent's `iur_class_coverage_rate`. This treats an agent with 5 students the same as one with 50 students, giving an inaccurate team-wide picture.

## Fix

Replace the simple average with a **student-weighted calculation**: sum all agents' attended students divided by sum of all agents' total students, multiplied by 100. This reflects the true overall team class coverage rate.

### File: `src/components/dashboard/TeamPerformanceDashboard.tsx`

**Change the `useEffect` on lines 44-50** from:

```typescript
// Current: simple average
const iurValues = dprData.map(d => d.iur_class_coverage_rate || ...);
const avg = iurValues.reduce((sum, v) => sum + v, 0) / iurValues.length;
```

To:

```typescript
// New: weighted by total students per agent
const totalStudents = dprData.reduce((sum, d) => sum + (d.iur_total_students || 0), 0);
const attendedStudents = dprData.reduce((sum, d) => sum + (d.iur_attended_students || 0), 0);
const weightedIUR = totalStudents > 0 ? (attendedStudents / totalStudents) * 100 : 0;
setMetrics(prev => ({ ...prev, avgIUR: Math.round(weightedIUR) }));
```

Also update the IUR card subtitle to show the totals (e.g., "X / Y students covered") for transparency.

**One file changed.** No database changes needed — all required fields (`iur_total_students`, `iur_attended_students`) already exist in `dpr_reports` and are mapped into `dprData`.

