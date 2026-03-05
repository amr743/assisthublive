

## Plan: Notification Click-to-Navigate + Sound Indicator

### 1. Sound active indicator on bell icon

Add a small speaker icon (`Volume2` from lucide) next to the bell when `gestureUnlockedRef` is true and `sound_alerts` is enabled. Before the first click, show a subtle `VolumeX` or tooltip hint ("Click to enable sound alerts").

Track `gestureUnlocked` as state (not just ref) so it triggers a re-render to show the indicator.

### 2. Click-to-navigate on notification items

Add a `handleNotificationClick(n: Notification)` function that:
- Marks the notification as read
- Closes the popover
- Navigates using `useNavigate()` from react-router-dom based on notification type:

| Notification Type | Navigation Target |
|---|---|
| `ticket_assigned`, `ticket_submitted`, `ticket_update` | `/tickets` |
| `lead_reallocated` | `/customer/{source_id}` (source_id = customer ID) |
| `lead_imported` | `/my-customers` |
| `task_start`, `task_due` | `/planner` |
| `plan_published` | `/planner` |
| `chat_message` | `/team-chat` |
| `coaching_booked` | `/coaching-hub` |
| `follow_up_due` | `/planner` |

The `source_type` and `source_id` fields on the notification row provide context. For leads, the trigger already stores the customer ID as `source_id`. For tickets, `source_id` holds the ticket ID. The navigation will use these where available.

Make each notification row a clickable element with `cursor-pointer` styling and a subtle arrow indicator.

### 3. File changes

**`src/components/layout/NotificationBell.tsx`** only:
- Import `useNavigate`, `Volume2`, `VolumeX` from respective packages
- Add `soundActive` state (derived from gesture unlock + prefs)
- Add sound indicator element next to bell icon
- Add `handleNotificationClick` with type-to-route mapping
- Make notification rows clickable with `onClick={handleNotificationClick}`
- Add `cursor-pointer` and right-arrow visual cue to each row

