import { Heart, ShieldCheck, CheckCircle, Smile, TrendingUp, Award, Target, Lightbulb } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { mockCallTranscripts, mockAgents } from '@/data/mockData';

const careFramework = [
  {
    letter: 'C',
    title: 'Compassion',
    description: 'Show genuine care and understanding for customer concerns',
    icon: Heart,
    color: 'text-chart-5',
    bgColor: 'bg-chart-5/10',
    tips: [
      'Acknowledge customer emotions before problem-solving',
      'Use phrases like "I understand how frustrating that must be"',
      'Take time to listen without interrupting'
    ]
  },
  {
    letter: 'A',
    title: 'Accountability',
    description: 'Take ownership of issues and follow through on commitments',
    icon: ShieldCheck,
    color: 'text-chart-1',
    bgColor: 'bg-chart-1/10',
    tips: [
      'Use "I will" instead of "We might"',
      'Provide specific timelines for resolution',
      'Follow up proactively on open issues'
    ]
  },
  {
    letter: 'R',
    title: 'Resolution',
    description: 'Focus on solving problems efficiently and completely',
    icon: CheckCircle,
    color: 'text-chart-3',
    bgColor: 'bg-chart-3/10',
    tips: [
      'Identify the root cause, not just symptoms',
      'Offer multiple solutions when possible',
      'Confirm the issue is fully resolved before ending'
    ]
  },
  {
    letter: 'E',
    title: 'Empathy',
    description: 'Connect emotionally and see situations from customer perspective',
    icon: Smile,
    color: 'text-chart-2',
    bgColor: 'bg-chart-2/10',
    tips: [
      'Mirror customer language and tone appropriately',
      'Share relatable experiences when appropriate',
      'Validate feelings before moving to solutions'
    ]
  }
];

export default function Coaching() {
  const { role, user } = useAuth();

  // Get coaching data based on role
  const getCoachingData = () => {
    if (role === 'agent') {
      const agentCalls = mockCallTranscripts.filter(c => c.agentId === user?.id);
      return {
        scores: {
          compassion: 82,
          accountability: 88,
          resolution: 90,
          empathy: 85
        },
        overall: 86,
        trend: 5,
        areasToImprove: ['compassion', 'empathy'],
        strengths: ['resolution', 'accountability']
      };
    }

    // Aggregate for team leaders/managers
    return {
      scores: {
        compassion: 80,
        accountability: 85,
        resolution: 88,
        empathy: 82
      },
      overall: 84,
      trend: 3,
      areasToImprove: ['compassion'],
      strengths: ['resolution']
    };
  };

  const data = getCoachingData();

  const recentRecommendations = [
    { agent: 'David Brown', issue: 'Low empathy score', recommendation: 'Practice active listening techniques', priority: 'high' },
    { agent: 'James Wilson', issue: 'Resolution time', recommendation: 'Review escalation procedures', priority: 'medium' },
    { agent: 'Robert Taylor', issue: 'Accountability gaps', recommendation: 'Implement follow-up checklist', priority: 'medium' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">CARE Framework Coaching</h1>
        <p className="text-muted-foreground mt-1">
          {role === 'agent' 
            ? 'Your personalized coaching recommendations based on call analysis'
            : 'Team coaching insights and recommendations'}
        </p>
      </div>

      {/* Overall Score */}
      <Card className="bg-gradient-to-r from-primary/5 to-accent/5 border-primary/20">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Overall CARE Score</p>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-5xl font-bold text-primary">{data.overall}</span>
                <span className="text-muted-foreground">/100</span>
              </div>
              <div className="flex items-center gap-1 mt-2 text-success">
                <TrendingUp className="h-4 w-4" />
                <span className="text-sm font-medium">+{data.trend}% this month</span>
              </div>
            </div>
            <div className="flex gap-2">
              {data.strengths.map(s => (
                <Badge key={s} className="bg-success/10 text-success border-success/20">
                  <Award className="h-3 w-3 mr-1" />
                  Strong {s}
                </Badge>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* CARE Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {careFramework.map((item) => {
          const score = data.scores[item.title.toLowerCase() as keyof typeof data.scores];
          const isWeakArea = data.areasToImprove.includes(item.title.toLowerCase());
          
          return (
            <Card key={item.letter} className={isWeakArea ? 'border-warning/50' : ''}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <div className={`p-2 rounded-lg ${item.bgColor}`}>
                    <item.icon className={`h-5 w-5 ${item.color}`} />
                  </div>
                  <span className={`text-3xl font-bold ${item.color}`}>{item.letter}</span>
                </div>
                <CardTitle className="text-lg">{item.title}</CardTitle>
                <CardDescription className="text-xs">{item.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Score</span>
                    <span className="font-bold text-foreground">{score}%</span>
                  </div>
                  <Progress value={score} className="h-2" />
                  {isWeakArea && (
                    <Badge variant="outline" className="mt-2 bg-warning/10 text-warning border-warning/20">
                      <Target className="h-3 w-3 mr-1" />
                      Focus Area
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Tips & Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-warning" />
              Improvement Tips
            </CardTitle>
            <CardDescription>Focus areas based on your recent calls</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-6">
              {careFramework
                .filter(item => data.areasToImprove.includes(item.title.toLowerCase()))
                .map((item) => (
                  <div key={item.letter}>
                    <h4 className={`font-semibold ${item.color} mb-2`}>{item.title}</h4>
                    <ul className="space-y-2">
                      {item.tips.map((tip, index) => (
                        <li key={index} className="flex items-start gap-2 text-sm text-muted-foreground">
                          <div className={`h-1.5 w-1.5 rounded-full ${item.color.replace('text-', 'bg-')} mt-2`} />
                          {tip}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>

        {['team_leader', 'operation_manager', 'business_line_manager', 'admin', 'coach', 'lnd_management'].includes(role) && (
          <Card>
            <CardHeader>
              <CardTitle>Team Coaching Queue</CardTitle>
              <CardDescription>Agents requiring attention</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentRecommendations.map((rec, index) => (
                  <div key={index} className="flex items-start justify-between p-3 rounded-lg bg-muted/50">
                    <div>
                      <p className="font-medium text-foreground">{rec.agent}</p>
                      <p className="text-sm text-muted-foreground">{rec.issue}</p>
                      <p className="text-sm text-primary mt-1">{rec.recommendation}</p>
                    </div>
                    <Badge variant="outline" className={
                      rec.priority === 'high' 
                        ? 'bg-destructive/10 text-destructive border-destructive/20'
                        : 'bg-warning/10 text-warning border-warning/20'
                    }>
                      {rec.priority}
                    </Badge>
                  </div>
                ))}
              </div>
              <Button className="w-full mt-4" variant="outline">
                View All Recommendations
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
