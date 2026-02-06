
# Comprehensive System Settings Enhancement Plan

## Overview

This plan implements a full-featured system settings upgrade including:
- Multi-theme support with real-time switching
- Complete English/Chinese language system
- Time and date localization settings
- Password reset request ticket workflow
- AI language configuration panel

---

## Current State Analysis

### What Exists
| Feature | Status | Location |
|---------|--------|----------|
| Dark/Light mode | Toggle only | `SystemSettings.tsx` |
| Language toggle | Basic EN/CN | `LanguageToggle.tsx`, `useTranslation.tsx` |
| Timezone | Hardcoded "UTC+8" | `SystemSettings.tsx` |
| Password reset | Admin direct reset | `PasswordResetPanel.tsx` |
| AI transcription | Egyptian/Saudi Arabic + English | `transcribe-call/index.ts` |
| user_settings table | Has `language`, `timezone` columns | Database |

### Gaps to Address
1. No theme selection beyond dark/light
2. Language not persisted to database
3. Timezone/date format not configurable
4. No user-initiated password reset request flow
5. No AI language preference UI

---

## Architecture Overview

```text
┌─────────────────────────────────────────────────────────────────────────────┐
│                        ENHANCED SETTINGS SYSTEM                              │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐             │
│  │   THEMES        │  │   LANGUAGE      │  │   TIME/DATE     │             │
│  │                 │  │                 │  │                 │             │
│  │ - Light         │  │ - English       │  │ - Timezone      │             │
│  │ - Dark          │  │ - Chinese       │  │ - Date Format   │             │
│  │ - Ocean Blue    │  │ - Full i18n     │  │ - Time Format   │             │
│  │ - Forest Green  │  │ - DB Persist    │  │ - First Day     │             │
│  │ - Sunset        │  │                 │  │                 │             │
│  │ - Professional  │  │                 │  │                 │             │
│  └────────┬────────┘  └────────┬────────┘  └────────┬────────┘             │
│           │                    │                    │                       │
│           └────────────────────┼────────────────────┘                       │
│                                ▼                                            │
│                     ┌───────────────────┐                                   │
│                     │   user_settings   │                                   │
│                     │      table        │                                   │
│                     └───────────────────┘                                   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                  PASSWORD RESET REQUEST FLOW                         │   │
│  ├─────────────────────────────────────────────────────────────────────┤   │
│  │  User Requests  →  Ticket Created  →  Email to Admin  →  Approve    │   │
│  │       ↓               ↓                    ↓               ↓        │   │
│  │  Form Submit    password_reset_      Resend Email     Auto-reset    │   │
│  │                 requests table       Notification     Password      │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│  ┌─────────────────────────────────────────────────────────────────────┐   │
│  │                  AI LANGUAGE CONFIGURATION                           │   │
│  ├─────────────────────────────────────────────────────────────────────┤   │
│  │  Voice Analysis: Egyptian Arabic | Saudi Arabic | English            │   │
│  │  Text Processing: Same languages supported                           │   │
│  │  Admin Panel: Configure default language per team/role               │   │
│  └─────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Implementation Phases

### Phase 1: Database Schema Updates

**New Table: `password_reset_requests`**
```sql
CREATE TABLE public.password_reset_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  requested_by UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  reason TEXT,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
```

**Update: `user_settings` table**
```sql
ALTER TABLE public.user_settings
ADD COLUMN IF NOT EXISTS theme TEXT DEFAULT 'light',
ADD COLUMN IF NOT EXISTS date_format TEXT DEFAULT 'MM/DD/YYYY',
ADD COLUMN IF NOT EXISTS time_format TEXT DEFAULT '12h',
ADD COLUMN IF NOT EXISTS first_day_of_week TEXT DEFAULT 'sunday',
ADD COLUMN IF NOT EXISTS ai_language TEXT DEFAULT 'auto';
```

---

### Phase 2: Theme System Implementation

**Theme Definitions:**
| Theme | Description | Primary Color | Sidebar |
|-------|-------------|---------------|---------|
| light | Default bright theme | Yellow (#FFD700) | Dark Blue |
| dark | Dark mode | Yellow (#FFD700) | Near Black |
| ocean | Calm blue tones | Ocean Blue (#0077B6) | Navy |
| forest | Nature-inspired greens | Forest Green (#228B22) | Dark Green |
| sunset | Warm orange/coral | Coral (#FF6B6B) | Deep Purple |
| professional | Corporate neutral | Slate Blue (#5C6BC0) | Charcoal |

**Files to Create/Modify:**
- `src/contexts/ThemeContext.tsx` - Theme provider with persistence
- `src/index.css` - Add CSS variables for each theme
- `src/components/settings/ThemeSelector.tsx` - Visual theme picker

**Theme CSS Structure:**
```css
/* Theme: Ocean Blue */
.theme-ocean {
  --primary: 199 89% 48%;
  --primary-foreground: 0 0% 100%;
  --sidebar-background: 210 80% 15%;
  /* ... additional variables */
}
```

---

### Phase 3: Language System Enhancement

**Consolidate Translation System:**
- Merge `LanguageToggle.tsx` and `useTranslation.tsx` into single source
- Add database persistence for language preference
- Expand translations to cover all UI text

**Translation File Structure:**
```typescript
// src/i18n/translations.ts
export const translations = {
  en: {
    // Navigation
    'nav.home': 'Home',
    'nav.startLiveCall': 'Start Live Call',
    // Settings
    'settings.appearance': 'Appearance',
    'settings.theme': 'Theme',
    'settings.language': 'Language',
    // ... 200+ keys
  },
  zh: {
    'nav.home': '首页',
    'nav.startLiveCall': '开始实时通话',
    'settings.appearance': '外观',
    'settings.theme': '主题',
    'settings.language': '语言',
    // ... 200+ keys
  }
};
```

**Components to Update:**
- All sidebar navigation labels
- All page headers and descriptions
- Form labels and placeholders
- Button text and tooltips
- Toast messages
- Dialog titles and content

---

### Phase 4: Time and Date Settings

**Timezone Selector:**
- Dropdown with common timezones (UTC-12 to UTC+14)
- Auto-detect option using browser timezone
- Display current time in selected zone

**Date Format Options:**
| Format | Example |
|--------|---------|
| MM/DD/YYYY | 02/06/2026 |
| DD/MM/YYYY | 06/02/2026 |
| YYYY-MM-DD | 2026-02-06 |
| DD MMM YYYY | 06 Feb 2026 |

**Time Format Options:**
- 12-hour (AM/PM)
- 24-hour

**Implementation:**
```typescript
// src/hooks/useDateFormatter.ts
export function useDateFormatter() {
  const { settings } = useUserSettings();
  
  const formatDate = (date: Date) => {
    const tz = settings.timezone || 'UTC+8';
    const format = settings.date_format || 'MM/DD/YYYY';
    // Apply formatting logic
  };
  
  return { formatDate, formatTime, formatDateTime };
}
```

---

### Phase 5: Password Reset Request Ticket System

**User Flow:**
```text
1. User clicks "Request Password Reset" in Settings
        ↓
2. Form: Reason for reset (optional), Current email display
        ↓
3. Submit creates ticket in password_reset_requests
        ↓
4. Edge function sends email to admin(s)
        ↓
5. Admin sees ticket in Credentials OS
        ↓
6. Admin approves → Calls create-user-credentials
        ↓
7. User receives new temp password at gmail_email
        ↓
8. User logs in with temp password → Forced reset
```

**New Components:**
- `src/components/settings/PasswordResetRequestForm.tsx`
- `src/components/credentials/PasswordResetRequestsPanel.tsx`

**New Edge Function:**
- `supabase/functions/request-password-reset/index.ts`

**Email Template (to Admin):**
```html
Subject: Password Reset Request - [User Name]

A password reset has been requested:

User: [Name]
Email: [System Email]
CRM: [CRM Name]
Requested: [Date/Time]
Reason: [User's reason or "Not specified"]

[Approve Button] [Deny Button]

View in Credentials OS: [Link]
```

---

### Phase 6: AI Language Configuration Panel

**Admin Panel Features:**
- Display supported languages: Egyptian Arabic, Saudi Arabic, English
- Configure default analysis language per team
- Toggle auto-detection vs forced language

**Panel Location:** System Settings (Admin only)

**Configuration Options:**
| Setting | Values | Default |
|---------|--------|---------|
| Voice Analysis | Auto, Egyptian Arabic, Saudi Arabic, English | Auto |
| Text Processing | Auto, Egyptian Arabic, Saudi Arabic, English | Auto |
| Transcription | Auto, Egyptian Arabic, Saudi Arabic, English | Auto |
| Response Language | Match Input, English, Arabic | Match Input |

---

## File Changes Summary

### New Files
| File | Purpose |
|------|---------|
| `src/contexts/ThemeContext.tsx` | Theme provider with 6 themes |
| `src/components/settings/ThemeSelector.tsx` | Visual theme picker |
| `src/components/settings/LanguageSettings.tsx` | Language/region settings |
| `src/components/settings/DateTimeSettings.tsx` | Timezone/format settings |
| `src/components/settings/PasswordResetRequestForm.tsx` | User request form |
| `src/components/credentials/PasswordResetRequestsPanel.tsx` | Admin approval panel |
| `src/components/settings/AILanguagePanel.tsx` | AI language config |
| `src/i18n/translations.ts` | Consolidated translations |
| `src/hooks/useDateFormatter.ts` | Date/time formatting hook |
| `src/hooks/useUserSettings.ts` | Settings persistence hook |
| `supabase/functions/request-password-reset/index.ts` | Request ticket handler |

### Modified Files
| File | Changes |
|------|---------|
| `src/index.css` | Add 6 theme CSS variable sets |
| `src/App.tsx` | Add ThemeProvider |
| `src/pages/SystemSettings.tsx` | Integrate all new setting panels |
| `src/components/layout/MainLayout.tsx` | Theme class application |
| `src/hooks/useTranslation.tsx` | Add DB persistence |
| `src/components/credentials/CredentialsOperatingSystem.tsx` | Add Reset Requests tab |

---

## Database Migration

```sql
-- Migration: Enhanced user settings and password reset requests

-- 1. Expand user_settings
ALTER TABLE public.user_settings
ADD COLUMN IF NOT EXISTS theme TEXT DEFAULT 'light',
ADD COLUMN IF NOT EXISTS date_format TEXT DEFAULT 'MM/DD/YYYY',
ADD COLUMN IF NOT EXISTS time_format TEXT DEFAULT '12h',
ADD COLUMN IF NOT EXISTS first_day_of_week TEXT DEFAULT 'sunday',
ADD COLUMN IF NOT EXISTS ai_language TEXT DEFAULT 'auto';

-- 2. Create password reset requests table
CREATE TABLE IF NOT EXISTS public.password_reset_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  requested_by UUID NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'denied', 'expired')),
  reason TEXT,
  admin_notes TEXT,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  denied_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ DEFAULT (now() + interval '7 days'),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Enable RLS
ALTER TABLE public.password_reset_requests ENABLE ROW LEVEL SECURITY;

-- 4. Restrictive policy for authentication
CREATE POLICY "Require authentication for password_reset_requests"
ON public.password_reset_requests
AS RESTRICTIVE FOR ALL TO public
USING (auth.uid() IS NOT NULL);

-- 5. Users can view their own requests
CREATE POLICY "Users can view own requests"
ON public.password_reset_requests
FOR SELECT TO authenticated
USING (user_id = auth.uid() OR requested_by = auth.uid());

-- 6. Users can create requests for themselves
CREATE POLICY "Users can create own requests"
ON public.password_reset_requests
FOR INSERT TO authenticated
WITH CHECK (user_id = auth.uid() AND requested_by = auth.uid());

-- 7. Admins can manage all requests
CREATE POLICY "Admins can manage all requests"
ON public.password_reset_requests
FOR ALL TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));
```

---

## Technical Details

### Theme Application Logic

```typescript
// ThemeContext.tsx
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>('light');
  
  useEffect(() => {
    // Apply theme class to document
    document.documentElement.classList.remove(
      'theme-light', 'theme-dark', 'theme-ocean', 
      'theme-forest', 'theme-sunset', 'theme-professional'
    );
    document.documentElement.classList.add(`theme-${theme}`);
    
    // Persist to database
    saveThemeToDatabase(theme);
  }, [theme]);
  
  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}
```

### Password Reset Request Edge Function

```typescript
// request-password-reset/index.ts
serve(async (req) => {
  const { userId, reason } = await req.json();
  
  // 1. Create request record
  const { data: request } = await supabase
    .from('password_reset_requests')
    .insert({ user_id: userId, requested_by: userId, reason })
    .select()
    .single();
  
  // 2. Get admin emails
  const admins = await getAdminEmails();
  
  // 3. Send notification email via Resend
  await resend.emails.send({
    from: '51Talk AssistHub <noreply@assisthubvo.lovable.app>',
    to: admins,
    subject: `Password Reset Request - ${userName}`,
    html: generateAdminNotificationEmail(request, userProfile)
  });
  
  // 4. Log to credential_logs
  await logCredentialOperation('password_reset_requested', userId);
  
  return Response.json({ success: true, requestId: request.id });
});
```

### Synchronization Flow

When admin approves a password reset:
1. `password_reset_requests.status` updated to 'approved'
2. `create-user-credentials` edge function called
3. New temporary password generated
4. Welcome email sent to user's `gmail_email`
5. `profile.must_reset_password` set to true
6. User must change password on next login

---

## AI Language Support Documentation

The system already supports multilingual AI analysis:

**Supported Languages:**
| Language | Code | Use Cases |
|----------|------|-----------|
| Egyptian Arabic | eg-ar | Voice transcription, Quality analysis |
| Saudi Arabic | sa-ar | Voice transcription, Quality analysis |
| English | en | Voice transcription, Quality analysis |

**Auto-Detection:**
The AI automatically detects language based on:
- Colloquial expressions (Egyptian: ايوه, عايز | Saudi: ايش, وش)
- Grammar patterns
- Code-switching markers [AR] [EN]

**Admin Configuration:**
Admins can override auto-detection per team or force a specific language for consistency in quality scoring.

---

## Security Considerations

1. **Password Reset Requests**: Only self-requests allowed (user_id = auth.uid())
2. **Admin Approval**: Required for all password resets
3. **Expiration**: Requests expire after 7 days
4. **Audit Trail**: All operations logged to credential_logs
5. **Email Verification**: Reset emails sent to verified gmail_email only

---

## Testing Checklist

After implementation:
- [ ] Theme switching persists after page reload
- [ ] All 6 themes render correctly
- [ ] Language switching updates all UI text
- [ ] Language persists in database
- [ ] Timezone selector shows correct current time
- [ ] Date formatting applies throughout app
- [ ] Password reset request creates ticket
- [ ] Admin receives email notification
- [ ] Admin can approve/deny requests
- [ ] Approved request generates new password
- [ ] User receives temp password email
- [ ] First login forces password change
- [ ] AI language config saves correctly

---

## Summary

This comprehensive enhancement delivers:

1. **6 Visual Themes**: Light, Dark, Ocean, Forest, Sunset, Professional
2. **Full Bilingual Support**: English and Chinese with database persistence
3. **Time/Date Localization**: Timezone, date format, time format preferences
4. **Secure Password Reset Flow**: User request ticket system with admin approval
5. **AI Language Documentation**: Egyptian Arabic, Saudi Arabic, English support
6. **Complete Audit Trail**: All settings changes and credential operations logged
