

# Plan: Add Confirm Button for Edits

## Change

Make the Save/Cancel buttons in the edit row more prominent with labeled text instead of just small icons.

### File: `src/components/dashboard/ReferralFollowUpBank.tsx`

**Lines 389-393** — Replace the small icon-only buttons with clearly labeled "Confirm" and "Cancel" buttons:

```tsx
<div className="flex gap-2">
  <Button size="sm" variant="default" onClick={saveEdit}>
    <Save className="h-3 w-3 mr-1" /> Confirm
  </Button>
  <Button size="sm" variant="outline" onClick={() => setEditingId(null)}>
    <X className="h-3 w-3 mr-1" /> Cancel
  </Button>
</div>
```

This makes the save action explicit and harder to miss, with a green-styled "Confirm" button and a visible "Cancel" button.

