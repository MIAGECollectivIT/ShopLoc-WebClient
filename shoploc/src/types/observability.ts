export type BenchmarkPeriod = '30d' | '90d' | '180d' | '365d';

export type BenchmarkGranularity = 'DAY' | 'WEEK' | 'MONTH';

export type BenchmarkComparisonScope = 'OWN_CATEGORY' | 'OTHER_CATEGORY' | 'ALL';

export interface BenchmarkLoyaltyRate {
  euroAmount: number;
  pointsReward: number;
}

export interface BenchmarkMetricsSummary {
  pointsEarned: number;
  pointsRedeemed: number;
  pointsEarnedEuroValue?: number;
  pointsRedeemedEuroValue?: number;
  redemptionRatePercent: number;
  earnTransactionCount: number;
  redeemTransactionCount: number;
}

export interface BenchmarkSectorAverage {
  pointsEarned: number;
  pointsRedeemed: number;
  redemptionRatePercent: number;
  earnTransactionCount: number;
  redeemTransactionCount: number;
}

export interface BenchmarkComparison {
  pointsEarnedDeltaPercent: number | null;
  pointsRedeemedDeltaPercent: number | null;
  redemptionRateDeltaPoints: number;
}

export interface BenchmarkChannelItem {
  channel: 'PHYSICAL' | 'CLICK_AND_COLLECT' | string;
  storePointsEarned: number;
  sectorAvgPointsEarned: number;
  storePointsRedeemed: number;
  sectorAvgPointsRedeemed: number;
}

export interface BenchmarkTimeSeriesPoint {
  bucket: string;
  label: string;
  storePointsEarned: number;
  sectorAvgPointsEarned: number;
  storePointsRedeemed: number;
  sectorAvgPointsRedeemed: number;
}

export interface StoreBenchmarkResponse {
  storeUid: string;
  category: string;
  comparisonScope?: BenchmarkComparisonScope | string;
  comparisonCategory?: string | null;
  availableCategories?: string[];
  period: BenchmarkPeriod | string;
  granularity: BenchmarkGranularity | string;
  from: string;
  to: string;
  available: boolean;
  unavailableReason: string | null;
  sectorStoreCount: number;
  loyaltyRate?: BenchmarkLoyaltyRate | null;
  storeMetrics: BenchmarkMetricsSummary | null;
  sectorAverage: BenchmarkSectorAverage | null;
  comparison: BenchmarkComparison | null;
  channelBreakdown: BenchmarkChannelItem[];
  timeSeries: BenchmarkTimeSeriesPoint[];
  lastSyncedAt: string | null;
}

export type ProfitabilityPeriod = 'month' | 'quarter' | '180d' | 'year';

export interface ProfitabilityRevenueSummary {
  totalRevenueEur: number;
  clickAndCollectRevenueEur: number;
  physicalRevenueEur: number;
  totalTransactions: number;
  clickAndCollectTransactions: number;
  physicalTransactions: number;
}

export interface ProfitabilityPointsSummary {
  pointsEarned: number;
  pointsRedeemed: number;
  netPointsBalance: number;
  earnTransactions: number;
  redeemTransactions: number;
}

export interface ProfitabilityTopGiftItem {
  giftUid: string;
  giftName: string;
  quantityRedeemed: number;
  pointsCostTotal: number;
  unitMarketValueEur: number;
  totalMarketValueEur: number;
}

export interface ProfitabilityGiftSummary {
  totalGiftsRedeemed: number;
  totalMarketValueEur: number;
  topGifts: ProfitabilityTopGiftItem[];
}

export interface ProfitabilityDailyPoint {
  date: string;
  clickAndCollectRevenueEur: number;
  physicalRevenueEur: number;
  totalRevenueEur: number;
  pointsEarned: number;
  pointsRedeemed: number;
}

export interface StoreProfitabilityResponse {
  storeUid: string;
  period: ProfitabilityPeriod | string;
  fromDate: string;
  toDate: string;
  revenue: ProfitabilityRevenueSummary;
  points: ProfitabilityPointsSummary;
  gifts: ProfitabilityGiftSummary;
  timeSeries: ProfitabilityDailyPoint[];
}

export type VfpStatusFilter = 'ALL' | 'VFP' | 'STANDARD';

export interface EconomicImpactSummary {
  totalRevenueEur: number;
  totalTransactions: number;
  averageBasketEur: number;
  mobilityCostEur: number;
  parkingUsageCount: number;
  parkingCostEur: number;
  transitUsageCount: number;
  transitCostEur: number;
  municipalityRoiPercent: number;
  municipalityRoiMultiplier: number;
  partnerCostEur: number;
}

export interface MobilityVsRevenuePoint {
  date: string;
  revenueEur: number;
  mobilityCostEur: number;
  parkingCount: number;
  transitCount: number;
}

export interface VfpDynamicsPoint {
  date: string;
  vfpRevenueEur: number;
  standardRevenueEur: number;
  vfpTransactions: number;
  standardTransactions: number;
}

export interface VfpDynamics {
  vfpRevenueEur: number;
  vfpTransactions: number;
  vfpSharePercent: number;
  standardRevenueEur: number;
  standardTransactions: number;
  standardSharePercent: number;
  series: VfpDynamicsPoint[];
}

export interface AttendanceMatrixRow {
  category: string;
  clickAndCollectTx: number;
  clickAndCollectRevenueEur: number;
  physicalTx: number;
  physicalRevenueEur: number;
  totalTx: number;
  totalRevenueEur: number;
}

export interface AdminEconomicImpactResponse {
  from: string;
  to: string;
  category: string;
  vfpStatus: VfpStatusFilter;
  availableCategories: string[];
  summary: EconomicImpactSummary;
  mobilityVsRevenueSeries: MobilityVsRevenuePoint[];
  vfpDynamics: VfpDynamics;
  attendanceMatrix: AttendanceMatrixRow[];
}

export interface DecisionChannelSummary {
  clickAndCollectRevenueEur: number;
  clickAndCollectTx: number;
  clickAndCollectSharePercent: number;
  physicalRevenueEur: number;
  physicalTx: number;
  physicalSharePercent: number;
  totalRevenueEur: number;
  totalTransactions: number;
  totalGiftsRedeemed: number;
  totalGiftsValueEur: number;
  activeContributingStores: number;
}

export interface ChannelEvolutionPoint {
  date: string;
  clickAndCollectRevenueEur: number;
  physicalRevenueEur: number;
  clickAndCollectTx: number;
  physicalTx: number;
}

export interface DecisionTopProductItem {
  productName: string;
  storeUid: string;
  storeName: string;
  category: string;
  quantitySold: number;
  revenueEur: number;
}

export interface DecisionTopGiftItem {
  giftUid: string;
  giftName: string;
  quantityRedeemed: number;
  pointsCostTotal: number;
  marketValueEur: number;
}

export interface DecisionTopMerchantItem {
  storeUid: string;
  storeName: string;
  category: string;
  totalRevenueEur: number;
  clickAndCollectRevenueEur: number;
  physicalRevenueEur: number;
  pointsEarned: number;
  pointsRedeemed: number;
  giftsRedeemedCount: number;
  giftsValueEur: number;
}

export interface AdminDecisionSupportResponse {
  from: string;
  to: string;
  category: string;
  availableCategories: string[];
  channelSummary: DecisionChannelSummary;
  channelEvolutionSeries: ChannelEvolutionPoint[];
  topProducts: DecisionTopProductItem[];
  topGifts: DecisionTopGiftItem[];
  topMerchants: DecisionTopMerchantItem[];
}
