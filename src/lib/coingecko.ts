import type {
  EntityDetailResponse,
  PricePoint,
  TreasuryAsset,
  TreasuryCompanyRow,
  TreasuryTransactionItem,
} from "./types";

const PRO_BASE = "https://pro-api.coingecko.com/api/v3";
const CACHE_TTL_MS = 60_000;

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}
const memCache = new Map<string, CacheEntry<unknown>>();

function getApiKey(): string {
  const k = process.env.COINGECKO_API_KEY?.trim();
  if (!k) throw new Error("COINGECKO_API_KEY is not configured in server environment.");
  return k;
}

export async function cgFetch<T>(path: string, ttlMs = CACHE_TTL_MS): Promise<T> {
  const now = Date.now();
  const hit = memCache.get(path);
  if (hit && hit.expiresAt > now) return hit.value as T;

  const res = await fetch(`${PRO_BASE}${path}`, {
    headers: {
      "x-cg-pro-api-key": getApiKey(),
      accept: "application/json",
    },
    next: { revalidate: 60 },
  });
  if (!res.ok) {
    throw new Error(`CoinGecko API HTTP ${res.status} on ${path}`);
  }
  const data = (await res.json()) as T;
  memCache.set(path, { value: data, expiresAt: now + ttlMs });
  return data;
}

export async function fetchEntityMap(): Promise<Map<string, string>> {
  const list = await cgFetch<Array<{ id?: string; symbol?: string; name?: string }>>(
    "/entities/list?entity_type=company&per_page=250",
    300_000
  );
  const map = new Map<string, string>();
  for (const e of list || []) {
    if (e.symbol && e.id) map.set(e.symbol.toUpperCase(), e.id);
    if (e.name && e.id) map.set(e.name.toLowerCase(), e.id);
  }
  return map;
}

export interface RawPublicTreasury {
  total_holdings: number;
  total_value_usd: number;
  market_cap_dominance: number;
  companies: Array<{
    name: string;
    symbol: string;
    country: string;
    total_holdings: number;
    total_entry_value_usd: number;
    total_current_value_usd: number;
    percentage_of_total_supply: number;
  }>;
}

export async function fetchRawTreasury(asset: TreasuryAsset): Promise<RawPublicTreasury> {
  return cgFetch<RawPublicTreasury>(`/companies/public_treasury/${asset}`, 60_000);
}

export async function fetchMultiAssetSpots(): Promise<
  Record<TreasuryAsset, { usd: number; change24h: number; marketCap: number; volume24h: number }>
> {
  const raw = await cgFetch<
    Record<
      string,
      { usd?: number; usd_24h_change?: number; usd_market_cap?: number; usd_24h_vol?: number }
    >
  >(
    "/simple/price?ids=solana,bitcoin,ethereum&vs_currencies=usd&include_24hr_change=true&include_market_cap=true&include_24hr_vol=true",
    45_000
  );

  const pick = (id: TreasuryAsset) => ({
    usd: Number(raw[id]?.usd || 0),
    change24h: Number((raw[id]?.usd_24h_change || 0).toFixed(2)),
    marketCap: Number(raw[id]?.usd_market_cap || 0),
    volume24h: Number(raw[id]?.usd_24h_vol || 0),
  });

  return {
    solana: pick("solana"),
    bitcoin: pick("bitcoin"),
    ethereum: pick("ethereum"),
  };
}

export async function fetchAssetPriceHistory(asset: TreasuryAsset): Promise<PricePoint[]> {
  try {
    const raw = await cgFetch<{ prices?: Array<[number, number]> }>(
      `/coins/${asset}/market_chart?vs_currency=usd&days=180&interval=daily`,
      180_000
    );
    return (raw.prices || []).map(([ts, price]) => ({
      ts,
      dateLabel: new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      price: Number(price.toFixed(2)),
    }));
  } catch {
    return [];
  }
}

export async function fetchSolanaDexMarketDepth(): Promise<{ liquidityUsd: number; volume24hUsd: number }> {
  try {
    const raw = await cgFetch<{
      data?: Array<{
        attributes?: {
          reserve_in_usd?: string | number;
          volume_usd?: { h24?: string | number };
        };
      }>;
    }>("/onchain/networks/solana/tokens/So11111111111111111111111111111111111111112/pools?page=1", 60_000);

    let liquidityUsd = 0;
    let volume24hUsd = 0;
    for (const p of (raw.data || []).slice(0, 15)) {
      liquidityUsd += Number(p.attributes?.reserve_in_usd) || 0;
      volume24hUsd += Number(p.attributes?.volume_usd?.h24) || 0;
    }
    return { liquidityUsd, volume24hUsd };
  } catch {
    return { liquidityUsd: 0, volume24hUsd: 0 };
  }
}

export async function fetchEntityMetricsBatch(
  entityIds: string[]
): Promise<Map<string, { mNav: number | null; assetPerShareUsd: number | null }>> {
  const out = new Map<string, { mNav: number | null; assetPerShareUsd: number | null }>();
  await Promise.all(
    entityIds.slice(0, 10).map(async (id) => {
      try {
        const d = await cgFetch<{
          m_nav?: number | null;
          total_asset_value_per_share_usd?: number | null;
        }>(`/public_treasury/${encodeURIComponent(id)}`, 180_000);
        out.set(id, {
          mNav: typeof d.m_nav === "number" && Number.isFinite(d.m_nav) ? Number(d.m_nav.toFixed(2)) : null,
          assetPerShareUsd:
            typeof d.total_asset_value_per_share_usd === "number" && Number.isFinite(d.total_asset_value_per_share_usd)
              ? Number(d.total_asset_value_per_share_usd.toFixed(2))
              : null,
        });
      } catch {
        // ignore missing entity detail
      }
    })
  );
  return out;
}

export async function fetchEntityDetailAndTransactions(entityId: string): Promise<EntityDetailResponse> {
  const [det, txResp] = await Promise.all([
    cgFetch<{
      id?: string;
      name?: string;
      symbol?: string;
      country?: string;
      figi?: string | null;
      website_url?: string | null;
      twitter_screen_name?: string | null;
      total_treasury_value_usd?: number;
      unrealized_pnl?: number | null;
      m_nav?: number | null;
      total_asset_value_per_share_usd?: number | null;
    }>(`/public_treasury/${encodeURIComponent(entityId)}`, 120_000),
    cgFetch<{
      transactions?: Array<{
        date?: number;
        source_url?: string | null;
        coin_id?: string;
        type?: string;
        holding_net_change?: number;
        transaction_value_usd?: number;
        holding_balance?: number;
        average_entry_value_usd?: number;
      }>;
    }>(`/public_treasury/${encodeURIComponent(entityId)}/transaction_history?per_page=15`, 120_000).catch(() => ({
      transactions: [],
    })),
  ]);

  const transactions: TreasuryTransactionItem[] = (txResp.transactions || []).map((t) => {
    const ms = Number(t.date || 0);
    return {
      dateMs: ms,
      dateLabel: ms > 0 ? new Date(ms).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }) : "N/A",
      coinId: t.coin_id || "solana",
      type: t.type || "buy",
      holdingNetChange: Number(t.holding_net_change || 0),
      transactionValueUsd: Number(t.transaction_value_usd || 0),
      holdingBalance: Number(t.holding_balance || 0),
      averageEntryPriceUsd:
        typeof t.average_entry_value_usd === "number" && t.average_entry_value_usd > 0
          ? Number(t.average_entry_value_usd.toFixed(2))
          : null,
      sourceUrl: t.source_url || null,
    };
  });

  return {
    id: det.id || entityId,
    name: det.name || entityId,
    symbol: det.symbol || "",
    country: det.country || "",
    figi: det.figi || null,
    websiteUrl: det.website_url || null,
    twitterHandle: det.twitter_screen_name || null,
    totalTreasuryValueUsd: Number(det.total_treasury_value_usd || 0),
    unrealizedPnlUsd: typeof det.unrealized_pnl === "number" ? Number(det.unrealized_pnl.toFixed(2)) : null,
    mNav: typeof det.m_nav === "number" ? Number(det.m_nav.toFixed(2)) : null,
    assetPerShareUsd:
      typeof det.total_asset_value_per_share_usd === "number"
        ? Number(det.total_asset_value_per_share_usd.toFixed(2))
        : null,
    transactions,
  };
}

export function mapRawCompanies(
  raw: RawPublicTreasury,
  entityMap: Map<string, string>,
  metricsMap: Map<string, { mNav: number | null; assetPerShareUsd: number | null }>
): TreasuryCompanyRow[] {
  return (raw.companies || []).map((c) => {
    const eid = entityMap.get(c.symbol.toUpperCase()) || entityMap.get(c.name.toLowerCase()) || null;
    const extra = eid ? metricsMap.get(eid) : undefined;
    return {
      entityId: eid,
      name: c.name,
      symbol: c.symbol,
      country: c.country,
      totalHoldings: Number(c.total_holdings || 0),
      totalEntryValueUsd: Number(c.total_entry_value_usd || 0),
      totalCurrentValueUsd: Number(c.total_current_value_usd || 0),
      pctOfTotalSupply: Number(c.percentage_of_total_supply || 0),
      mNav: extra?.mNav ?? null,
      assetPerShareUsd: extra?.assetPerShareUsd ?? null,
    };
  });
}
