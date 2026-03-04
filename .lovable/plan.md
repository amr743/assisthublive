

## Plan: Persistent Customer Profile Overlay with Exit Button

### What
Convert the Customer Profile from a full-page route into a persistent slide-over panel that stays open while the user navigates to other pages. The panel only closes when the user explicitly clicks an "X" (Exit Profile) button at the top. This lets users browse the sidebar, check dashboards, etc., while keeping the profile open.

### Architecture

1. **New Context: `CustomerProfileContext`** — Global state holding the currently open customer ID (or `null`). Provides `openCustomerProfile(id)` and `closeCustomerProfile()` functions.

2. **New Overlay Component: `CustomerProfilePanel`** — A fixed right-side panel (or full overlay) rendered in `MainLayout`, outside the route `<main>`. It reads the context, loads the customer data when an ID is set, and renders the existing profile content. Has an "X" button at the top-right to close.

3. **Replace all `navigate('/customer/:id')` calls** — Instead of navigating to the route, call `openCustomerProfile(id)` from the context. This applies to:
   - `MyCustomers.tsx` (line 412)
   - `AssignedCustomersTab.tsx` (line 298)
   - `TeamCustomersTab.tsx` (line 339)
   - `RecentInteractionsCard.tsx` (line 43)
   - `StartLiveCall.tsx` (line 182)
   - `UniversalSearch.tsx` (line 79)

4. **Keep the `/customer/:id` route** as a fallback (e.g. direct URL access), but have it auto-open the panel and redirect back to the previous page.

### Files to Create/Modify

| File | Change |
|------|--------|
| `src/contexts/CustomerProfileContext.tsx` | **New** — context with `openCustomerId`, `openCustomerProfile()`, `closeCustomerProfile()` |
| `src/components/customers/CustomerProfilePanel.tsx` | **New** — fixed overlay panel rendering CustomerProfileCard, CaseRemarks, FollowUpScheduler, etc. with X button |
| `src/components/layout/MainLayout.tsx` | Render `<CustomerProfilePanel />` alongside `<main>` |
| `src/App.tsx` | Wrap with `CustomerProfileProvider` |
| `src/pages/CustomerProfile.tsx` | Convert to a redirect — reads `:id`, calls `openCustomerProfile(id)`, navigates back |
| `src/pages/MyCustomers.tsx` | Replace `navigate('/customer/...')` with `openCustomerProfile(id)` |
| `src/components/customers/AssignedCustomersTab.tsx` | Same replacement |
| `src/components/customers/TeamCustomersTab.tsx` | Same replacement |
| `src/components/home/RecentInteractionsCard.tsx` | Same replacement |
| `src/pages/StartLiveCall.tsx` | Same replacement |
| `src/components/layout/UniversalSearch.tsx` | Same replacement |

### Panel UI
- Fixed position, right side, ~60-70% width, full height, z-50, with backdrop
- Sticky header bar with customer name + prominent "X" close button
- Scrollable body with existing profile content (profile card, remarks, follow-up, fixed schedule, IUR booking, submit ticket, start call)
- Panel persists across route changes since it lives in MainLayout outside `<Routes>`

