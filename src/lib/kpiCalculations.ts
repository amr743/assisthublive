// Weighted KPI calculation utilities
// Business rules:
// IUR: 30% weight, 40% achievement target
// SOPs Total: 35% weight, 100% achievement target
// Class Consumption (12+): 20% weight, 73% achievement target
// Referrals: 15% weight, 100% achievement target
// Quality: Gateway — must be ≥85% to unlock full KPI score

export const KPI_WEIGHTS = {
  iur: 0.30,
  sop: 0.35,
  classConsumption: 0.20,
  referrals: 0.15,
} as const;

export const KPI_TARGETS = {
  iur: 40,         // 40% achievement target
  sop: 100,        // 100% SOP total score
  classConsumption: 73, // 73% of 12+ classes
  referrals: 100,  // 100% referral achievement rate
  qualityGateway: 85,  // 85% minimum quality score
} as const;

export interface KPIBreakdown {
  iurActual: number;
  iurAchievement: number;
  iurWeighted: number;
  sopActual: number;
  sopAchievement: number;
  sopWeighted: number;
  classActual: number;
  classAchievement: number;
  classWeighted: number;
  referralActual: number;
  referralAchievement: number;
  referralWeighted: number;
  rawScore: number;
  qualityScore: number;
  qualityGatewayPassed: boolean;
  finalScore: number;
}

/**
 * Calculate weighted KPI score with quality gateway
 * @param iurPct - IUR achievement percentage (e.g., 35 means 35%)
 * @param sopTotalScore - SOP total score (0-100+)
 * @param class12PlusPct - Class 12+ consumption percentage
 * @param referralAchRate - Referral achievement rate (paid_achieved / target * 100)
 * @param qualityScore - Quality score from audits (0-100)
 */
export function calculateWeightedKPI(
  iurPct: number,
  sopTotalScore: number,
  class12PlusPct: number,
  referralAchRate: number,
  qualityScore: number
): KPIBreakdown {
  // Achievement = min(100, (actual / target) * 100) — capped at 100%
  const iurAchievement = Math.min(100, (iurPct / KPI_TARGETS.iur) * 100);
  const sopAchievement = Math.min(100, (sopTotalScore / KPI_TARGETS.sop) * 100);
  const classAchievement = Math.min(100, (class12PlusPct / KPI_TARGETS.classConsumption) * 100);
  const referralAchievement = Math.min(100, (referralAchRate / KPI_TARGETS.referrals) * 100);

  // Weighted contributions
  const iurWeighted = iurAchievement * KPI_WEIGHTS.iur;
  const sopWeighted = sopAchievement * KPI_WEIGHTS.sop;
  const classWeighted = classAchievement * KPI_WEIGHTS.classConsumption;
  const referralWeighted = referralAchievement * KPI_WEIGHTS.referrals;

  const rawScore = iurWeighted + sopWeighted + classWeighted + referralWeighted;

  // Quality gateway
  const qualityGatewayPassed = qualityScore >= KPI_TARGETS.qualityGateway;
  const finalScore = qualityGatewayPassed
    ? rawScore
    : rawScore * (qualityScore / KPI_TARGETS.qualityGateway);

  return {
    iurActual: iurPct,
    iurAchievement,
    iurWeighted,
    sopActual: sopTotalScore,
    sopAchievement,
    sopWeighted,
    classActual: class12PlusPct,
    classAchievement,
    classWeighted,
    referralActual: referralAchRate,
    referralAchievement,
    referralWeighted,
    rawScore,
    qualityScore,
    qualityGatewayPassed,
    finalScore,
  };
}

/**
 * Calculate referral achievement rate from targets and actuals
 */
export function getReferralAchievementRate(
  paidAchieved: number,
  paidTarget: number
): number {
  if (paidTarget <= 0) return 0;
  return Math.min(100, (paidAchieved / paidTarget) * 100);
}
