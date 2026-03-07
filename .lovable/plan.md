

## Plan: Show Only Top 3 in Weighted KPI Ranking, Unified Team View for All Roles

### Problem
Currently the RankingCard shows ALL agents in the ranking list. The user wants only the **top 3** displayed in the Weighted KPI Ranking section, but with **unified team-wide visibility** for all roles (agents and senior agents see the same team data as team leaders).

### Changes — `src/components/home/RankingCard.tsx`

1. **Keep unified team scoping** — the current logic already scopes to team for non-global roles. No change needed here.

2. **Slice to top 3 only** — Change line 91 to only store the top 3 agents:
   ```ts
   setRankedAgents(agentsWithKPI.slice(0, 3).map((a, i) => ({ ...a, rank: i + 1 })));
   ```

3. **Remove ScrollArea** — With only 3 items, the scroll wrapper is unnecessary. Remove it and simplify the rendering.

4. **Update scope label** — Change to always show "Team Ranking" for non-global roles (already correct).

### Files to Modify
| File | Change |
|------|--------|
| `src/components/home/RankingCard.tsx` | Slice `rankedAgents` to top 3; remove ScrollArea wrapper |

