"use client";

import { useEffect, useState } from "react";
import type { TreasuryAsset, TreasuryDatasetResponse } from "@/lib/types";
import { evaluateCompanyAtShock, formatPriceUsd, formatTokenCount, formatUsdShort } from "@/lib/analytics";

export default function EmbedTreasuryPage() {
  const [asset, setAsset] = useState<TreasuryAsset>("solana");
  const [data, setData] = useState<TreasuryDatasetResponse | null>(null);

  useEffect(() => {
    const raw = (new URLSearchParams(window.location.search).get("asset") || "solana").toLowerCase();
    const valid: TreasuryAsset = raw === "bitcoin" || raw === "ethereum" ? raw : "solana";
    setAsset(valid);
    fetch(`/api/treasuries?asset=${valid}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => j && setData(j))
      .catch(() => {});
  }, []);

  if (!data) {
    return (
      <div className="flex min-h-[340px] items-center justify-center bg-white p-6 text-sm text-[var(--ink-muted)]">
        Loading live CoinGecko treasury data...
      </div>
    );
  }

  const top5 = data.companies.slice(0, 5).map((c) => evaluateCompanyAtShock(c, data.spotPriceUsd, 0));
  const maxVal = Math.max(...top5.map((c) => Math.max(c.simulatedValueUsd, c.totalEntryValueUsd)), 1);

  return (
    <div className="min-h-screen bg-white p-5 text-[var(--ink-primary)]">
      <div className="mb-4 flex items-baseline justify-between border-b border-[var(--rule)] pb-3">
        <div>
          <h1 className="font-editorial text-lg font-bold">
            Top Public {data.assetName} Corporate Treasuries
          </h1>
          <p className="text-xs text-[var(--ink-secondary)]">
            {data.companyCount} companies hold {formatTokenCount(data.totalHoldings, data.assetSymbol)} (
            {formatUsdShort(data.totalValueUsd)} at {formatPriceUsd(data.spotPriceUsd)})
          </p>
        </div>
        <span className="font-mono-num rounded bg-[var(--slate-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--slate)]">
          {data.marketCapDominancePct.toFixed(2)}% supply
        </span>
      </div>

      <div className="space-y-3">
        {top5.map((c) => {
          const valW = Math.max(4, Math.round((c.simulatedValueUsd / maxVal) * 100));
          const costW = c.totalEntryValueUsd > 0 ? Math.max(4, Math.round((c.totalEntryValueUsd / maxVal) * 100)) : 0;
          return (
            <div key={c.symbol} className="space-y-1">
              <div className="flex items-baseline justify-between text-xs">
                <span className="font-semibold text-[var(--ink-primary)]">
                  {c.name} <span className="font-mono-num text-[var(--ink-muted)]">{c.symbol}</span>
                </span>
                <span className="font-mono-num font-semibold">
                  {formatUsdShort(c.simulatedValueUsd)}
                  {c.unrealizedPnlPct !== null && (
                    <span className={c.unrealizedPnlPct < 0 ? "ml-1.5 text-[var(--vermilion)]" : "ml-1.5 text-[var(--sage)]"}>
                      ({c.unrealizedPnlPct > 0 ? "+" : ""}
                      {c.unrealizedPnlPct}%)
                    </span>
                  )}
                </span>
              </div>
              <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-tint)]">
                {costW > 0 && (
                  <div
                    className="absolute inset-y-0 left-0 rounded-full bg-[#D1C9BC]"
                    style={{ width: `${costW}%` }}
                  />
                )}
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-[var(--slate)]"
                  style={{ width: `${valW}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-[var(--rule)] pt-2.5 text-xs text-[var(--ink-muted)]">
        <span>Live embed via TreasuryPulse ({asset.toUpperCase()})</span>
        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-[var(--slate)] hover:underline"
        >
          Data powered by CoinGecko API
        </a>
      </div>
    </div>
  );
}
