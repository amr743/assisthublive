# Transform AssistHub into a Recruitment Operating System

Reposition the existing platform from a 51Talk customer-care/sales operation into a **Recruitment Team Operating System** for handling candidates, interviews, tickets, follow-ups, B2B clients, and contracts — while keeping every existing feature, workflow, role-permission engine, AI agent, planner, chat, and integrations intact. Only labels, actions, scopes, and a few new sub-modules change. No tables are dropped.

---

## 1. New Role Hierarchy (mapped onto existing roles)

We re-use the existing 13-role permission engine — only the **display labels** and **default scopes** change so management code, RLS policies, and `action_permissions` keep working.

| New Business Role | Mapped Existing Role | Scope |
|---|---|---|
| Recruiter | `agent` | Self — own candidates, tickets, follow-ups, interviews |
| Senior Recruiter | `senior_agent` | Small team |
| Team Leader (Recruitment) | `team_leader` | Team — recruiters under them + B2B clients/contracts |
| Operation Manager | `operation_manager` | House — multiple TLs + complaints, finance, payroll views |
| Coach / Trainer / Quality / L&D / Admin | unchanged | unchanged |

Role labels in `AppSidebar.tsx` (`roleLabels`) and Auth screens are renamed accordingly. `trainee` becomes "Junior Recruiter".

---

## 2. Sidebar / Tabs — Renames & New Modules

### Renames (no route change, just labels + page titles + icons)

| Current Tab | New Tab | Notes |
|---|---|---|
| My Candidates | **My Candidates** | already done — keep |
| Interview Calendar | **Interview Calendar** | already done — keep |
| CRC | **CRC** (Candidate Rejection Concern) | already done — keep |
| Recruiter Assist | **Recruiter Assist** | already done — keep |
| Coaching Hub | **Coaching Hub** | unchanged |
| Monitor | **Interview Monitor** | review recorded/live interviews + AI quality |
| Web Rater | **Talent Sourcer** | sources candidate profiles from external sites via Firecrawl |
| Metrics Dashboard | **Recruitment KPIs** | hiring funnel, time-to-hire, offers, conversions |
| Audit History | **Activity Log** | unchanged scope |
| Customer Feedback | **Candidate Feedback** | post-interview NPS, drop-off reasons |
| Knowledge Base | **Recruiter Playbook** | scripts, JD templates, policies |
| Team Chat | **Team Chat** | unchanged |
| Referral Follow Up Bank | **Follow-Up Bank** | candidates who didn't answer / pending callbacks |
| SharePoint Database | **Data Imports** | resumes, candidate lists, contracts |
| Planner / My Daily Workflow | unchanged | already supports Daily Game Plan |
| Role Overview | unchanged | hierarchy view |
| Admin Dashboard / System Settings | unchanged | admin tooling |

### New Tabs to add

| New Tab | Route | Roles | Purpose |
|---|---|---|---|
| **Clients (B2B)** | `/clients` | Team Leader, Operation, Admin | Company accounts, primary contacts, hiring needs |
| **Contracts** | `/contracts` | Team Leader, Operation, Admin | B2B contract repository, statuses, renewals, signed PDFs in storage |
| **WhatsApp Chat** | `/whatsapp` | Recruiter+ | WhatsApp conversation inbox per candidate (mocked channel — webhook stub + UI) |
| **Mail (Outlook)** | `/mail` | Recruiter+ | Outlook inbox/send via Microsoft Outlook connector |
| **Teams Channels** | `/teams-channels` | Recruiter+ | Microsoft Teams chat surface |
| **Online Sheets** | `/sheets` | Recruiter+ | Embedded Microsoft Excel workbooks (collaborative trackers) |
| **Workflow Builder** | `/workflows` | All roles (build personal); Admin/Ops publish org-wide | Visual, no-code workflow editor that the AI agent executes |
| **Complaints** (Operation only) | `/complaints` | Operation, Admin | Escalations from Recruiters/TLs |
| **Finance & Payroll** (Operation only) | `/finance` | Operation, Admin | Read-only payroll summaries, commissions per recruiter |

---

## 3. Recruitment-Specific Field Re-mapping (no schema breaks)

Existing tables stay; we re-label fields in the UI so the data model continues to power everything (RLS, planner, AI, KPIs). A small migration adds a few optional columns where genuinely new data is needed.

| Existing concept | New meaning in UI |
|---|---|
| `customers` | **Candidates** (already aliased) — adds optional cols: `cv_url`, `position_applied`, `experience_years`, `source`, `pipeline_stage` |
| `customer_interactions` | **Candidate Interactions** (calls/remarks/emails/whatsapp) |
| `leads_database` | **Candidate Pool / Sourced Leads** |
| `tickets` (CRC) | **Candidate Rejection Concerns** + general support tickets |
| `intensive_unit_review` slots | **Interview Slots** |
| `referral_followup_bank` | **Follow-Up Bank** |
| `dpr_reports` (DPR metrics) | **Daily Performance — Recruitment** (interviews held, offers, hires, conversion %) |
| `daily_game_plans` | **Recruiter Daily Plan** (already generic) |
| `coaching_tickets` | unchanged |
| `knowledge_articles` | **Playbook Articles** |

New tables (additive only):

- `clients` (id, name, industry, primary_contact, email, phone, owner_team_leader, status, notes)
- `contracts` (id, client_id, title, value, currency, start_date, end_date, status, signed_pdf_url, owner_id)
- `complaints` (id, raised_by, against_user_id, category, description, status, resolution, created_at) — operation-only RLS
- `payroll_summaries` (id, user_id, month, base, commission, deductions, total, locked_by_ops) — operation/admin-only RLS
- `workflows` (id, name, owner_id, scope, definition jsonb, is_published, version) + `workflow_runs` (logs)
- `whatsapp_messages` (id, candidate_id, direction, body, sent_at, sender_id) — channel stub

All new tables: RLS enabled; recruiters see their own, TLs see team, Ops sees house, Admin sees all — using existing `get_hierarchy_members()` helper.

---

## 4. AI Agent — Workflow Engine (the key new capability)

A central **Workflow Builder** allows any user to assemble a workflow from triggers + actions; the AI agent executes them.

**Triggers** (events the system already emits): new candidate created, ticket opened, interview booked/cancelled, follow-up due, contract expiring, plan task overdue, KPI threshold breached, inbound WhatsApp/email.

**Actions** the AI can take (each maps to an existing edge function or a new thin wrapper):
- Send Outlook email (Microsoft Outlook connector)
- Send Teams message (Microsoft Teams connector)
- Send WhatsApp message (stub via `whatsapp_messages` insert + webhook secret placeholder)
- Create/assign ticket / coaching ticket
- Book interview slot
- Update candidate pipeline stage
- Add task to a recruiter's Daily Plan
- Append row to an Excel workbook (Microsoft Excel connector)
- Generate document/report (existing `generate-excel-report`, `generate-powerpoint-review`)
- Run AI analysis (existing `analyze-*` functions)
- Notify a user / channel
- Wait / branch on condition

**Implementation:**
- New page `/workflows` with a node-based editor (reuse `react-flow` style with simple cards — no new heavy dep; build with existing UI primitives).
- Storage in `workflows.definition` as JSON.
- Execution engine = new edge function `workflow-runner` invoked by triggers (DB triggers for table events; cron-style for time events using existing scheduling pattern).
- AI assist: a "Describe what you want" box calls Lovable AI (`google/gemini-3-flash-preview`) with tool-calling to emit a valid workflow JSON.

**Recruiter Assist (existing `/51talk-assist`)** is upgraded to act as the conversational front-end of the workflow engine — users can chat with it to take actions on candidates, tickets, interviews, etc., reusing the existing `fiftyone-talk-assist` edge function with an expanded tool list.

---

## 5. Integrations (use existing/available connectors)

| Channel | How |
|---|---|
| Outlook mail | `microsoft_outlook` connector (already documented) — new edge functions `mail-list`, `mail-send` + `/mail` UI |
| Teams chat | `microsoft_teams` connector — `/teams-channels` UI |
| Online Excel | `microsoft_excel` connector — `/sheets` UI lists workbooks + opens Office web viewer iframe + read/write through gateway |
| WhatsApp | mocked: `/whatsapp` UI on top of `whatsapp_messages` table; outgoing send is a stub edge function `whatsapp-send` that logs the message and returns success (production would plug Meta Cloud API; placeholder kept since this is staging) |
| Calendar | existing Interview Calendar continues; optional sync to Google/Outlook calendar via existing `google_calendar` connector when user opts in |

Connectors will be triggered with `standard_connectors--connect` only when the user first opens the matching tab, so nothing breaks if not yet linked.

---

## 6. Page-by-Page Updates

**Home / Dashboard** — rename cards: "Top Performers" → "Top Recruiters"; add tiles: Open Interviews Today, Offers This Month, Active Clients, Contracts Expiring 30d. Reuse existing `RankingCard`, `RecentInteractionsCard`, `TeamPlanProgressCard`.

**My Candidates** — already renamed. Add columns: Position Applied, Stage (Sourced → Screened → Interviewed → Offered → Hired/Rejected), CV link. Filter chips by stage replace the "Pool" chips visually but keep the same underlying field.

**Interview Calendar** — already renamed. Slot booking dialog labels updated ("Book Interview" instead of "Book IUR").

**CRC** — already renamed. Ticket categories expanded: Rejection Concern, Document Issue, Offer Concern, Onboarding Concern, Other.

**Coaching Hub** — wording update ("recruiter coaching"); functionality unchanged.

**Recruitment KPIs (was Metrics Dashboard)** — replace the DPR weighted formula labels: Interviews Conducted (30%), Quality Score (35%), Offers Made (20%), Hires Closed (15%). Keeps the same `dpr_reports` columns.

**Talent Sourcer (was Web Rater)** — keeps Firecrawl integration; pre-loaded domains updated to LinkedIn-public, Indeed, Wuzzuf, Bayt, Glassdoor.

**Candidate Feedback** — post-interview survey + AI sentiment (reuses `analyze-customer-sentiment`).

**Recruiter Playbook** — KB unchanged, seeded categories: JD Templates, Screening Scripts, Interview Frameworks, Offer Negotiation, Compliance.

**Planner** — task categories renamed: `lead_work` → "Sourcing", `follow_up` → "Candidate Follow-Up", `ticket` → "CRC Work", `coaching` → "Coaching", `monitoring` → "Interview Review", `learning` → "Playbook Learning". Enum values unchanged; only display labels.

**Clients (new)**, **Contracts (new)**, **Complaints (new)**, **Finance (new)** — full CRUD tables with RLS.

**Workflows (new)** — visual builder + run history.

**Mail / Teams / Sheets / WhatsApp (new)** — connector-backed surfaces.

**System Settings** — add toggles: Workflow notifications, Outlook sync, Teams sync, WhatsApp channel.

---

## 7. Permissions & Access Control

- Update `TAB_ACCESS` and `ROUTE_ROLE_ACCESS` in `src/lib/accessControl.ts` to include the new routes with the right role lists.
- Add new entries to the `system_actions` + `action_permissions` tables for: `clients.manage`, `contracts.manage`, `complaints.manage`, `finance.view`, `workflows.create`, `workflows.publish`, `mail.send`, `teams.send`, `whatsapp.send`, `excel.write`.
- TL gets Clients/Contracts; Ops also gets Complaints + Finance + workflow publishing org-wide; Recruiter gets workflow create (personal scope only).
- Remove `/start-live-call` from sidebar (already done) — keep route reachable for legacy in-progress sessions or hide entirely.

---

## 8. Branding

- Sidebar header text: "Collaborate Business" stays (already neutral). Subtitle changes from "Quality Operations" → "Recruitment Operations".
- Where "51Talk", "student", "customer", "agent" still appear in copy/toasts/empty states across pages, replace with "Candidate", "Recruiter", "Recruitment Team" respectively (search-and-replace pass over `src/pages` and `src/components` strings).

---

## 9. Technical Implementation Plan

1. **Labels & i18n pass** — update `src/i18n/translations.ts` (EN + ZH) and any hardcoded strings; rename role labels in `AppSidebar.tsx` and Auth pages.
2. **Sidebar reorganization** — add new nav items (Clients, Contracts, Mail, Teams, Sheets, WhatsApp, Workflows, Complaints, Finance) with role gates.
3. **Routing + access control** — extend `App.tsx` with the new lazy routes + `ROUTE_ROLE_ACCESS`.
4. **DB migration** — create `clients`, `contracts`, `complaints`, `payroll_summaries`, `workflows`, `workflow_runs`, `whatsapp_messages`; add optional columns to `customers` (`position_applied`, `pipeline_stage`, `cv_url`, `experience_years`, `source`); seed `system_actions` rows + `action_permissions`. Validation triggers (no CHECK constraints).
5. **New pages**:
   - `Clients.tsx`, `Contracts.tsx` — list + detail + create dialogs.
   - `Complaints.tsx`, `Finance.tsx` — Ops-restricted views.
   - `Workflows.tsx` — node-card builder, run log; `WorkflowDetail.tsx`.
   - `Mail.tsx`, `TeamsChannels.tsx`, `Sheets.tsx`, `WhatsApp.tsx`.
6. **Edge functions**:
   - `workflow-runner` (executes workflow JSON; logs to `workflow_runs`).
   - `mail-list`, `mail-send` (Outlook gateway).
   - `teams-list`, `teams-send` (Teams gateway).
   - `excel-list`, `excel-update` (Excel gateway).
   - `whatsapp-send` (stub).
   - Extend `fiftyone-talk-assist` with workflow tools.
7. **Connectors** — prompt to link Microsoft Outlook, Microsoft Teams, Microsoft Excel on first use of those tabs.
8. **Storage** — new bucket `contracts-pdfs` (private) and `candidate-cvs` (private) with RLS.
9. **Pipeline UI on Candidates** — stage badge + drag-drop to change stage (optional in v1; dropdown is fine).
10. **KPIs / Dashboard widgets** — re-label DPR weights and add new tiles.
11. **Planner labels** — purely cosmetic mapping of task category enums to recruitment terms.
12. **Cleanup** — remove "Start Live Call" sidebar item (already done) and any 51Talk-specific copy.

---

## 10. Out of Scope (kept for a follow-up)

- Live WhatsApp Cloud API connection (kept as stub since secrets aren't provisioned).
- Real payroll calculations / commission rules — only the data model and a read-only viewer.
- Migrating existing customer rows into a recruitment pipeline stage — defaults to "Sourced" on first load.
