

# Calibrated SOP Rules & Scoring Logic v2.2 Integration

## Overview

Integrate the comprehensive QA scoring framework (v2.2) that includes SLA enforcement, common concern handling rules, CARE sequence discipline, and enhanced soft skills metrics into the 51Talk AI Quality Analyst system.

---

## Key Framework Components

### 1. SLA Framework
- Call attempt & follow-up timing requirements
- Escalation & retention SLAs
- First-pass/onboarding SLAs
- Automatic scoring penalties for breaches

### 2. Common Concerns Rules (16 concern types)
- Scheduling/Cancellation handling
- Teacher change/availability
- Level mismatch issues
- Technical troubleshooting
- Payment/upgrade clarification

### 3. Soft Skills Training Rules (8 core rules)
- CARE Sequence Discipline (Confirm→Acknowledge→Reassure→Explain)
- Empathy vs Sympathy vs Apology detection
- Discovery "Rule of 3" & Alignment
- Fixed Schedule Objection Handling
- Ownership & Willingness signals
- Organized Call Flow validation
- Referral Transition (Pain→Benefit→Offer)

---

## Database Changes

### 1. New Table: `sla_rules`
```sql
- id (uuid)
- rule_code (text) -- e.g., 'WA_FU_30MIN'
- name (text)
- sla_type (enum: 'hard', 'soft')
- time_requirement_minutes (integer, nullable)
- penalty_points (integer)
- affected_attribute (text) -- 'soft_skills', 'process_compliance', etc.
- description (text)
- is_active (boolean)
```

### 2. New Table: `sop_rules`
```sql
- id (uuid)
- rule_code (text) -- e.g., 'CCS-1', 'SS-CARE'
- rule_type (enum: 'common_concern', 'soft_skill')
- name (text)
- required_actions (jsonb) -- array of required steps
- scoring_impact (jsonb) -- points per attribute
- auto_deduct_conditions (jsonb, nullable)
- nlp_signals (jsonb) -- phrases to detect
- is_active (boolean)
```

### 3. New Table: `audit_rule_evaluations`
```sql
- id (uuid)
- audit_id (uuid) -- references call_audits
- rule_id (uuid) -- references sop_rules
- passed (boolean)
- evidence (text)
- points_awarded (integer)
- points_deducted (integer)
- created_at (timestamp)
```

### 4. New Table: `audit_sla_flags`
```sql
- id (uuid)
- audit_id (uuid)
- sla_rule_id (uuid)
- breach_type (enum: 'hard', 'soft')
- time_delta_minutes (integer, nullable)
- penalty_applied (integer)
- notes (text)
- created_at (timestamp)
```

---

## Edge Function Updates

### Enhanced `analyze-call-quality` System Prompt

The AI prompt will be expanded to include:

**A. CARE Sequence Detection**
```text
CARE SEQUENCE DISCIPLINE:
- Detect if agent follows: Confirm → Acknowledge → Reassure → Explain
- Solution given before CARE = -4 points from Soft Skills
- Correct sequence = +4 points
- NLP Cues: empathy markers, reassurance promises, solution framing order
```

**B. Common Concern Rules**
```text
COMMON CONCERNS CHECKLIST (evaluate if concern type detected):
- CCS-1: Scheduling/Cancellation → Policy + rebook + tutorial link + remark
- CCS-2: Teacher Change → Fixed Schedule clarification + reassurance
- CCS-3: No Improvement → Progress tools + study plan + oral test offer
- CCS-4: Repetition Complaints → Spiral learning explanation
- CCS-5: Level Mismatch → Placement test verification + new test offer
- CCS-6: Duration Dispute → 25-min standard clarification
- CCS-7: Referral Privacy → Anonymous processing + privacy flag
- CCS-8: Referral/Reward Inquiry → Flow explanation + app guidance
- CCS-9: Camera/Mic Issues → Troubleshooting order + tech escalation
- CCS-10: Payment/Upgrade → Order review + SS coordination
```

**C. Soft Skills Training Rules**
```text
SOFT SKILLS EVALUATION:
- SS-ESA: Empathy (preferred) vs Sympathy (avoid) vs Apology (when accountable)
- SS-DISC: Discovery Rule of 3 (≥3 questions before solution) → +2 Process, +2 Soft
- SS-FIX: Fixed Schedule Objection → Habit/Momentum/Outcomes framing
- SS-OWN: Ownership signals (owner + timeline stated, logged in remark) → +3 Soft
- SS-WTH: Willingness (Offer → Demonstrate → Confirm) → +3 Soft
- SS-FLOW: Call flow order check (Greeting→Discovery→Solve→App→Referral→Wrap)
- SS-RTS: Referral transition (Pain→Benefit→CTA with opt-out)
```

**D. Enhanced Output Schema**
```json
{
  "summary": "...",
  "care_sequence_analysis": {
    "sequence_followed": true/false,
    "sequence_order": ["confirm", "acknowledge", "reassure", "explain"],
    "sequence_breaks": [],
    "score_impact": 4 or -4
  },
  "sla_compliance": {
    "flags": [
      {"rule": "WA_FU_30MIN", "status": "compliant/breach", "time_delta": null}
    ],
    "total_penalty": 0
  },
  "common_concern_handling": {
    "detected_concern": "scheduling_cancellation",
    "rule_applied": "CCS-1",
    "required_actions_completed": ["explain_policy", "guide_rebook"],
    "required_actions_missed": ["wa_tutorial_link"],
    "score_impact": {"process_compliance": 2, "documentation": 0}
  },
  "soft_skills_rules": {
    "care_discipline": {"passed": true, "score": 4},
    "empathy_vs_sympathy": {"type_used": "empathy", "score": 2},
    "discovery_rule_of_3": {"question_count": 4, "passed": true, "score": 4},
    "ownership_signals": {"found": true, "evidence": "...", "score": 3},
    "willingness_checklist": {"offer": true, "demonstrate": true, "confirm": true, "score": 3},
    "call_flow_order": {"order_correct": true, "skipped_steps": [], "score": 2},
    "referral_transition": {"flow_followed": true, "opt_out_respected": true, "score": 2}
  },
  "nlp_signals_detected": {
    "empathy": ["I understand...", "I hear your concern..."],
    "ownership": ["I'll take care of this today..."],
    "discovery": ["What's your main goal?"],
    "verified_info": ["According to the CRM..."]
  },
  "coaching_auto_flags": {
    "low_empathy_signals": false,
    "below_3_discovery_questions": false,
    "care_sequence_violation": false
  },
  "category_scores": { /* existing weighted structure */ },
  "rule_evaluations": [
    {"rule_code": "SS-CARE", "passed": true, "points": 4},
    {"rule_code": "SS-DISC", "passed": true, "points": 4},
    {"rule_code": "CCS-1", "passed": false, "points": -1}
  ],
  "weighted_total_score": 85.2
}
```

---

## Frontend Component Changes

### 1. New Component: `CARESequenceDisplay.tsx`
Visual display of CARE sequence adherence with timeline markers

### 2. New Component: `SLAComplianceCard.tsx`
Shows SLA status with color-coded flags (green=compliant, yellow=soft breach, red=hard breach)

### 3. New Component: `RuleEvaluationsList.tsx`
Expandable list showing each rule evaluated with pass/fail and evidence

### 4. New Component: `NLPSignalsPanel.tsx`
Displays detected NLP signals grouped by category

### 5. Update: `AIAnalysisReport.tsx`
- Add CARE sequence section
- Add SLA compliance section
- Add common concern handling section
- Add rule evaluations accordion
- Add coaching auto-flags warning banner

### 6. Update: `QualityScorecardTab.tsx`
- Display point additions/deductions from rules
- Show auto-calculated bonuses/penalties
- Add rule-based score adjustments section

### 7. Update: `CoachingTicketTab.tsx`
- Auto-populate coaching flags as coaching points
- Priority based on violation severity

---

## Scoring Calibration Changes

### Attribute 1 - Soft Skills (50%)
| Rule | Points |
|------|--------|
| CARE sequence correct | +4 |
| CARE sequence violation | -4 |
| Empathy (not sympathy) | +2 |
| Pseudo-apology detected | -2 |
| Ownership signals | +3 |
| Missing ownership | -3 |
| Willingness checklist (3/3) | +3 |

### Attribute 2 - Process Compliance (30%)
| Rule | Points |
|------|--------|
| Discovery Rule of 3 | +2 |
| Below 3 questions | -3 |
| Organized call flow | +2 |
| Skipped major step | -2 |
| Common concern handling | +1 to +2 per rule |
| SLA breach (soft) | -5 each |
| SLA breach (hard) | Cap at 15/30 |

### Attribute 3 - Forms Audit (10%)
| Rule | Points |
|------|--------|
| Ownership logging | +1 |
| Concern-specific remark | +1 |
| No remark | 0/10 total |

### Attribute 4 - Customer Engagement (10%)
| Rule | Points |
|------|--------|
| Fixed schedule handling | +2 |
| Referral transition flow | +2 |
| App guidance/self-help | +3 |
| FCR/follow-up | +2 |

---

## Files to Create/Modify

| File | Action | Description |
|------|--------|-------------|
| `supabase/migrations/...` | CREATE | Add sla_rules, sop_rules, audit_rule_evaluations tables |
| `supabase/functions/analyze-call-quality/index.ts` | UPDATE | Massive prompt expansion with all rules |
| `src/components/monitor/CARESequenceDisplay.tsx` | CREATE | CARE sequence visualization |
| `src/components/monitor/SLAComplianceCard.tsx` | CREATE | SLA status display |
| `src/components/monitor/RuleEvaluationsList.tsx` | CREATE | Rule-by-rule breakdown |
| `src/components/monitor/NLPSignalsPanel.tsx` | CREATE | NLP signal detection display |
| `src/components/monitor/AIAnalysisReport.tsx` | UPDATE | Add new analysis sections |
| `src/components/monitor/QualityScorecardTab.tsx` | UPDATE | Rule-based adjustments display |
| `src/components/monitor/CoachingTicketTab.tsx` | UPDATE | Auto-flag integration |
| `src/pages/Monitor.tsx` | UPDATE | Layout for new components |

---

## Mandatory Remark Template (10 fields)

The AI will validate remarks against this template:

1. Reason for contact / bucket
2. Customer emotion & acknowledgement
3. Root Cause Analysis
4. Actions taken (attempts, FU, troubleshooting)
5. Policies explained / verified sources
6. Data cited (tests, attendance, progress)
7. Referrals & app guidance
8. Resolution/FCR or Follow-up (date/time)
9. Escalations
10. Next steps & owner

---

## Seed Data for Rules

### SLA Rules (12 rules)
```text
- WA_FU_30MIN: WhatsApp follow-up within 30 min (hard breach)
- REMARK_15MIN: Remark entry within 15 min (hard breach)
- SOP_CALL_10MIN: 2 calls within 10 min gap (hard breach)
- FINAL_CALL_24HR: Final call same shift ≤24 hrs (hard breach)
- ESCALATION_30MIN: CC escalation within 30 min (hard breach)
- IT_ESCALATION_24HR: Tech escalation within 24 hrs (soft breach)
- FIRST_CONTACT_SAME_DAY: First pass same day (soft breach)
- WA_RECAP_30MIN: WA recap post-call within 30 min (soft breach)
```

### Common Concern Rules (10 rules from PDF)
```text
CCS-1 to CCS-10 as defined in the document
```

### Soft Skills Rules (8 rules from PPT)
```text
SS-CARE, SS-ESA, SS-DISC, SS-FIX, SS-OWN, SS-WTH, SS-FLOW, SS-RTS
```

---

## Implementation Order

1. Database migration with new tables and seed data
2. Update edge function with comprehensive prompt
3. Create CARE sequence display component
4. Create SLA compliance card component
5. Create rule evaluations list component
6. Create NLP signals panel component
7. Update AIAnalysisReport with new sections
8. Update QualityScorecardTab with rule adjustments
9. Update CoachingTicketTab with auto-flags
10. Test end-to-end with sample transcripts

