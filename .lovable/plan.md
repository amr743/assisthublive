

## Plan: Fix `class_consumption_last_month` Not Being Parsed from Excel

### Root Cause
The data in both `leads_database` and `customers` tables has `class_consumption_last_month = 0` for all records. The database trigger (`sync_lead_to_customer`) and the upsert code are both correct. The problem is in the **Excel column header matching** — the uploaded Excel file likely uses a column name that doesn't match the three variants currently checked:
- `classconsumptionlastmonth`
- `class_consumption_last_month`
- `Class consumption last month`

For example, the file might use headers like `"Class Consumption Last Month"` with mixed casing, or `"CC Last Month"`, or the column might be on a different sheet.

### Changes

**File: `src/components/sharepoint/LeadsImporter.tsx`**

1. **Expand column name variants** for `class_consumption_last_month` matching (line 58-62). Add more common header patterns:
   - `lastmonthconsumption`, `consumptionlastmonth`, `lastmonth`, `cclastmonth`, `classconslastmonth`, `lastmonthclassconsumption`

2. **Add diagnostic header logging** — after parsing, show the detected raw headers in the preview section so users can verify their columns are being matched. Add a small "Detected Headers" collapsible section that lists all raw column headers from the uploaded file, highlighting which ones matched to known fields and which didn't.

3. **Add smart column detection fallback** — if the explicit key match fails, scan all column headers for any that contain both "last" and "month" (after normalization) as a fuzzy fallback for consumption last month.

**File: `src/hooks/useFileParser.ts`**

4. **Scan all sheets** (not just the first) — iterate `workbook.SheetNames` and merge rows from all sheets that share the same header structure, or let the user pick the sheet. This ensures data isn't missed if it's on a non-first sheet.

### Technical Details

The `findValue` helper normalizes keys by stripping underscores, spaces, and special chars then comparing lowercase. The fix adds a broader set of normalized variants plus a fuzzy fallback:

```typescript
// Expanded variants
const consumptionLastMonth = parseFloat(findValue(row, [
  'classconsumptionlastmonth',
  'class_consumption_last_month',
  'Class consumption last month',
  'lastmonthconsumption',
  'consumptionlastmonth',
  'cclastmonth',
  'lastmonthclassconsumption',
]) || '0') || 0;

// Fuzzy fallback: find any column containing "last" and "month"
if (consumptionLastMonth === 0) {
  const fuzzyKey = Object.keys(row).find(k => {
    const n = normalize(k);
    return n.includes('last') && n.includes('month') && (n.includes('class') || n.includes('consumption'));
  });
  if (fuzzyKey) consumptionLastMonth = parseFloat(row[fuzzyKey] || '0') || 0;
}
```

### Files Changed

| File | Change |
|------|--------|
| `src/components/sharepoint/LeadsImporter.tsx` | Expand column name variants, add fuzzy fallback, show detected headers in preview |
| `src/hooks/useFileParser.ts` | Scan all Excel sheets instead of only the first |

