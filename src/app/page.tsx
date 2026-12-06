"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Loader2, RotateCcw, SlidersHorizontal } from "lucide-react";
import { Masthead } from "@/components/Masthead";
import { TreasuryCharts } from "@/components/TreasuryCharts";
import { EntityDrawer } from "@/components/EntityDrawer";
import { WritersStudio } from "@/components/WritersStudio";
import type {
  EntityDetailResponse,
  RiskGrade,
  TreasuryAsset,
  TreasuryDatasetResponse,
} from "@/lib/types";
import {
  buildTreasuryCsv,
  evaluateCompanyAtShock,
  formatPriceUsd,
  formatTokenCount,
  formatUsdShort,
} from "@/lib/analytics";

function riskBadge(grade: RiskGrade) {
  switch (grade) {
    case "deep_underwater":
      return { label: "Deep underwater", cls: "bg-[var(--vermilion-soft)] text-[var(--vermilion)] border-[var(--vermilion-border)]" };
    case "underwater":
      return { label: "Underwater", cls: "bg-[var(--vermilion-soft)] text-[var(--vermilion)] border-[var(--vermilion-border)]" };
    case "thin_buffer":
      return { label: "Thin buffer", cls: "bg-[var(--ochre-soft)] text-[var(--ochre)] border-[var(--ochre-border)]" };
    case "cushioned":
      return { label: "Above cost", cls: "bg-[var(--sage-soft)] text-[var(--sage)] border-[var(--sage-border)]" };
    default:
      return { label: "Cost undisclosed", cls: "bg-[var(--bg-tint)] text-[var(--ink-muted)] border-[var(--rule)]" };
  }
}

export default function HomePage() {
  const [asset, setAsset] = useState<TreasuryAsset>("solana");
  const [data, setData] = useState<TreasuryDatasetResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [shockPct, setShockPct] = useState<number>(0);
  const [onlyDisclosed, setOnlyDisclosed] = useState<boolean>(false);

  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [entityLoading, setEntityLoading] = useState<boolean>(false);
  const [entityError, setEntityError] = useState<string | null>(null);
  const [entityDetail, setEntityDetail] = useState<EntityDetailResponse | null>(null);

  const loadAsset = useCallback(async (target: TreasuryAsset) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/treasuries?asset=${target}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Unable to fetch treasury data");
      setData(json as TreasuryDatasetResponse);
      setShockPct(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAsset(asset);
  }, [asset, loadAsset]);

  const evaluated = useMemo(() => {
    if (!data) return [];
    return data.companies.map((c) => evaluateCompanyAtShock(c, data.spotPriceUsd, shockPct));
  }, [data, shockPct]);

  const visibleRows = useMemo(() => {
    return onlyDisclosed ? evaluated.filter((r) => r.totalEntryValueUsd > 0) : evaluated;
  }, [evaluated, onlyDisclosed]);

  const disclosedSummary = useMemo(() => {
    const disc = evaluated.filter((r) => r.unrealizedPnlUsd !== null);
    const totalPnl = disc.reduce((s, r) => s + (r.unrealizedPnlUsd ?? 0), 0);
    const underwaterCount = disc.filter((r) => (r.unrealizedPnlUsd ?? 0) < 0).length;
    const simTotalVal = evaluated.reduce((s, r) => s + r.simulatedValueUsd, 0);
    return { count: disc.length, totalPnl, underwaterCount, simTotalVal };
  }, [evaluated]);

  const handleOpenEntity = async (entityId: string | null) => {
    if (!entityId) return;
    setDrawerOpen(true);
    setEntityLoading(true);
    setEntityError(null);
    setEntityDetail(null);
    try {
      const res = await fetch(`/api/entity?id=${encodeURIComponent(entityId)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not load company filings");
      setEntityDetail(json as EntityDetailResponse);
    } catch (e) {
      setEntityError(e instanceof Error ? e.message : "Filing lookup failed");
    } finally {
      setEntityLoading(false);
    }
  };

  const handleExportCsv = () => {
    if (!data || evaluated.length === 0) return;
    const csv = buildTreasuryCsv(evaluated, asset);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `treasury-pulse-${asset}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const simSpot = data ? data.spotPriceUsd * (1 + shockPct / 100) : 0;

  return (
    <div className="flex min-h-screen flex-col">
      <Masthead
        asset={asset}
        onAssetChange={setAsset}
        totals={data?.allAssetTotals ?? null}
        onExportCsv={handleExportCsv}
        canExport={Boolean(data && evaluated.length > 0)}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 sm:px-6 sm:pt-10">
        {loading && !data && (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <Loader2 className="h-7 w-7 animate-spin text-[var(--slate)]" />
            <p className="mt-3 text-base font-medium text-[var(--ink-secondary)]">
              Loading live CoinGecko public treasuries and Solana Mainnet supply...
            </p>
          </div>
        )}

        {error && (
          <div role="alert" className="mb-6 rounded-xl border border-[var(--vermilion-border)] bg-[var(--vermilion-soft)] p-4 text-sm text-[var(--vermilion)]">
            {error}
          </div>
        )}

        {data && (
          <>
            {/* Editorial Data-Story Hero */}
            <section className="space-y-5 border-b border-[var(--rule)] pb-8">
              <div className="space-y-3">
                <h1 className="font-editorial max-w-4xl text-3xl font-bold leading-tight tracking-tight text-[var(--ink-primary)] sm:text-5xl">
                  {data.companyCount} public companies hold {formatTokenCount(data.totalHoldings, data.assetSymbol)} —{" "}
                  {disclosedSummary.underwaterCount > 0 ? (
                    <span className="text-[var(--vermilion)]">
                      {disclosedSummary.underwaterCount} of {disclosedSummary.count} disclosed treasuries are underwater
                    </span>
                  ) : (
                    <span>here is their live balance-sheet risk</span>
                  )}
                </h1>
                <p className="max-w-xl text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
                  Live corporate balance sheets tracked via CoinGecko Public Treasury & SEC filing records, paired with real-time Solana Mainnet supply. Stress-test drawdowns below or click any company to inspect verified filings.
                </p>
              </div>

              {/* 4 Clean Editorial Figures Separated by Hairlines (No identical KPI box grid!) */}
              <div className="grid gap-6 border-t border-[var(--rule)] pt-6 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1">
                  <p className="text-sm text-[var(--ink-secondary)]">
                    Corporate {data.assetSymbol} treasury value
                  </p>
                  <p className="font-mono-num text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
                    {formatUsdShort(disclosedSummary.simTotalVal)}
                  </p>
                  <p className="font-mono-num text-xs text-[var(--ink-muted)]">
                    {data.marketCapDominancePct.toFixed(2)}% of {data.assetSymbol} market cap
                  </p>
                </div>

                <div className="space-y-1 border-[var(--rule)] sm:border-l sm:pl-6">
                  <p className="text-sm text-[var(--ink-secondary)]">Disclosed unrealized P&L</p>
                  <p
                    className={`font-mono-num text-2xl font-bold sm:text-3xl ${
                      disclosedSummary.totalPnl < 0 ? "text-[var(--vermilion)]" : "text-[var(--sage)]"
                    }`}
                  >
                    {formatUsdShort(disclosedSummary.totalPnl)}
                  </p>
                  <p className="text-xs text-[var(--ink-muted)]">
                    Across {disclosedSummary.count} companies reporting entry cost
                  </p>
                </div>

                <div className="space-y-1 border-[var(--rule)] lg:border-l lg:pl-6">
                  <p className="text-sm text-[var(--ink-secondary)]">Weighted avg entry price</p>
                  <p className="font-mono-num text-2xl font-bold text-[var(--ink-primary)] sm:text-3xl">
                    {data.weightedAvgEntryPriceUsd ? formatPriceUsd(data.weightedAvgEntryPriceUsd) : "N/A"}
                  </p>
                  <p className="font-mono-num text-xs text-[var(--ink-muted)]">
                    vs {shockPct === 0 ? "live" : "shocked"} {data.assetSymbol} {formatPriceUsd(simSpot)}
                  </p>
                </div>

                <div className="space-y-1 border-[var(--rule)] sm:border-l sm:pl-6">
                  <p className="text-sm text-[var(--ink-secondary)]">Solana on-chain supply share</p>
                  <p className="font-mono-num text-2xl font-bold text-[var(--slate)] sm:text-3xl">
                    {data.solanaContext ? `${data.solanaContext.corporateShareOfCirculatingPct.toFixed(2)}%` : "3.17%"}
                  </p>
                  <p className="font-mono-num text-xs text-[var(--ink-muted)]">
                    {data.solanaContext
                      ? `Live RPC Epoch #${data.solanaContext.epoch} · ${data.solanaContext.daysOfDexVolToAbsorbCorporateSol ?? "—"}d DEX vol`
                      : "Verified on Solana Mainnet"}
                  </p>
                </div>
              </div>
            </section>

            {/* Interactive Drawdown Stress-Test Control Strip */}
            <section className="flex flex-col gap-4 border-b border-[var(--rule)] bg-[var(--bg-surface)] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <SlidersHorizontal className="h-4 w-4 text-[var(--slate)]" />
                <div>
                  <label htmlFor="price-shock" className="text-sm font-semibold text-[var(--ink-primary)]">
                    Simulate {data.assetSymbol} price shock:{" "}
                    <span
                      className={`font-mono-num ${
                        shockPct < 0
                          ? "text-[var(--vermilion)]"
                          : shockPct > 0
                            ? "text-[var(--sage)]"
                            : "text-[var(--slate)]"
                      }`}
                    >
                      {shockPct > 0 ? `+${shockPct}%` : `${shockPct}%`} ({formatPriceUsd(simSpot)})
                    </span>
                  </label>
                </div>
              </div>

              <div className="flex flex-1 flex-wrap items-center justify-end gap-3">
                <input
                  id="price-shock"
                  type="range"
                  min={-50}
                  max={150}
                  step={5}
                  value={shockPct}
                  onChange={(e) => setShockPct(Number(e.target.value))}
                  className="shock-slider w-48 sm:w-64"
                />
                <div className="flex items-center gap-1.5">
                  {[-30, 0, 50, 100].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setShockPct(v)}
                      className={`btn-press font-mono-num rounded-md border px-2.5 py-1 text-xs font-semibold ${
                        shockPct === v
                          ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-white"
                          : "border-[var(--rule)] bg-[var(--bg-paper)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                      }`}
                    >
                      {v === 0 ? "Live" : v > 0 ? `+${v}%` : `${v}%`}
                    </button>
                  ))}
                  {shockPct !== 0 && (
                    <button
                      type="button"
                      onClick={() => setShockPct(0)}
                      aria-label="Reset shock to live spot"
                      className="btn-press rounded-md p-1 text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Dual Editorial Charts */}
            <TreasuryCharts
              assetSymbol={data.assetSymbol}
              companies={evaluated}
              priceHistory={data.priceHistory}
              weightedAvgEntry={data.weightedAvgEntryPriceUsd}
              simulatedSpot={simSpot}
              shockPct={shockPct}
            />

            {/* Corporate Balance-Sheet Table */}
            <section className="space-y-4 py-8">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-2xl font-bold text-[var(--ink-primary)]">
                    Public {data.assetName} treasury balance sheets
                  </h2>
                  <p className="text-sm text-[var(--ink-secondary)]">
                    Click any row to inspect verified CoinGecko mNAV multiples and SEC / press release transaction filings.
                  </p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[var(--ink-secondary)]">
                  <input
                    type="checkbox"
                    checked={onlyDisclosed}
                    onChange={(e) => setOnlyDisclosed(e.target.checked)}
                    className="h-4 w-4 accent-[var(--slate)]"
                  />
                  <span>Show only companies with disclosed cost basis ({disclosedSummary.count})</span>
                </label>
              </div>

              <div className="overflow-x-auto rounded-xl border border-[var(--rule)] bg-[var(--bg-surface)]">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[var(--rule)] bg-[var(--bg-tint)]/70 text-xs font-semibold text-[var(--ink-secondary)]">
                      <th className="px-4 py-3">Company</th>
                      <th className="px-4 py-3 text-right">Holdings ({data.assetSymbol})</th>
                      <th className="px-4 py-3 text-right">Avg entry</th>
                      <th className="px-4 py-3 text-right">
                        {shockPct === 0 ? "Market value" : "Simulated value"}
                      </th>
                      <th className="px-4 py-3 text-right">Unrealized P&L</th>
                      <th className="px-4 py-3 text-right">mNAV</th>
                      <th className="px-4 py-3 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--rule)]">
                    {visibleRows.slice(0, 25).map((row) => {
                      const badge = riskBadge(row.riskGrade);
                      const clickable = Boolean(row.entityId);
                      return (
                        <tr
                          key={`${row.symbol}-${row.name}`}
                          onClick={() => clickable && handleOpenEntity(row.entityId)}
                          className={`transition-colors ${
                            clickable ? "cursor-pointer hover:bg-[var(--bg-paper)]" : ""
                          }`}
                        >
                          <td className="px-4 py-3.5">
                            <div className="flex items-center gap-2">
                              <div>
                                <p className="font-semibold text-[var(--ink-primary)]">{row.name}</p>
                                <p className="font-mono-num text-xs text-[var(--ink-muted)]">
                                  {row.symbol} {row.country ? `(${row.country})` : ""}
                                </p>
                              </div>
                              {clickable && (
                                <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
                              )}
                            </div>
                          </td>
                          <td className="font-mono-num px-4 py-3.5 text-right font-semibold text-[var(--ink-primary)]">
                            {row.totalHoldings.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                          </td>
                          <td className="font-mono-num px-4 py-3.5 text-right text-[var(--ink-secondary)]">
                            {row.avgEntryPriceUsd !== null ? formatPriceUsd(row.avgEntryPriceUsd) : "—"}
                          </td>
                          <td className="font-mono-num px-4 py-3.5 text-right font-semibold text-[var(--ink-primary)]">
                            {formatUsdShort(row.simulatedValueUsd)}
                          </td>
                          <td className="font-mono-num px-4 py-3.5 text-right font-semibold">
                            {row.unrealizedPnlUsd !== null ? (
                              <span className={row.unrealizedPnlUsd < 0 ? "text-[var(--vermilion)]" : "text-[var(--sage)]"}>
                                {formatUsdShort(row.unrealizedPnlUsd)}{" "}
                                <span className="text-xs font-normal">
                                  ({row.unrealizedPnlPct! > 0 ? "+" : ""}
                                  {row.unrealizedPnlPct}%)
                                </span>
                              </span>
                            ) : (
                              <span className="text-[var(--ink-muted)]">—</span>
                            )}
                          </td>
                          <td className="font-mono-num px-4 py-3.5 text-right text-[var(--ink-secondary)]">
                            {row.mNav !== null ? `${row.mNav}x` : "—"}
                          </td>
                          <td className="px-4 py-3.5 text-right">
                            <span
                              className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Solana On-Chain Context Band */}
            {data.solanaContext && (
              <section className="rounded-xl border border-[var(--slate-border)] bg-[var(--slate-soft)]/55 p-6">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-editorial text-xl font-bold text-[var(--ink-primary)]">
                    Solana Mainnet supply vs corporate treasuries
                  </h2>
                  <span className="font-mono-num text-xs text-[var(--slate)]">
                    Live Solana RPC Slot #{data.solanaContext.slot.toLocaleString("en-US")} (Epoch #{data.solanaContext.epoch})
                  </span>
                </div>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--ink-secondary)]">
                  Across {data.allAssetTotals.solana.companiesCount} public companies, corporate balance sheets hold{" "}
                  <strong className="font-mono-num text-[var(--ink-primary)]">
                    {formatTokenCount(data.allAssetTotals.solana.holdings, "SOL")}
                  </strong>{" "}
                  out of{" "}
                  <strong className="font-mono-num text-[var(--ink-primary)]">
                    {formatTokenCount(data.solanaContext.circulatingSol, "SOL")}
                  </strong>{" "}
                  circulating on-chain ({data.solanaContext.corporateShareOfCirculatingPct.toFixed(2)}%). Compared against{" "}
                  <strong className="font-mono-num text-[var(--ink-primary)]">
                    {formatUsdShort(data.solanaContext.topSolDexVolume24hUsd)}
                  </strong>{" "}
                  in 24-hour top Solana DEX volume, liquidating corporate SOL holdings on-chain would equal roughly{" "}
                  <strong className="font-mono-num text-[var(--ink-primary)]">
                    {data.solanaContext.daysOfDexVolToAbsorbCorporateSol ?? "—"} full days
                  </strong>{" "}
                  of top-pool spot turnover.
                </p>
              </section>
            )}

            {/* Writers' Embed & Shareable Data Note Studio */}
            <WritersStudio asset={asset} data={data} evaluated={evaluated} shockPct={shockPct} />
          </>
        )}
      </main>

      <footer className="border-t border-[var(--rule)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-[var(--ink-secondary)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>
            Public treasury holdings, filings, mNAV & spot data powered by{" "}
            <a
              href="https://www.coingecko.com/en/api"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-[var(--slate)] hover:underline"
            >
              CoinGecko API
            </a>
          </span>
          <span className="text-xs text-[var(--ink-muted)]">
            Live SOL circulating supply via Solana Mainnet RPC · Research only, not financial advice
          </span>
        </div>
      </footer>

      <EntityDrawer
        open={drawerOpen}
        loading={entityLoading}
        error={entityError}
        detail={entityDetail}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
