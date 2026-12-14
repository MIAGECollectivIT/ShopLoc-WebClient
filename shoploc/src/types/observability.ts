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
