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
  iur: 40,
  sop: 100,
  classConsumption: 73,
  referrals: 100,
  qualityGateway: 85,
} as const;

export interface KPITargetConfig {
  iurWeight: number;
  iurTarget: number;
  sopWeight: number;
  sopTarget: number;
  classWeight: number;
  classTarget: number;
  referralWeight: number;
  referralTarget: number;
  qualityGateway: number;
}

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

export const DEFAULT_KPI_CONFIG: KPITargetConfig = {
  iurWeight: KPI_WEIGHTS.iur,
  iurTarget: KPI_TARGETS.iur,
  sopWeight: KPI_WEIGHTS.sop,
  sopTarget: KPI_TARGETS.sop,
  classWeight: KPI_WEIGHTS.classConsumption,
  classTarget: KPI_TARGETS.classConsumption,
  referralWeight: KPI_WEIGHTS.referrals,
  referralTarget: KPI_TARGETS.referrals,
  qualityGateway: KPI_TARGETS.qualityGateway,
};

/**
 * Calculate weighted KPI score with quality gateway
 * @param iurPct - IUR achievement percentage (e.g., 35 means 35%)
 * @param sopTotalScore - SOP total score (0-100+)
 * @param class12PlusPct - Class 12+ consumption percentage
 * @param referralAchRate - Referral achievement rate (paid_achieved / target * 100)
 * @param qualityScore - Quality score from audits (0-100)
 * @param config - Optional dynamic targets/weights from kpi_target_settings
 */
export function calculateWeightedKPI(
  iurPct: number,
  sopTotalScore: number,
  class12PlusPct: number,
  referralAchRate: number,
  qualityScore: number,
  config?: KPITargetConfig
): KPIBreakdown {
  const c = config || DEFAULT_KPI_CONFIG;

  // Achievement = min(100, (actual / target) * 100) — capped at 100%
  const iurAchievement = c.iurTarget > 0 ? Math.min(100, (iurPct / c.iurTarget) * 100) : 0;
  const sopAchievement = c.sopTarget > 0 ? Math.min(100, (sopTotalScore / c.sopTarget) * 100) : 0;
  const classAchievement = c.classTarget > 0 ? Math.min(100, (class12PlusPct / c.classTarget) * 100) : 0;
  const referralAchievement = c.referralTarget > 0 ? Math.min(100, (referralAchRate / c.referralTarget) * 100) : 0;

  // Weighted contributions
  const iurWeighted = iurAchievement * c.iurWeight;
  const sopWeighted = sopAchievement * c.sopWeight;
  const classWeighted = classAchievement * c.classWeight;
  const referralWeighted = referralAchievement * c.referralWeight;

  const rawScore = iurWeighted + sopWeighted + classWeighted + referralWeighted;

  // Quality gateway
  const qualityGatewayPassed = qualityScore >= c.qualityGateway;
  const finalScore = qualityGatewayPassed
    ? rawScore
    : c.qualityGateway > 0 ? rawScore * (qualityScore / c.qualityGateway) : rawScore;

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
