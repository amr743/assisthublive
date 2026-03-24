

# Plan: Add Student ID & Profile Click to Calendar Follow-ups

## What

1. Show student ID beside the customer name on follow-up tasks in the calendar (e.g., "Follow-up: Hams (STU123)")
2. Clicking a follow-up task opens the customer profile overlay

## Changes

### 1. `src/components/planner/PlannerCalendar.tsx`
- Add `customer_id?: string` and `student_id?: string` to the Task interface
- Add `onTaskClick?: (task: Task) => void` to PlannerCalendarProps
- Update title display: for `follow_up` tasks with `student_id`, append it in parentheses
- On click: if task is a follow-up with `customer_id`, call `onTaskClick` (which opens profile); otherwise toggle expand as before

### 2. `src/pages/Planner.tsx`
- Add `student_id` field to the Task interface
- In `fetchCalendarFollowUps`: populate `customer_id` and `student_id` from the joined `customers` data on both scheduled and recurring follow-ups
- In `fetchTodaysPlan`: for follow-up tasks from `game_plan_tasks`, look up customer info from the task's `customer_id`
- Pass an `onTaskClick` handler to `PlannerCalendar` that calls `openCustomerProfile(task.customer_id)` from the CustomerProfileContext
- Update follow-up title format to include student_id: `Follow-up: ${name} (${student_id})`

### Files changed
- `src/components/planner/PlannerCalendar.tsx`
- `src/pages/Planner.tsx`

No database changes needed — `student_id` is already fetched via the `customers` join.

