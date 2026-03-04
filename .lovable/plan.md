

## Plan: Minimize/Collapse, Escape Key, and Testing for Customer Profile Panel

### Changes

**1. Add `isMinimized` state to context** (`src/contexts/CustomerProfileContext.tsx`)
- Add `isMinimized: boolean`, `toggleMinimize()` to the context interface and provider.

**2. Update CustomerProfilePanel** (`src/components/customers/CustomerProfilePanel.tsx`)
- Replace the `Sheet` approach with a custom fixed-position panel that supports two states:
  - **Expanded**: Current full panel (65vw, right side, full height)
  - **Minimized**: Small tab fixed to bottom-right corner showing customer name + expand button
- Add a minimize button (e.g., `Minus` or `ChevronDown` icon) next to the X button in the header.
- Add `useEffect` with `keydown` listener for `Escape` to call `closeCustomerProfile()` (only when panel is open and not minimized).
- When minimized, render a compact bar (~200px wide) at bottom-right with customer name, expand button, and X close button.

**3. Panel behavior**
- Minimized tab persists across navigation (same as expanded panel).
- Clicking the minimized tab restores the full panel.
- Escape closes the panel entirely (not just minimize).
- The overlay/backdrop only shows when expanded, not when minimized.

### Files to Modify

| File | Change |
|------|--------|
| `src/contexts/CustomerProfileContext.tsx` | Add `isMinimized`, `toggleMinimize` |
| `src/components/customers/CustomerProfilePanel.tsx` | Replace Sheet with custom panel, add minimize state, add Escape keydown listener |

