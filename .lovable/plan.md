

# Backend-Frontend Integration Plan for 51Talk AssistHub v1.2

## Executive Summary

The application has **significant backend integration already in place** - approximately 90% of pages are properly connected to the Supabase database. However, there are a few components still using mock data and some configuration steps needed to make the system fully operational.

## Current Integration Status

### Already Integrated with Database (11 Pages)
| Page | Tables Used | Status |
|------|-------------|--------|
| Dashboard | agent_tasks, calls, customers, announcements, agent_metrics | Working |
| Tickets | tickets | Working |
| StartLiveCall | calls, customers, customer_remarks, call-recordings storage | Working |
| Planner | daily_game_plans, game_plan_tasks | Working |
| Monitor | call_audits + edge functions | Working |
| MetricsDashboard | agent_metrics, coaching_tickets, tickets | Working |
| CoachingHub | coaching_tickets | Working |
| KnowledgeBase | knowledge_articles | Working |
| AuditHistory | call_audits, coaching_tickets | Working |
| CustomerFeedback | customer_feedback, customer_sentiment_analysis | Working |
| RoleOverview | profiles, user_roles, teams, business_units | Working |

### Components Still Using Mock Data
| Component | Issue | Impact |
|-----------|-------|--------|
| RecentCallsTable.tsx | Uses `mockAgents` from mockData.ts | Medium - Calls show but agent names use mock data |
| SmallTeamView.tsx | Falls back to mock data when no team members exist | Low - Intentional demo fallback |

---

## Implementation Plan

### Phase 1: Fix Mock Data Dependencies

#### Task 1.1: Update RecentCallsTable Component
**File:** `src/components/dashboard/RecentCallsTable.tsx`

**Current Issue:** The component imports `mockAgents` to display agent names.

**Solution:** Modify to accept agent name directly from the calls query or fetch from profiles table.

```text
Changes:
- Remove import of mockAgents from mockData.ts
- Update props interface to include agent_name from parent component
- Or fetch agent info via join on calls table
```

#### Task 1.2: Improve SmallTeamView Demo Indication
**File:** `src/components/dashboard/SmallTeamView.tsx`

**Current State:** Falls back to mock data when user has no small team members.

**Solution:** Add visual indicator that demo data is being shown, making it clear to users this is placeholder content.

---

### Phase 2: Seed Production-Ready Test Data

The system has a `seed-test-data` edge function that creates test users. This needs to be executed to populate the database with demo data.

#### Task 2.1: Run Test Data Seeder
**Action:** Invoke the `seed-test-data` edge function to create:
- Test team (Alpha Team)
- 5 test users with different roles:
  - 3 Agents (agent1-3@test.local)
  - 1 Senior Agent (senior1@test.local)
  - 1 Team Leader (tl1@test.local)
- All users get password: `TestPassword123!`

#### Task 2.2: Create Additional Demo Data
**New Function Required:** Create seed data for operational tables:
- Announcements (active announcements for dashboard)
- Knowledge articles (sample KB content)
- Sample metrics data (agent_metrics, dpr_reports)
- Sample tickets and coaching tickets

---

### Phase 3: Verify All Edge Functions

The following edge functions need verification:

| Function | Purpose | Status |
|----------|---------|--------|
| admin-key-login | Admin authentication | Deployed |
| analyze-call-quality | AI call analysis | Deployed |
| analyze-customer-sentiment | Sentiment analysis | Deployed |
| audit-remark-screenshot | OCR for remark screenshots | Deployed |
| create-user-credentials | User account creation | Deployed |
| elevenlabs-tts | Text-to-speech | Deployed |
| fiftyone-talk-assist | AI assistant | Deployed |
| generate-call-remark | AI remark generation | Deployed |
| generate-coaching-points | Coaching suggestions | Deployed |
| generate-game-plan | Daily task planning | Deployed |
| transcribe-call | Audio transcription | Deployed |

---

### Phase 4: Data Flow Verification

#### 4.1 Authentication Flow
```text
User Login Flow:
1. User enters email/password on /auth
2. Supabase Auth validates credentials
3. Profile and role fetched from profiles/user_roles tables
4. AuthContext populated, user redirected to dashboard
```

#### 4.2 Live Call Flow
```text
Start Live Call:
1. Agent selects call type
2. Searches/creates customer profile
3. Call record created in 'calls' table
4. Audio recording starts, uploaded to 'call-recordings' bucket
5. Transcription via 'transcribe-call' edge function
6. AI remark generation via 'generate-call-remark' edge function
7. Call completed, data saved
```

#### 4.3 Quality Audit Flow
```text
Monitor/Audit Flow:
1. Upload audio or screenshot
2. AI analysis via 'analyze-call-quality' / 'audit-remark-screenshot'
3. Scorecard evaluation saved to 'audit_scorecard_items'
4. Coaching ticket created in 'coaching_tickets'
5. Notifications sent via 'send-coaching-notification'
```

---

### Phase 5: Configuration Checklist

#### Environment Variables (Already Configured)
- VITE_SUPABASE_URL
- VITE_SUPABASE_PUBLISHABLE_KEY
- VITE_SUPABASE_PROJECT_ID

#### Secrets for Edge Functions
- FIRECRAWL_API_KEY (via connector)
- ELEVENLABS_API_KEY (via connector)
- MICROSOFT_CLIENT_ID / MICROSOFT_TENANT_ID
- RESEND_API_KEY (for email notifications)

#### Storage Buckets (Already Created)
- call-recordings (private)
- audit-uploads (private)
- ticket-screenshots (private)

---

## Technical Implementation Details

### Files to Modify

1. **src/components/dashboard/RecentCallsTable.tsx**
   - Remove mockData import
   - Update to use real profile data

2. **src/components/dashboard/SmallTeamView.tsx**
   - Add demo data indicator badge
   - Improve fallback messaging

3. **New: src/utils/seedDemoData.ts** (optional utility)
   - Helper to trigger data seeding
   - Can be used from admin dashboard

### Database Tables Ready for Use
All 28+ tables have:
- Proper RLS policies
- Foreign key relationships
- Triggers for audit trails

---

## Testing Checklist

After implementation, verify these flows:

1. **Login as different roles** - Test Agent, Senior, TL, Admin views
2. **Start a live call** - Create customer, record, transcribe, generate remark
3. **Submit a ticket** - Create, assign, resolve
4. **Run a quality audit** - Upload audio, analyze, score, create coaching ticket
5. **View metrics dashboard** - Verify data displays correctly
6. **Use knowledge base** - Create, search, view articles
7. **Check planner** - Generate game plan, complete tasks

---

## Estimated Effort

| Phase | Tasks | Time Estimate |
|-------|-------|---------------|
| Phase 1 | Fix mock data | 30 minutes |
| Phase 2 | Seed test data | 20 minutes |
| Phase 3 | Verify edge functions | 15 minutes |
| Phase 4 | Flow verification | 30 minutes |
| Phase 5 | Configuration check | 10 minutes |

**Total: ~2 hours**

---

## Outcome

Upon completion, the 51Talk AssistHub will have:
- All frontend components connected to real database
- Demo data populated for testing
- All edge functions verified and operational
- Complete end-to-end workflows functional
- Ready for user acceptance testing

