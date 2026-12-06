"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { EvaluatedCompany, PricePoint } from "@/lib/types";
import { computeNiceTicks, formatPriceUsd, formatUsdShort } from "@/lib/analytics";

interface TreasuryChartsProps {
  assetSymbol: string;
  companies: EvaluatedCompany[];
  priceHistory: PricePoint[];
  weightedAvgEntry: number | null;
  simulatedSpot: number;
  shockPct: number;
}

export function TreasuryCharts({
  assetSymbol,
  companies,
  priceHistory,
  weightedAvgEntry,
  simulatedSpot,
  shockPct,
}: TreasuryChartsProps) {
  const disclosedTop = companies
    .filter((c) => c.totalEntryValueUsd > 0)
    .slice(0, 7)
    .map((c) => ({
      name: c.symbol.replace(/\.[A-Z]+$/, ""),
      fullName: c.name,
      entryM: Number((c.totalEntryValueUsd / 1_000_000).toFixed(2)),
      currentM: Number((c.simulatedValueUsd / 1_000_000).toFixed(2)),
      pnlPct: c.unrealizedPnlPct ?? 0,
    }));

  const maxBar = disclosedTop.reduce((m, r) => Math.max(m, r.entryM, r.currentM), 10);
  const barTicks = computeNiceTicks(maxBar, 4);

  const histMax = Math.max(
    ...priceHistory.map((p) => p.price),
    weightedAvgEntry ?? 0,
    simulatedSpot,
    1
  );
  const histMin = Math.min(...priceHistory.map((p) => p.price), simulatedSpot);
  const domainMin = Math.max(0, Math.floor((histMin * 0.85) / 10) * 10);
  const domainMax = Math.ceil((histMax * 1.1) / 10) * 10;

  return (
    <div className="grid gap-8 border-b border-[var(--rule)] py-8 lg:grid-cols-2">
      {/* Chart 1: Disclosed Entry Cost vs Simulated Value */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[var(--ink-primary)]">
              Entry cost basis vs market value
            </h2>
            <p className="text-sm text-[var(--ink-secondary)]">
              Top public {assetSymbol} treasuries with disclosed purchase costs ($M)
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#C8C0B3]" />
              <span>Entry cost</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-xs bg-[#1D3E63]" />
              <span>{shockPct === 0 ? "Live value" : "Simulated value"}</span>
            </span>
          </div>
        </div>

        <div className="h-[280px] w-full rounded-xl border border-[var(--rule)] bg-[var(--bg-surface)] p-4">
          {disclosedTop.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-[var(--ink-muted)]">
              No companies with disclosed cost basis for this asset.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={disclosedTop} margin={{ top: 8, right: 12, left: 0, bottom: 4 }} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EAE4DA" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: "#4C4A45", fontSize: 12, fontFamily: "var(--font-mono)" }}
                  axisLine={{ stroke: "#D8D1C6" }}
                  tickLine={false}
                />
                <YAxis
                  ticks={barTicks}
                  tick={{ fill: "#6C6860", fontSize: 12, fontFamily: "var(--font-mono)" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `$${(v / 1000).toFixed(0)}B` : `$${v}M`)}
                  width={56}
                />
                <Tooltip
                  cursor={{ fill: "#F3EFE8", opacity: 0.6 }}
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#D8D1C6",
                    borderRadius: "10px",
                    fontSize: "13px",
                  }}
                  formatter={(value: unknown, name: unknown): [string, string] => [
                    formatUsdShort(Number(value) * 1_000_000),
                    name === "entryM" ? "Entry cost" : shockPct === 0 ? "Live value" : "Simulated value",
                  ]}
                  labelFormatter={(label, payload) => {
                    const first = payload?.[0] as { payload?: { fullName?: string } } | undefined;
                    return first?.payload?.fullName || String(label);
                  }}
                />
                <Bar dataKey="entryM" fill="#C8C0B3" radius={[3, 3, 0, 0]} maxBarSize={26} />
                <Bar dataKey="currentM" fill="#1D3E63" radius={[3, 3, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Chart 2: 180-Day Spot Price vs Weighted Corporate Breakeven */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-[var(--ink-primary)]">
              180-day {assetSymbol} price vs average entry
            </h2>
            <p className="text-sm text-[var(--ink-secondary)]">
              Daily CoinGecko spot price against disclosed corporate cost basis
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs font-medium text-[var(--ink-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-[#1D3E63]" />
              <span>{assetSymbol} spot</span>
            </span>
            {weightedAvgEntry && (
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-[#C23B22]" />
                <span>Avg entry ({formatPriceUsd(weightedAvgEntry)})</span>
              </span>
            )}
          </div>
        </div>

        <div className="h-[280px] w-full rounded-xl border border-[var(--rule)] bg-[var(--bg-surface)] p-4">
          {priceHistory.length === 0 ? (
            <div className="flex h-full items-center justify-center text-sm text-[var(--ink-muted)]">
              Price history unavailable.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={priceHistory} margin={{ top: 10, right: 14, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#EAE4DA" />
                <XAxis
                  dataKey="dateLabel"
                  minTickGap={34}
                  tick={{ fill: "#6C6860", fontSize: 12 }}
                  axisLine={{ stroke: "#D8D1C6" }}
                  tickLine={false}
                />
                <YAxis
                  domain={[domainMin, domainMax]}
                  tick={{ fill: "#6C6860", fontSize: 12, fontFamily: "var(--font-mono)" }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => (v >= 1000 ? `$${(v / 1000).toFixed(0)}k` : `$${v}`)}
                  width={56}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#FFFFFF",
                    borderColor: "#D8D1C6",
                    borderRadius: "10px",
                    fontSize: "13px",
                  }}
                  formatter={(v: unknown) => [formatPriceUsd(Number(v)), `${assetSymbol} price`]}
                />
                {weightedAvgEntry && (
                  <ReferenceLine
                    y={weightedAvgEntry}
                    stroke="#C23B22"
                    strokeWidth={1.75}
                    strokeDasharray="6 4"
                  />
                )}
                {shockPct !== 0 && (
                  <ReferenceLine
                    y={simulatedSpot}
                    stroke="#186348"
                    strokeWidth={1.5}
                    strokeDasharray="3 3"
                  />
                )}
                <Line
                  type="monotone"
                  dataKey="price"
                  stroke="#1D3E63"
                  strokeWidth={2.2}
                  dot={false}
                  activeDot={{ r: 4, fill: "#1D3E63" }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
