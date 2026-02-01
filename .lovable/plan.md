

# Add Age & Phone Fields + Customer Profile Page

## Overview
Add required age and phone number fields to customer profiles and create a dedicated customer profile page that displays after profile creation.

---

## Database Changes

### New Columns for `customers` Table
```sql
ALTER TABLE customers ADD COLUMN age integer NOT NULL DEFAULT 18;
ALTER TABLE customers ADD COLUMN phone text NOT NULL DEFAULT '';
ALTER TABLE customers ALTER COLUMN age DROP DEFAULT;
ALTER TABLE customers ALTER COLUMN phone DROP DEFAULT;
```

---

## Frontend Changes

### 1. Update Customer Interface
**File:** `src/components/live-call/CustomerSearch.tsx`

Add `age: number` and `phone: string` to the Customer interface.

### 2. Update CustomerProfileForm
**File:** `src/components/live-call/CustomerProfileForm.tsx`

- Add age field (number input, required, 1-120 validation)
- Add phone field (text input, required, min 10 characters)
- Include in Zod schema validation
- Include in database insert

### 3. Update CustomerProfileCard
**File:** `src/components/live-call/CustomerProfileCard.tsx`

- Display age with Clock icon
- Display phone with Phone icon
- Show in Basic Info section

### 4. Create Customer Profile Page
**New File:** `src/pages/CustomerProfile.tsx`

- Load customer by ID from URL params (`/customer/:id`)
- Display CustomerProfileCard
- Show case remarks history
- Include FollowUpScheduler
- Add "Start Call" button to initiate call for this customer
- Handle `callType` URL param if coming from live call flow

### 5. Update App.tsx
**File:** `src/App.tsx`

Add new route:
```typescript
<Route path="/customer/:id" element={
  <ProtectedRoute>
    <MainLayout><CustomerProfile /></MainLayout>
  </ProtectedRoute>
} />
```

### 6. Update StartLiveCall Flow
**File:** `src/pages/StartLiveCall.tsx`

- After customer creation, redirect to `/customer/:id?callType=...`
- Handle returning from customer profile page with URL params
- Support pre-selected customer when starting call flow

---

## User Flow

```text
Create Customer Form (with age + phone required)
        │
        ▼ (Submit)
┌─────────────────────────┐
│  Customer Profile Page  │
│  /customer/:id          │
├─────────────────────────┤
│  • Name, Age, Phone     │
│  • Follow-up Plan       │
│  • Goals                │
│  • Behavior Remark      │
│  • Case Remarks History │
│                         │
│  [Start Call] [Ticket]  │
└─────────────────────────┘
        │
        ▼ (Start Call)
    Active Call Interface
```

---

## Validation Rules

| Field | Type | Validation |
|-------|------|------------|
| Age | integer | Required, 1-120 |
| Phone | text | Required, min 10 chars |

---

## Files Summary

| File | Action |
|------|--------|
| `supabase/migrations/...` | CREATE - Add age & phone columns |
| `src/components/live-call/CustomerSearch.tsx` | MODIFY - Update Customer interface |
| `src/components/live-call/CustomerProfileForm.tsx` | MODIFY - Add age/phone fields |
| `src/components/live-call/CustomerProfileCard.tsx` | MODIFY - Display age/phone |
| `src/pages/CustomerProfile.tsx` | CREATE - New dedicated page |
| `src/App.tsx` | MODIFY - Add route for /customer/:id |
| `src/pages/StartLiveCall.tsx` | MODIFY - Redirect after creation |

