import type { EvaluatedCompany, RiskGrade, TreasuryAsset, TreasuryCompanyRow, TreasuryDatasetResponse } from "./types";

export function formatUsdShort(val: number): string {
  if (!Number.isFinite(val)) return "$0";
  const sign = val < 0 ? "-" : "";
  const abs = Math.abs(val);
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  return `${sign}$${abs.toFixed(2)}`;
}

export function formatPriceUsd(val: number): string {
  if (!Number.isFinite(val) || val <= 0) return "$0.00";
  if (val >= 1_000) return `$${val.toLocaleString("en-US", { maximumFractionDigits: 0 })}`;
  return `$${val.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatTokenCount(val: number, symbol: string): string {
  if (!Number.isFinite(val)) return `0 ${symbol}`;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M ${symbol}`;
  if (val >= 10_000) return `${(val / 1_000).toFixed(1)}K ${symbol}`;
  return `${val.toLocaleString("en-US", { maximumFractionDigits: 0 })} ${symbol}`;
}

export function evaluateCompanyAtShock(
  company: TreasuryCompanyRow,
  spotPriceUsd: number,
  shockPct: number
): EvaluatedCompany {
  const simulatedSpot = Math.max(0.01, spotPriceUsd * (1 + shockPct / 100));
  const simulatedValueUsd = company.totalHoldings * simulatedSpot;

  if (!company.totalEntryValueUsd || company.totalEntryValueUsd <= 0 || company.totalHoldings <= 0) {
    return {
      ...company,
      simulatedValueUsd,
      avgEntryPriceUsd: null,
      unrealizedPnlUsd: null,
      unrealizedPnlPct: null,
      dropToBreakevenPct: null,
      rallyToBreakevenPct: null,
      riskGrade: "undisclosed",
    };
  }

  const avgEntryPriceUsd = company.totalEntryValueUsd / company.totalHoldings;
  const unrealizedPnlUsd = simulatedValueUsd - company.totalEntryValueUsd;
  const unrealizedPnlPct = (unrealizedPnlUsd / company.totalEntryValueUsd) * 100;
  // Positive dropToBreakevenPct = cushion before dropping below entry cost
  const dropToBreakevenPct = ((simulatedSpot - avgEntryPriceUsd) / simulatedSpot) * 100;
  const rallyToBreakevenPct =
    simulatedSpot < avgEntryPriceUsd ? ((avgEntryPriceUsd - simulatedSpot) / simulatedSpot) * 100 : 0;

  let riskGrade: RiskGrade = "cushioned";
  if (unrealizedPnlPct <= -35) riskGrade = "deep_underwater";
  else if (unrealizedPnlPct < 0) riskGrade = "underwater";
  else if (dropToBreakevenPct < 20) riskGrade = "thin_buffer";

  return {
    ...company,
    simulatedValueUsd,
    avgEntryPriceUsd: Number(avgEntryPriceUsd.toFixed(2)),
    unrealizedPnlUsd: Number(unrealizedPnlUsd.toFixed(2)),
    unrealizedPnlPct: Number(unrealizedPnlPct.toFixed(1)),
    dropToBreakevenPct: Number(dropToBreakevenPct.toFixed(1)),
    rallyToBreakevenPct: Number(rallyToBreakevenPct.toFixed(1)),
    riskGrade,
  };
}

export function computeNiceTicks(maxVal: number, count = 4): number[] {
  if (!Number.isFinite(maxVal) || maxVal <= 0) return [0, 100];
  const rawStep = maxVal / count;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const niceNorm = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = niceNorm * mag;
  const ticks: number[] = [];
  for (let v = 0; v <= maxVal + step * 0.99; v += step) {
    ticks.push(Math.round(v));
    if (ticks.length > count + 2) break;
  }
  return ticks;
}

export function generateNewsletterNote(
  data: TreasuryDatasetResponse,
  evaluated: EvaluatedCompany[],
  shockPct: number
): string {
  const simSpot = data.spotPriceUsd * (1 + shockPct / 100);
  const disclosed = evaluated.filter((c) => c.unrealizedPnlUsd !== null);
  const underwater = disclosed.filter((c) => (c.unrealizedPnlUsd ?? 0) < 0);
  const totalPnl = disclosed.reduce((s, c) => s + (c.unrealizedPnlUsd ?? 0), 0);
  const topHolder = evaluated[0];
  const scenarioTag = shockPct === 0 ? "at live spot prices" : `under a ${shockPct > 0 ? "+" : ""}${shockPct}% price shock (${formatPriceUsd(simSpot)})`;

  const lines = [
    `### ${data.assetName} Corporate Treasury Note (${new Date(data.fetchedAt).toISOString().slice(0, 10)})`,
    ``,
    `- **Total corporate holdings:** ${data.companyCount} public companies hold **${formatTokenCount(data.totalHoldings, data.assetSymbol)}** (${formatUsdShort(data.totalHoldings * simSpot)} ${scenarioTag}, **${data.marketCapDominancePct.toFixed(2)}%** of ${data.assetSymbol} market cap).`,
    topHolder
      ? `- **Largest public holder:** ${topHolder.name} (${topHolder.symbol}) holds **${formatTokenCount(topHolder.totalHoldings, data.assetSymbol)}** (${formatUsdShort(topHolder.simulatedValueUsd)}).`
      : null,
    disclosed.length > 0
      ? `- **Cost-basis reality check:** Across ${disclosed.length} companies with disclosed purchase costs, **${underwater.length} of ${disclosed.length}** are currently underwater, with aggregate unrealized P&L of **${formatUsdShort(totalPnl)}**${data.weightedAvgEntryPriceUsd ? ` (weighted avg cost: ${formatPriceUsd(data.weightedAvgEntryPriceUsd)}/${data.assetSymbol})` : ""}.`
      : null,
    data.asset === "solana" && data.solanaContext
      ? `- **Solana Mainnet supply share:** Live Solana RPC (Epoch #${data.solanaContext.epoch}) shows corporate treasuries hold **${data.solanaContext.corporateShareOfCirculatingPct.toFixed(2)}%** of all circulating SOL.`
      : null,
    ``,
    `*Source: TreasuryPulse live report — data powered by CoinGecko API & Solana Mainnet RPC.*`,
  ].filter((x): x is string => x !== null);

  return lines.join("\n");
}

function escapeCsvCell(val: string | number | null): string {
  if (val === null || val === undefined) return "";
  const s = String(val);
  // Prevent CSV formula injection in Excel/Sheets
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function buildTreasuryCsv(rows: EvaluatedCompany[], asset: TreasuryAsset): string {
  const headers = [
    "Company",
    "Ticker",
    "Country",
    "Asset",
    "Holdings",
    "EntryCostUSD",
    "AvgEntryPriceUSD",
    "SimulatedValueUSD",
    "UnrealizedPnLUSD",
    "UnrealizedPnLPct",
    "BufferToBreakevenPct",
    "mNAV",
    "Status",
  ];
  const lines = [headers.join(",")];
  for (const r of rows) {
    lines.push(
      [
        r.name,
        r.symbol,
        r.country,
        asset.toUpperCase(),
        r.totalHoldings,
        r.totalEntryValueUsd || "",
        r.avgEntryPriceUsd ?? "",
        Number(r.simulatedValueUsd.toFixed(2)),
        r.unrealizedPnlUsd ?? "",
        r.unrealizedPnlPct ?? "",
        r.dropToBreakevenPct ?? "",
        r.mNav ?? "",
        r.riskGrade,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }
  return lines.join("\n");
}
