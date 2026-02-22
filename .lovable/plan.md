

## Add Task Comments Feature

Allow all users to add comments on tasks in their daily plan. Comments will be stored in a new database table and displayed inline on each task card.

### 1. New Database Table: `task_comments`

```text
task_comments
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid()
  task_id         UUID NOT NULL (references game_plan_tasks)
  user_id         UUID NOT NULL
  comment_text    TEXT NOT NULL
  created_at      TIMESTAMPTZ DEFAULT now()
```

**RLS Policies:**
- Users can view comments on tasks they own or that are in their hierarchy
- All authenticated users can insert comments (with user_id = auth.uid())
- Users can delete their own comments
- Admin can manage all comments

### 2. Task Card Comment Section (Planner page)

Each task card in `renderTaskCard` will get a collapsible comments section:
- A "Comments (N)" toggle button below the task metadata
- When expanded, shows existing comments with commenter name and timestamp
- An inline text input + "Add" button for posting new comments
- Comments are loaded on-demand when the section is expanded
- Works for both the user's own plan and readonly team plan views (readonly users can still comment)

### 3. Comment Component

**New file: `src/components/planner/TaskComments.tsx`**
- Standalone component that takes a `taskId` prop
- Fetches comments from `task_comments` joined with `profiles` for commenter names
- Handles adding new comments
- Shows comments in chronological order with relative timestamps

### Technical Details

**Database Migration:**
- Create `task_comments` table with foreign key to `game_plan_tasks`
- Add RLS policies
- Add index on `task_id` for fast lookups

**Files Modified:**
- `src/pages/Planner.tsx` -- Import and render `TaskComments` in `renderTaskCard`

**New Files:**
- `src/components/planner/TaskComments.tsx` -- Comment list + input component

