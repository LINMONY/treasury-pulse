export type TreasuryAsset = "solana" | "bitcoin" | "ethereum";

export type RiskGrade =
  | "deep_underwater"
  | "underwater"
  | "thin_buffer"
  | "cushioned"
  | "undisclosed";

export interface TreasuryCompanyRow {
  entityId: string | null;
  name: string;
  symbol: string;
  country: string;
  totalHoldings: number;
  totalEntryValueUsd: number;
  totalCurrentValueUsd: number;
  pctOfTotalSupply: number;
  mNav: number | null;
  assetPerShareUsd: number | null;
}

export interface EvaluatedCompany extends TreasuryCompanyRow {
  simulatedValueUsd: number;
  avgEntryPriceUsd: number | null;
  unrealizedPnlUsd: number | null;
  unrealizedPnlPct: number | null;
  dropToBreakevenPct: number | null;
  rallyToBreakevenPct: number | null;
  riskGrade: RiskGrade;
}

export interface PricePoint {
  ts: number;
  dateLabel: string;
  price: number;
}

export interface SolanaOnChainContext {
  slot: number;
  epoch: number;
  circulatingSol: number;
  totalSol: number;
  corporateShareOfCirculatingPct: number;
  topSolDexLiquidityUsd: number;
  topSolDexVolume24hUsd: number;
  daysOfDexVolToAbsorbCorporateSol: number | null;
}

export interface TreasuryDatasetResponse {
  asset: TreasuryAsset;
  assetSymbol: "SOL" | "BTC" | "ETH";
  assetName: string;
  spotPriceUsd: number;
  change24hPct: number;
  marketCapUsd: number;
  volume24hUsd: number;
  totalHoldings: number;
  totalValueUsd: number;
  marketCapDominancePct: number;
  companyCount: number;
  disclosedCostCount: number;
  disclosedHoldingsTotal: number;
  disclosedEntryCostTotalUsd: number;
  disclosedCurrentValueTotalUsd: number;
  weightedAvgEntryPriceUsd: number | null;
  companies: TreasuryCompanyRow[];
  priceHistory: PricePoint[];
  allAssetTotals: Record<
    TreasuryAsset,
    { holdings: number; valueUsd: number; dominancePct: number; companiesCount: number; spotPriceUsd: number }
  >;
  solanaContext: SolanaOnChainContext | null;
  fetchedAt: string;
}

export interface TreasuryTransactionItem {
  dateMs: number;
  dateLabel: string;
  coinId: string;
  type: string;
  holdingNetChange: number;
  transactionValueUsd: number;
  holdingBalance: number;
  averageEntryPriceUsd: number | null;
  sourceUrl: string | null;
}

export interface EntityDetailResponse {
  id: string;
  name: string;
  symbol: string;
  country: string;
  figi: string | null;
  websiteUrl: string | null;
  twitterHandle: string | null;
  totalTreasuryValueUsd: number;
  unrealizedPnlUsd: number | null;
  mNav: number | null;
  assetPerShareUsd: number | null;
  transactions: TreasuryTransactionItem[];
}
