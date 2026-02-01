import { Trophy, Users, Building2 } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

interface RankingCardProps {
  floorRank: number | null;
  bigTeamRank: number | null;
  smallTeamRank: number | null;
  totalFloor: number;
  totalBigTeam: number;
  totalSmallTeam: number;
}

export function RankingCard({
  floorRank,
  bigTeamRank,
  smallTeamRank,
  totalFloor,
  totalBigTeam,
  totalSmallTeam,
}: RankingCardProps) {
  const getRankColor = (rank: number | null, total: number) => {
    if (!rank) return 'text-muted-foreground';
    const percentile = rank / total;
    if (percentile <= 0.1) return 'text-yellow-500';
    if (percentile <= 0.25) return 'text-green-500';
    if (percentile <= 0.5) return 'text-blue-500';
    return 'text-muted-foreground';
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Trophy className="h-5 w-5 text-yellow-500" />
          Your Rankings
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm">Floor Rank</span>
          </div>
          <span className={`font-bold ${getRankColor(floorRank, totalFloor)}`}>
            {floorRank ? `#${floorRank}` : '--'} <span className="text-xs text-muted-foreground">/ {totalFloor}</span>
          </span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm">Big Team Rank</span>
          </div>
          <span className={`font-bold ${getRankColor(bigTeamRank, totalBigTeam)}`}>
            {bigTeamRank ? `#${bigTeamRank}` : '--'} <span className="text-xs text-muted-foreground">/ {totalBigTeam}</span>
          </span>
        </div>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            <span className="text-sm">Small Team Rank</span>
          </div>
          <span className={`font-bold ${getRankColor(smallTeamRank, totalSmallTeam)}`}>
            {smallTeamRank ? `#${smallTeamRank}` : '--'} <span className="text-xs text-muted-foreground">/ {totalSmallTeam}</span>
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
