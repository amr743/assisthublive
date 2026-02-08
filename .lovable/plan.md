

# Add Realtime Updates to the Planner and Dashboard

## Overview

When a team leader publishes a plan, the agent currently needs to manually reload their page to see the new tasks. This change adds Supabase Realtime subscriptions so that plan publications and task updates are reflected instantly across all connected users -- both in the Planner's "My Game Plan" tab and on the Dashboard's Active Task card.

## What Will Change

- When a team leader publishes a daily plan for an agent, the agent's Planner page will automatically refresh and show the new tasks within seconds -- no page reload needed.
- The Dashboard's "Active Task" card will also update in realtime when a new task is assigned or a task status changes.
- Team leaders viewing the "Team Plans" tab will see task progress update live as agents complete tasks.

## Technical Plan

### 1. Enable Realtime for `game_plan_tasks` and `daily_game_plans`

**Database Migration (SQL):**
```text
ALTER PUBLICATION supabase_realtime ADD TABLE public.game_plan_tasks;
ALTER PUBLICATION supabase_realtime ADD TABLE public.daily_game_plans;
```

This is required before any Supabase Realtime channel can detect changes on these tables. The existing RLS policies will continue to enforce row-level security on realtime events.

### 2. Add Realtime Subscription to `src/pages/Planner.tsx`

Inside the Planner component's `useEffect`, set up a Supabase Realtime channel that listens for changes on `game_plan_tasks` and `daily_game_plans` filtered by the current user's ID:

- **Channel name:** `planner-realtime-{userId}`
- **Subscribed events:**
  - `game_plan_tasks` INSERT/UPDATE/DELETE where `user_id = current user` -- triggers `fetchTodaysPlan()`
  - `daily_game_plans` INSERT/UPDATE where `user_id = current user` -- triggers `fetchTodaysPlan()`
- **Cleanup:** Unsubscribe on component unmount via `supabase.removeChannel(channel)`
- **Team Plans refresh:** If the active tab is "team-plans", also subscribe to changes for hierarchy members and trigger `fetchTeamPlans()`

This follows the exact same pattern already used in `NotificationBell.tsx` and `ConformanceDashboard.tsx`.

**Implementation pattern:**
```text
useEffect(() => {
  if (!user) return;

  const channel = supabase
    .channel(`planner-realtime-${user.id}`)
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'game_plan_tasks',
      filter: `user_id=eq.${user.id}`
    }, () => {
      fetchTodaysPlan();
    })
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'daily_game_plans',
      filter: `user_id=eq.${user.id}`
    }, () => {
      fetchTodaysPlan();
    })
    .subscribe();

  return () => { supabase.removeChannel(channel); };
}, [user?.id]);
```

A second channel for the Team Plans tab will listen without a user filter (since it covers multiple users) and call `fetchTeamPlans()` when changes are detected on `game_plan_tasks`:

```text
useEffect(() => {
  if (!canViewTeamPlans || activeTab !== 'team-plans') return;

  const teamChannel = supabase
    .channel('team-plans-realtime')
    .on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'game_plan_tasks'
    }, () => {
      fetchTeamPlans();
    })
    .subscribe();

  return () => { supabase.removeChannel(teamChannel); };
}, [canViewTeamPlans, activeTab]);
```

### 3. Add Realtime Subscription to `src/pages/Dashboard.tsx`

The Dashboard's Active Task card should also update live. A realtime channel will listen for changes on `game_plan_tasks` for the current user and re-fetch the active task:

- **Channel name:** `dashboard-tasks-{userId}`
- **Event:** INSERT/UPDATE on `game_plan_tasks` where `user_id = current user`
- **Action:** Re-run `fetchHomeData()`
- **Cleanup:** `supabase.removeChannel(channel)` on unmount

### File Change Summary

| File | Change Type | Description |
|------|-------------|-------------|
| New SQL migration | Database | Enable realtime for `game_plan_tasks` and `daily_game_plans` |
| `src/pages/Planner.tsx` | Enhancement | Add two realtime channels (own plan + team plans) with cleanup |
| `src/pages/Dashboard.tsx` | Enhancement | Add one realtime channel for active task updates with cleanup |

### No Other Files Need Changes

The existing notification system (which already pushes a "Daily Plan Published" notification via the `publish-team-plan` edge function) will continue to work alongside these realtime subscriptions. The notification bell alerts the user, and the realtime subscription ensures data is already loaded by the time they look at the Planner.

