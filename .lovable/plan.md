
# Admin-Only Credential System & Dashboard Redesign

## Overview
This plan implements a secure credential management flow where only admins can create user accounts, removes self-registration, adds AI access control, and redesigns the metrics dashboard based on the provided reference image.

## Part 1: Lock Sign-Up Options

### 1.1 Remove Self-Registration from Auth Page
Modify `src/pages/Auth.tsx` to:
- Remove the "Sign Up" tab completely
- Keep only the "Sign In" functionality
- Update the login form to accept CRM Name OR Email (already partially supported)
- Add a note explaining that accounts are created by administrators

### 1.2 Update Login Flow to Support CRM Name
Modify the login function to:
- Check if input is email or CRM name
- If CRM name (no @ symbol), look up the 51talk email from profiles
- Authenticate using the resolved email

## Part 2: AI Access Control

### 2.1 Database Schema (Migration)
Create a new table `ai_access_settings`:
```sql
CREATE TABLE ai_access_settings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  ai_enabled BOOLEAN DEFAULT true,
  daily_limit INTEGER DEFAULT 50,
  requests_today INTEGER DEFAULT 0,
  last_reset_date DATE DEFAULT CURRENT_DATE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

### 2.2 Admin AI Control Panel
Add new component `src/components/settings/AIAccessControlPanel.tsx`:
- Display list of users with AI access status
- Toggle switches to enable/disable AI for specific users
- Set daily request limits per user
- Only visible to Admin role

### 2.3 Update System Settings Page
Add the AI Access Control panel to `src/pages/SystemSettings.tsx` for admin users only.

## Part 3: Password Reset Flow

### 3.1 First Login Password Change
Create `src/components/auth/PasswordResetDialog.tsx`:
- Modal that appears when `must_reset_password` is true in profile
- Forces user to set new password before accessing app
- Updates `must_reset_password` to false after successful change

### 3.2 Edge Function for Password Update
Create `supabase/functions/update-user-password/index.ts`:
- Validates current session
- Updates password using admin client
- Clears `must_reset_password` flag
- Password is stored securely (bcrypt) and not viewable by anyone

### 3.3 Update ProtectedRoute
Modify `src/components/ProtectedRoute.tsx` to check `must_reset_password` and show the password reset dialog if true.

## Part 4: Admin Key Setup

### 4.1 Insert Admin Key
The admin key needs to be inserted into the `admin_keys` table. The key `admin4` mentioned in the memory will be hashed using bcrypt.

Generated hash for "admin4": `$2a$10$...` (will be generated securely)

**Admin Key for Testing: `admin4`**

### 4.2 Migration to Insert Admin Key
```sql
INSERT INTO admin_keys (key_hash, is_active)
VALUES ('$2a$10$rZ8kH...', true);
```

## Part 5: Metrics Dashboard Redesign (Agent View)

### 5.1 Reference Image Analysis
The dashboard shows:
- **Header**: "LEARNING PARTNER PERFORMANCE" with role indicator
- **Tabs**: OVERVIEW | LEADER PERFORMANCE | OCCUPANCY
- **KPI Cards** (row of 4):
  - AVG CLASS CONSUMPTION: 9.7% (Target: 5%)
  - SOP COMPLIANCE: 93.3%
  - GENERATE REVIEW: Lean Six Sigma Deck →
  - EXPORT EXCEL: Daily Database Dump →
- **Team DPR Report Table** with columns:
  - AGENT ID (CRM name format like EGLP-saharsaleh)
  - CLASS CONS. (yellow percentage)
  - CONVERSION (percentage)
  - REFERRALS (number)
  - SOP FC (fraction like 70/70)
  - SOP ABS (fraction)
  - SOP CI (fraction)

### 5.2 Update Agent Metrics View
Redesign `src/components/dashboard/AgentMetricsView.tsx` to match:
- Dark theme styling with amber/orange accent colors
- Simplified card layout matching the reference
- Add "Generate Review" and "Export Excel" action cards
- Update DPR table to show SOP as fractions (completed/total)

### 5.3 Update DPR Table Format
Modify `src/components/dashboard/DPRReportTable.tsx`:
- Change SOP display from percentage to fraction format (e.g., "70/70")
- Add CONVERSION column
- Yellow color for Class Consumption percentages
- Match dark theme styling

## Part 6: Test User Setup

### 6.1 Create Test User via Credentials Dialog
Using the admin interface, create:
- **Employee Name**: Lila Nom
- **CRM Name**: EGLP-lilalnom
- **51Talk Email**: lilalnom@51talk.com
- **Role**: agent

This will generate a temporary password that the user must change on first login.

## Files to Create
1. `src/components/settings/AIAccessControlPanel.tsx` - AI access management UI
2. `src/components/auth/PasswordResetDialog.tsx` - First login password change
3. `supabase/functions/update-user-password/index.ts` - Secure password update

## Files to Modify
1. `src/pages/Auth.tsx` - Remove sign-up, update login to support CRM name
2. `src/pages/SystemSettings.tsx` - Add AI access control panel
3. `src/components/ProtectedRoute.tsx` - Check must_reset_password flag
4. `src/components/dashboard/AgentMetricsView.tsx` - Redesign to match reference
5. `src/components/dashboard/DPRReportTable.tsx` - Update column format
6. `src/contexts/AuthContext.tsx` - Add profile fetch for must_reset_password

## Database Migrations
1. Create `ai_access_settings` table with RLS policies
2. Insert admin key hash into `admin_keys` table

## Security Considerations
- Passwords are never stored in plain text or viewable by admin
- Temporary passwords are generated cryptographically
- AI access controls are enforced at the edge function level
- CRM name lookup is done server-side to prevent enumeration

## Testing Flow
1. Login as admin using key: **`admin4`**
2. Navigate to Role Overview → Create Credentials
3. Create user with CRM name "EGLP-lilalnom" and email "lilalnom@51talk.com"
4. Copy the generated temporary password
5. Logout and login as the new user with the temporary password
6. Verify password reset dialog appears
7. Set new password and verify access to Metrics Dashboard
