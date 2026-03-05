

## Plan: Fix Registration Date Parsing & Pool Display

### Root Cause
All existing `registration_date` values were set to `2026-03-05` (today) by the backfill migration that used `created_at::date` as a fallback. The real registration dates from the Excel file were never stored because the column didn't exist during previous imports.

The pool calculation logic itself is correct. The data just needs to be re-imported.

### Issue: Date Format Parsing
There's also a risk with date parsing. If Excel stores registration dates as strings in `DD-MM-YYYY` format (e.g., `17-08-2024`), JavaScript's `new Date("17-08-2024")` may misinterpret or reject it. SheetJS typically converts Excel date cells to JS Date objects automatically, but text-formatted date cells need explicit DD-MM-YYYY parsing.

### Changes

**1. Fix date parsing in LeadsImporter (`src/components/sharepoint/LeadsImporter.tsx`)**
- Add explicit DD-MM-YYYY and DD/MM/YYYY parsing fallback when `new Date(regDateRaw)` fails or when the raw value matches a DD-MM-YYYY pattern
- Handle SheetJS serial number dates (already works via `raw: true`)

```typescript
// Enhanced date parsing with DD-MM-YYYY support
if (regDateRaw) {
  let d: Date | null = null;
  const raw = String(regDateRaw).trim();
  // Try DD-MM-YYYY or DD/MM/YYYY
  const ddmmMatch = raw.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})$/);
  if (ddmmMatch) {
    d = new Date(Number(ddmmMatch[3]), Number(ddmmMatch[2]) - 1, Number(ddmmMatch[1]));
  } else {
    d = new Date(regDateRaw);
  }
  if (d && !isNaN(d.getTime())) {
    registrationDate = d.toISOString().split('T')[0];
  }
}
```

**2. Fix `computePoolCategory` in `src/lib/poolUtils.ts`**
- Handle negative monthsDiff (future dates) — already handled with `<= 0` returning M0, which is correct.

**3. No database migration needed** — the SQL function and trigger are correct. The user will re-import the Excel file to populate correct registration dates.

### Files to modify
| File | Change |
|------|--------|
| `src/components/sharepoint/LeadsImporter.tsx` | Add DD-MM-YYYY date parsing fallback |

### After implementation
Re-import the leads Excel file from the SharePoint Database page. The correct registration dates will be stored, and pools will display as:
- `59011667` (reg: 17-08-2024) → **PERIOD** (7+ months ago)
- `62425431` (reg: 01-02-2026) → **M1** (1 month ago)  
- `62404245` (reg: 29-01-2026) → **M1** (1 month ago from March — Jan is 2 months back = UPGRADE)
- `62603493` (reg: 01-03-2026) → **M0** (current month)

Wait — per your examples: `62404245` with reg date `29-01-2026` should be **UPGRADE** (2 months ago: Jan → Mar). And `62425431` with reg date `01-02-2026` should be **M1** (1 month ago: Feb → Mar). The current formula handles this correctly since it uses calendar month difference, not day-based.

