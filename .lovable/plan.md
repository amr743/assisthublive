

# 51Talk Adult LOB - AI Quality Analyst Agent

## Overview

Create an AI-powered Quality Analyst agent specialized for 51Talk Adult LOB that analyzes customer service and sales calls from a customer relations perspective. The agent will have advanced analysis capabilities and use a weighted quality scorecard aligned with 51Talk's specific requirements.

---

## AI Agent Capabilities

### Analysis Skills

| Skill | Description |
|-------|-------------|
| **Customer Tone Analysis** | Detect customer emotions, frustration levels, satisfaction indicators throughout the call |
| **Agent Tone Analysis** | Evaluate agent's warmth, professionalism, confidence, and empathy in voice/language |
| **Customer Feedback Analysis** | Identify explicit and implicit customer feedback, satisfaction signals |
| **Root Cause Analysis** | Determine the underlying issue behind the customer's concern |
| **Agent Skill Assessment** | Evaluate customer handling from both customer service and sales perspective |

---

## New Weighted Quality Scorecard

### Score Categories & Weights

```text
                              Quality Scorecard
 ──────────────────────────────────────────────────────────────────────
 
  SOFT SKILLS (50%)                                    Score: __/100
  ├── Showing Empathy                                     [YES] [NO]
  ├── Acknowledgment                                      [YES] [NO]
  ├── Reassurance                                         [YES] [NO]
  ├── Solutions-oriented mindset                          [YES] [NO]
  ├── Ownership                                           [YES] [NO]
  └── Willingness to help                                 [YES] [NO]
  
  PROCESS COMPLIANCE (30%)                             Score: __/100
  ├── Company policy mentioning                           [YES] [NO]
  ├── Taking the right action on the system               [YES] [NO]
  └── Solving the customer concern                        [YES] [NO]
  
  FORMS AUDIT (10%)                                    Score: __/100
  └── Writing proper clear remark on account              [YES] [NO]
  
  CUSTOMER ENGAGEMENT (10%)                            Score: __/100
  ├── Mentioning referrals (proper sales technique)       [YES] [NO]
  ├── Guiding customer through app (self-help)            [YES] [NO]
  ├── First call resolution achieved                      [YES] [NO]
  ├── Booking follow-up time with customer                [YES] [NO]
  ├── All concerns documented in remark                   [YES] [NO]
  └── All resolutions/actions documented in remark        [YES] [NO]
 
 ──────────────────────────────────────────────────────────────────────
  WEIGHTED TOTAL SCORE:  __%
```

### Scoring Logic

```text
Final Score = (Soft Skills Score x 0.50) + 
              (Process Compliance Score x 0.30) + 
              (Forms Audit Score x 0.10) + 
              (Customer Engagement Score x 0.10)
```

---

## Database Changes

### 1. Update quality_attributes Table

Replace current CARE framework attributes with new weighted categories:

```sql
-- Deactivate old CARE attributes
UPDATE quality_attributes SET is_active = false;

-- Insert new 51Talk quality attributes with weights
INSERT INTO quality_attributes (category, attribute_name, description, display_order, weight)
VALUES
  -- Soft Skills (50%)
  ('soft_skills', 'Showing Empathy', 'Agent demonstrated genuine empathy towards customer', 1, 50),
  ('soft_skills', 'Acknowledgment', 'Agent acknowledged the customer concern', 2, 50),
  ('soft_skills', 'Reassurance', 'Agent provided reassurance to the customer', 3, 50),
  ('soft_skills', 'Solutions-oriented mindset', 'Agent focused on finding solutions', 4, 50),
  ('soft_skills', 'Ownership', 'Agent took ownership of the issue', 5, 50),
  ('soft_skills', 'Willingness to help', 'Agent showed genuine willingness to assist', 6, 50),
  
  -- Process Compliance (30%)
  ('process_compliance', 'Company policy mentioning', 'Agent mentioned relevant company policies', 7, 30),
  ('process_compliance', 'Taking right action on system', 'Agent performed correct system actions', 8, 30),
  ('process_compliance', 'Solving customer concern', 'Agent resolved the customer issue', 9, 30),
  
  -- Forms Audit (10%)
  ('forms_audit', 'Proper clear remark', 'Remark is clear, complete, and professional', 10, 10),
  
  -- Customer Engagement (10%)
  ('customer_engagement', 'Referral mention', 'Agent mentioned referral program appropriately', 11, 10),
  ('customer_engagement', 'App guidance', 'Agent guided customer through self-help options', 12, 10),
  ('customer_engagement', 'First call resolution', 'Issue resolved on first contact', 13, 10),
  ('customer_engagement', 'Follow-up booking', 'Scheduled follow-up if needed', 14, 10),
  ('customer_engagement', 'All concerns documented', 'All concerns from call in remark', 15, 10),
  ('customer_engagement', 'All actions documented', 'All resolutions/actions in remark', 16, 10);
```

### 2. Add weight column to quality_attributes

```sql
ALTER TABLE quality_attributes ADD COLUMN weight integer NOT NULL DEFAULT 25;
```

---

## Edge Function Changes

### Update analyze-call-quality Function

New AI system prompt with 51Talk-specific guidelines:

```text
You are an AI Quality Analyst for 51Talk Adult LOB with expertise in customer relations 
analysis. Analyze calls with these skills:

**ANALYSIS CAPABILITIES:**
1. Customer Tone Analysis - Detect emotions, frustration, satisfaction throughout the call
2. Agent Tone Analysis - Evaluate warmth, professionalism, confidence, empathy
3. Customer Feedback Analysis - Identify explicit/implicit feedback and satisfaction signals
4. Root Cause Analysis - Determine the underlying issue behind customer concern
5. Agent Skill Assessment - Evaluate from customer service AND sales perspective

**QUALITY SCORECARD (Weighted):**

1. SOFT SKILLS (50% weight):
   - Showing Empathy: Genuine understanding of customer feelings
   - Acknowledgment: Validating the customer's concern
   - Reassurance: Providing comfort and confidence
   - Solutions-oriented mindset: Focus on resolution
   - Ownership: Taking responsibility
   - Willingness to help: Genuine desire to assist

2. PROCESS COMPLIANCE (30% weight):
   - Company policy mentioning: Relevant policies communicated
   - Taking right action on system: Correct system operations
   - Solving customer concern: Issue resolution achieved

3. FORMS AUDIT (10% weight):
   - Proper clear remark: Complete, professional documentation

4. CUSTOMER ENGAGEMENT (10% weight):
   - Referral mention: Appropriate program introduction
   - App guidance: Self-help options explained
   - First call resolution: Issue resolved on first contact
   - Follow-up booking: Scheduled if needed
   - All concerns documented: Complete remark
   - All actions documented: All resolutions noted

**OUTPUT FORMAT (JSON):**
{
  "summary": "2-3 sentence call summary",
  "customer_tone_analysis": {
    "overall_sentiment": "positive/neutral/negative",
    "emotions_detected": ["frustrated", "appreciative", etc.],
    "satisfaction_indicators": "description"
  },
  "agent_tone_analysis": {
    "professionalism": 0-100,
    "empathy_level": 0-100,
    "confidence": 0-100,
    "notes": "description"
  },
  "root_cause": "The underlying issue...",
  "category_scores": {
    "soft_skills": { "score": 85, "weight": 50, "items": {...} },
    "process_compliance": { "score": 90, "weight": 30, "items": {...} },
    "forms_audit": { "score": 80, "weight": 10, "items": {...} },
    "customer_engagement": { "score": 75, "weight": 10, "items": {...} }
  },
  "weighted_total_score": 85.5,
  "strengths": [...],
  "improvements": [...],
  "coaching_recommendations": [...]
}
```

---

## Frontend Changes

### 1. Update QualityScorecardTab.tsx

- Change from CARE categories to new weighted categories
- Display category weights (50%, 30%, 10%, 10%)
- Calculate weighted total score instead of simple percentage
- Show weight breakdown in score summary

### 2. Update ScorecardCategory.tsx

- Add weight display for each category
- Show contribution to total score

### 3. Update AIAnalysisReport.tsx

- Add customer tone analysis section
- Add agent tone analysis section  
- Add root cause analysis display
- Update scoring display to show weighted categories
- Show weighted total score calculation

### 4. Update Monitor.tsx

- Update page title to reflect "51Talk Quality Analyst"
- Add AI agent personality/branding

---

## Component Structure

```text
src/components/monitor/
├── AIAnalysisReport.tsx          (UPDATE - new analysis sections)
├── QualityScorecardTab.tsx       (UPDATE - weighted categories)
├── ScorecardCategory.tsx         (UPDATE - show weights)
├── ToneAnalysisCard.tsx          (NEW - customer/agent tone display)
├── RootCauseCard.tsx             (NEW - root cause analysis display)
└── WeightedScoreDisplay.tsx      (NEW - weighted score calculation)
```

---

## Files to Create/Modify

| File | Action | Description |
|------|--------|-------------|
| `supabase/migrations/...` | CREATE | Add weight column, seed new attributes |
| `supabase/functions/analyze-call-quality/index.ts` | UPDATE | New 51Talk AI prompt |
| `src/components/monitor/AIAnalysisReport.tsx` | UPDATE | New analysis sections |
| `src/components/monitor/QualityScorecardTab.tsx` | UPDATE | Weighted categories |
| `src/components/monitor/ScorecardCategory.tsx` | UPDATE | Show category weights |
| `src/components/monitor/ToneAnalysisCard.tsx` | CREATE | Tone analysis display |
| `src/components/monitor/RootCauseCard.tsx` | CREATE | Root cause display |
| `src/components/monitor/WeightedScoreDisplay.tsx` | CREATE | Weighted scoring UI |
| `src/pages/Monitor.tsx` | UPDATE | Branding updates |

---

## Weighted Score Calculation Example

```text
Example Scores:
- Soft Skills: 85% (5/6 passed) x 0.50 weight = 42.5
- Process Compliance: 100% (3/3 passed) x 0.30 weight = 30.0
- Forms Audit: 100% (1/1 passed) x 0.10 weight = 10.0
- Customer Engagement: 67% (4/6 passed) x 0.10 weight = 6.7

WEIGHTED TOTAL: 42.5 + 30.0 + 10.0 + 6.7 = 89.2%
```

---

## Quality Guidelines Reference

The AI agent will use these guidelines embedded in its system prompt:

**Soft Skills Guidelines:**
- Empathy: Use phrases like "I understand", acknowledge frustration
- Acknowledgment: "I see what you mean", "I hear your concern"
- Reassurance: "I'll make sure this is resolved", "You're in good hands"
- Solutions-oriented: Focus on what CAN be done, not limitations
- Ownership: "I'll personally ensure...", "Let me handle this for you"
- Willingness: Proactive offers, "Is there anything else?"

**Process Compliance Guidelines:**
- Policy mentions: Explain policies when relevant to the issue
- System actions: Follow SOPs, update records correctly
- Resolution: Confirm issue is actually resolved before closing

**Customer Engagement Guidelines:**
- Referrals: Natural introduction, not forced sales pitch
- App guidance: Empower customer with self-service options
- FCR: Aim to resolve on first contact when possible
- Follow-up: Book if resolution requires time

