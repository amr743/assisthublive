

## Plan: Full-Screen Customer Profile Panel

### What
Change the expanded customer profile panel from a 65vw right-side overlay to a full-screen overlay covering the entire viewport.

### How

**Single file change**: `src/components/customers/CustomerProfilePanel.tsx`

- Change the panel container class from `fixed inset-y-0 right-0 z-50 w-full sm:w-[65vw]` to `fixed inset-0 z-50` so it covers the full screen on all devices.
- Remove `border-l` since it's no longer a side panel.
- Keep the backdrop, minimize, escape key, and all existing functionality intact.

