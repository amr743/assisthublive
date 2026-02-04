
# Remaining Tasks Implementation Plan

## Overview
This plan completes the implementation of 8 remaining tasks from the comprehensive system enhancement plan, covering role-based access, credential display, team management, leads integration, settings persistence, productivity metrics, and admin capabilities.

---

## Task 1: Update CoachingHub Role-Based Tabs

### Current State
- Tab labels are: "My Coaching Tickets" / "Small Team Coaching"
- Logic exists but labels don't match requirements

### Changes Required

**File: `src/pages/CoachingHub.tsx`**

Update the `getTabConfig` function to use clearer labels:

```text
Agents/Trainees:
- Tab: "My Coaching Hub" → Shows coaching assigned TO them (agent_id = user.id)

Senior Agents/Coaches:
- Tab 1: "My Coaching Hub" → Shows coaching assigned TO them
- Tab 2: "Team Coaching Hub" → Shows coaching they CREATED for their small team (created_by = user.id)
```

Changes at lines 222-243:
- Change `'My Coaching Tickets'` to `'My Coaching Hub'`
- Change `'Small Team Coaching'` to `'Team Coaching Hub'`
- Update descriptions to clarify the purpose

---

## Task 2: Update CreateCredentialsDialog to Show Temporary Password

### Current State
- Shows masked email on success
- Does not display the temporary password
- Edge function returns password but frontend doesn't display it

### Changes Required

**File: `supabase/functions/create-user-credentials/index.ts`**
- Already returns `temporaryPassword` - just need to include it in response (line 296-305)
- Add `temporaryPassword` to the success response JSON

**File: `src/components/role-overview/CreateCredentialsDialog.tsx`**

Update the success state interface and display at lines 55-56 and 274-303:
1. Add `temporaryPassword` to the success state interface
2. Display temporary password in a copyable field
3. Add "Copy Password" button with clipboard functionality
4. Add "Copy All Instructions" button for sharing
5. Show login instructions:
   - Login URL: assisthubvo.lovable.app/auth
   - Use CRM Name and temporary password
   - Create new permanent password on first login

---

## Task 3: Add Team Profile Tab to RoleOverview

### Current State
- `TeamProfileManager` component exists and is complete
- Not integrated into RoleOverview tabs

### Changes Required

**File: `src/pages/RoleOverview.tsx`**

1. Add import for TeamProfileManager (already exists at component level)
2. Add new tab trigger at line 271-283:
```typescript
{(role === 'admin' || role === 'team_leader') && (
  <TabsTrigger value="team-profile">
    <Users className="mr-2 h-4 w-4" />
    Team Profile
  </TabsTrigger>
)}
```

3. Add TabsContent for team-profile after line 452:
```typescript
{(role === 'admin' || role === 'team_leader') && (
  <TabsContent value="team-profile">
    <TeamProfileManager />
  </TabsContent>
)}
```

4. Add import at top: `import { TeamProfileManager } from '@/components/role-overview/TeamProfileManager';`

---

## Task 4: Update SharePointDatabase with Leads Category

### Current State
- Shows Call Records, Knowledge Base, Quality Guidelines, Performance Reports
- Missing Leads Database category
- LeadsImporter component exists

### Changes Required

**File: `src/pages/SharePointDatabase.tsx`**

1. Add import for LeadsImporter
2. Add new category section for "Leads Database" after line 134:
```typescript
<div className="flex items-center justify-between p-3 border rounded-lg">
  <div className="flex items-center gap-3">
    <Users className="h-5 w-5 text-cyan-500" />
    <span>Leads Database</span>
  </div>
  {isAdmin ? (
    <LeadsImporter />
  ) : (
    <Button size="sm" variant="outline" disabled>
      <Lock className="mr-1 h-3 w-3" />
      Admin Only
    </Button>
  )}
</div>
```

3. Add Users icon to imports
4. Update the page to show Admin-only access message for non-admins (since SharePoint is now admin-only per AppSidebar)

---

## Task 5: Update SystemSettings for Persistence

### Current State
- Switches exist but don't save changes
- user_settings table exists in database

### Changes Required

**File: `src/pages/SystemSettings.tsx`**

1. Add state for settings:
```typescript
const [settings, setSettings] = useState({
  email_notifications: true,
  push_notifications: true,
  sound_alerts: false,
  two_factor_enabled: false,
  session_timeout_enabled: true,
  dark_mode: false,
  compact_view: false,
});
```

2. Add useEffect to fetch settings on mount:
```typescript
useEffect(() => {
  fetchUserSettings();
}, []);

const fetchUserSettings = async () => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  
  const { data } = await supabase
    .from('user_settings')
    .select('*')
    .eq('user_id', user.id)
    .single();
  
  if (data) {
    setSettings(data);
  }
};
```

3. Add function to save settings:
```typescript
const handleSettingChange = async (key: string, value: boolean) => {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;
  
  const newSettings = { ...settings, [key]: value };
  setSettings(newSettings);
  
  await supabase
    .from('user_settings')
    .upsert({ user_id: user.id, ...newSettings });
  
  toast.success('Setting updated');
};
```

4. Update all Switch components to be controlled and call handleSettingChange

---

## Task 6: Add Conformance Productivity Metrics

### Current State
- Shows basic task completion rate
- No distinction between on-time and rescheduled tasks

### Changes Required

**File: `src/components/dashboard/ConformanceDashboard.tsx`**

1. Update ConformanceSummary interface (line 28-32):
```typescript
interface ConformanceSummary {
  tasksCompleted: number;
  tasksTotal: number;
  conformanceRate: number;
  tasksOnTime: number;
  tasksRescheduled: number;
  productivityScore: number;
}
```

2. Update fetchTaskConformance function (lines 120-142):
```typescript
const fetchTaskConformance = async () => {
  const today = new Date().toISOString().split('T')[0];
  
  const { data: tasks } = await supabase
    .from('game_plan_tasks')
    .select('id, status, completed_at, scheduled_time, rolled_from_date, is_overdue')
    .gte('created_at', `${today}T00:00:00`)
    .lte('created_at', `${today}T23:59:59`);

  if (tasks) {
    const completed = tasks.filter(t => t.status === 'completed').length;
    const total = tasks.length;
    const onTime = tasks.filter(t => t.status === 'completed' && !t.is_overdue).length;
    const rescheduled = tasks.filter(t => t.rolled_from_date !== null).length;
    const productivityScore = completed > 0 ? Math.round((onTime / completed) * 100) : 0;
    
    setConformance({
      tasksCompleted: completed,
      tasksTotal: total,
      conformanceRate: total > 0 ? Math.round((completed / total) * 100) : 0,
      tasksOnTime: onTime,
      tasksRescheduled: rescheduled,
      productivityScore
    });
  }
};
```

3. Add new Productivity Metrics section after line 207:
```typescript
{/* Productivity Metrics */}
<Card>
  <CardHeader className="pb-2">
    <CardTitle className="text-sm font-medium flex items-center gap-2">
      <Target className="h-4 w-4" />
      Productivity Score
    </CardTitle>
    <CardDescription>On-time task completion</CardDescription>
  </CardHeader>
  <CardContent>
    <div className="text-3xl font-bold">{conformance.productivityScore}%</div>
    <div className="flex justify-between text-xs text-muted-foreground mt-2">
      <span>On-time: {conformance.tasksOnTime}</span>
      <span>Rescheduled: {conformance.tasksRescheduled}</span>
    </div>
  </CardContent>
</Card>
```

---

## Task 7: Add Admin Delete Capabilities

### Current State
- No delete functionality for tickets, users, or audios
- Admin audit log table exists

### Changes Required

**File: `src/pages/Tickets.tsx`**

1. Add delete button for admin users in renderTicketList (after line 209):
```typescript
{role === 'admin' && (
  <AlertDialog>
    <AlertDialogTrigger asChild>
      <Button variant="ghost" size="sm">
        <Trash2 className="h-4 w-4 text-destructive" />
      </Button>
    </AlertDialogTrigger>
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Delete Ticket</AlertDialogTitle>
        <AlertDialogDescription>
          This action cannot be undone. Are you sure you want to delete this ticket?
        </AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction onClick={() => handleDeleteTicket(ticket.id)}>
          Delete
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
)}
```

2. Add handleDeleteTicket function:
```typescript
const handleDeleteTicket = async (ticketId: string) => {
  try {
    // Soft delete by setting deleted_at
    const { error } = await supabase
      .from('tickets')
      .update({ deleted_at: new Date().toISOString() })
      .eq('id', ticketId);
    
    if (error) throw error;
    toast.success('Ticket deleted');
    fetchTickets();
  } catch (error) {
    toast.error('Failed to delete ticket');
  }
};
```

**File: `src/pages/RoleOverview.tsx`**

Add similar delete functionality for users (archive by setting is_active = false)

**File: `src/pages/AuditHistory.tsx`**

Add delete functionality for audios/audits (admin only)

---

## Task 8: Deploy Updated Edge Functions

### Current State
- Edge functions have been updated with multi-language support
- Need to ensure deployment

### Changes Required

The following edge functions need deployment verification:
1. `transcribe-call` - Multi-language transcription
2. `generate-call-remark` - 5-line summary format
3. `analyze-call-quality` - Arabic support
4. `audit-remark-screenshot` - Arabic OCR
5. `create-user-credentials` - Return temporary password
6. `ai-generate-plan` - Natural language plan parsing

Edge functions are auto-deployed, but need to verify config.toml includes all functions.

---

## Implementation Order

1. **CreateCredentialsDialog** - Show temporary password (high priority for admin workflow)
2. **CoachingHub tabs** - Label updates (quick fix)
3. **RoleOverview Team Profile** - Add tab integration
4. **SystemSettings persistence** - Enable settings to save
5. **SharePointDatabase Leads** - Add leads category
6. **ConformanceDashboard** - Add productivity metrics
7. **Admin delete capabilities** - Add delete buttons
8. **Edge function verification** - Ensure deployment

---

## Files Summary

### Files to Modify
1. `src/pages/CoachingHub.tsx` - Update tab labels
2. `src/components/role-overview/CreateCredentialsDialog.tsx` - Show temp password
3. `supabase/functions/create-user-credentials/index.ts` - Include password in response
4. `src/pages/RoleOverview.tsx` - Add Team Profile tab
5. `src/pages/SharePointDatabase.tsx` - Add Leads category
6. `src/pages/SystemSettings.tsx` - Add persistence
7. `src/components/dashboard/ConformanceDashboard.tsx` - Add productivity metrics
8. `src/pages/Tickets.tsx` - Add admin delete
9. `src/pages/AuditHistory.tsx` - Add admin delete

### Components Already Created (Ready to Use)
- `TeamProfileManager.tsx` - Complete
- `LeadsImporter.tsx` - Complete
- `TicketDetailDialog.tsx` - Complete and integrated

