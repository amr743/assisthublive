

## Plan: Show Full Team Ranking for All Roles on Home Page

### Problem
The `RankingCard` currently scopes rankings to only the user's team for non-global roles (agents, senior agents, coaches, team leaders). The user wants **all agents in the team** to appear in the ranking list — not just the top 3 — so every team member can see where they stand.

### Changes

#### `src/components/home/RankingCard.tsx`

1. **Always scope to team** — Keep the team-scoping logic (fetch team member IDs via `get_team_member_ids`), but apply it for ALL roles including agents and senior agents. Global roles continue to see all teams.

2. **Show ALL ranked agents, not just top 3** — Replace `setTop3(agentsWithKPI.slice(0, 3)...)` with the full sorted list. Rename `top3` state to `rankedAgents`.

3. **Update UI to render full ranking list** — Show all agents with their rank number, with special styling for positions 1-3 (gold/silver/bronze) and plain styling for 4th onward. Add a `ScrollArea` for teams with many agents.

4. **Update scope label** — Change from "Your Team" / "All Teams" to always reflect the actual scope clearly.

### Visual Result
- Ranks 1-3: Keep existing gold/silver/bronze gradient badges
- Ranks 4+: Simple numbered circle with neutral styling
- All agents visible in a scrollable list
- Category Leaders section remains unchanged below

### Files to Modify
| File | Change |
|------|--------|
| `src/components/home/RankingCard.tsx` | Show all ranked agents instead of top 3; keep team scoping for all roles |

