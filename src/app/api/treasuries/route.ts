import { NextRequest, NextResponse } from "next/server";
import {
  fetchAssetPriceHistory,
  fetchEntityMap,
  fetchEntityMetricsBatch,
  fetchMultiAssetSpots,
  fetchRawTreasury,
  fetchSolanaDexMarketDepth,
  mapRawCompanies,
} from "@/lib/coingecko";
import { fetchLiveSolanaSupply } from "@/lib/solana";
import type { SolanaOnChainContext, TreasuryAsset, TreasuryDatasetResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ASSET_META: Record<TreasuryAsset, { symbol: "SOL" | "BTC" | "ETH"; name: string }> = {
  solana: { symbol: "SOL", name: "Solana" },
  bitcoin: { symbol: "BTC", name: "Bitcoin" },
  ethereum: { symbol: "ETH", name: "Ethereum" },
};

export async function GET(req: NextRequest) {
  try {
    const rawAsset = (req.nextUrl.searchParams.get("asset") || "solana").toLowerCase();
    const asset: TreasuryAsset =
      rawAsset === "bitcoin" || rawAsset === "ethereum" || rawAsset === "solana" ? rawAsset : "solana";

    const [solRaw, btcRaw, ethRaw, spots, entityMap, history, solDex] = await Promise.all([
      fetchRawTreasury("solana"),
      fetchRawTreasury("bitcoin"),
      fetchRawTreasury("ethereum"),
      fetchMultiAssetSpots(),
      fetchEntityMap(),
      fetchAssetPriceHistory(asset),
      fetchSolanaDexMarketDepth(),
    ]);

    const fallbackCircSol = spots.solana.usd > 0 ? spots.solana.marketCap / spots.solana.usd : 0;
    const solSupply = await fetchLiveSolanaSupply(fallbackCircSol);

    const activeRaw = asset === "solana" ? solRaw : asset === "bitcoin" ? btcRaw : ethRaw;
    const spot = spots[asset];

    // Enrich top 10 companies of the active asset with live CoinGecko mNAV & NAV/share
    const topIds = (activeRaw.companies || [])
      .slice(0, 10)
      .map((c) => entityMap.get(c.symbol.toUpperCase()) || entityMap.get(c.name.toLowerCase()))
      .filter((id): id is string => Boolean(id));

    const metricsMap = await fetchEntityMetricsBatch(topIds);
    const companies = mapRawCompanies(activeRaw, entityMap, metricsMap);

    const disclosed = companies.filter((c) => c.totalEntryValueUsd > 0 && c.totalHoldings > 0);
    const disclosedHoldingsTotal = disclosed.reduce((s, c) => s + c.totalHoldings, 0);
    const disclosedEntryCostTotalUsd = disclosed.reduce((s, c) => s + c.totalEntryValueUsd, 0);
    const disclosedCurrentValueTotalUsd = disclosed.reduce((s, c) => s + c.totalHoldings * spot.usd, 0);
    const weightedAvgEntryPriceUsd =
      disclosedHoldingsTotal > 0 ? Number((disclosedEntryCostTotalUsd / disclosedHoldingsTotal).toFixed(2)) : null;

    let solanaContext: SolanaOnChainContext | null = null;
    if (solSupply) {
      const corpSol = solRaw.total_holdings || 0;
      const corpSolUsd = corpSol * spots.solana.usd;
      solanaContext = {
        slot: solSupply.slot,
        epoch: solSupply.epoch,
        circulatingSol: solSupply.circulatingSol,
        totalSol: solSupply.totalSol,
        corporateShareOfCirculatingPct: Number(((corpSol / solSupply.circulatingSol) * 100).toFixed(2)),
        topSolDexLiquidityUsd: solDex.liquidityUsd,
        topSolDexVolume24hUsd: solDex.volume24hUsd,
        daysOfDexVolToAbsorbCorporateSol:
          solDex.volume24hUsd > 0 ? Number((corpSolUsd / solDex.volume24hUsd).toFixed(1)) : null,
      };
    }

    const payload: TreasuryDatasetResponse = {
      asset,
      assetSymbol: ASSET_META[asset].symbol,
      assetName: ASSET_META[asset].name,
      spotPriceUsd: spot.usd,
      change24hPct: spot.change24h,
      marketCapUsd: spot.marketCap,
      volume24hUsd: spot.volume24h,
      totalHoldings: Number(activeRaw.total_holdings || 0),
      totalValueUsd: Number(activeRaw.total_value_usd || 0),
      marketCapDominancePct: Number(activeRaw.market_cap_dominance || 0),
      companyCount: companies.length,
      disclosedCostCount: disclosed.length,
      disclosedHoldingsTotal,
      disclosedEntryCostTotalUsd,
      disclosedCurrentValueTotalUsd,
      weightedAvgEntryPriceUsd,
      companies,
      priceHistory: history,
      allAssetTotals: {
        solana: {
          holdings: Number(solRaw.total_holdings || 0),
          valueUsd: Number(solRaw.total_value_usd || 0),
          dominancePct: Number(solRaw.market_cap_dominance || 0),
          companiesCount: solRaw.companies?.length || 0,
          spotPriceUsd: spots.solana.usd,
        },
        bitcoin: {
          holdings: Number(btcRaw.total_holdings || 0),
          valueUsd: Number(btcRaw.total_value_usd || 0),
          dominancePct: Number(btcRaw.market_cap_dominance || 0),
          companiesCount: btcRaw.companies?.length || 0,
          spotPriceUsd: spots.bitcoin.usd,
        },
        ethereum: {
          holdings: Number(ethRaw.total_holdings || 0),
          valueUsd: Number(ethRaw.total_value_usd || 0),
          dominancePct: Number(ethRaw.market_cap_dominance || 0),
          companiesCount: ethRaw.companies?.length || 0,
          spotPriceUsd: spots.ethereum.usd,
        },
      },
      solanaContext,
      fetchedAt: new Date().toISOString(),
    };

    return NextResponse.json(payload);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load treasury data";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
