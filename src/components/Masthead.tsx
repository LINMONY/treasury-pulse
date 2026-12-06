"use client";

import { Download } from "lucide-react";
import type { TreasuryAsset, TreasuryDatasetResponse } from "@/lib/types";
import { formatPriceUsd, formatUsdShort } from "@/lib/analytics";

interface MastheadProps {
  asset: TreasuryAsset;
  onAssetChange: (a: TreasuryAsset) => void;
  totals: TreasuryDatasetResponse["allAssetTotals"] | null;
  onExportCsv: () => void;
  canExport: boolean;
}

const ASSET_TABS: Array<{ id: TreasuryAsset; label: string; short: string }> = [
  { id: "solana", label: "Solana", short: "SOL" },
  { id: "bitcoin", label: "Bitcoin", short: "BTC" },
  { id: "ethereum", label: "Ethereum", short: "ETH" },
];

export function Masthead({ asset, onAssetChange, totals, onExportCsv, canExport }: MastheadProps) {
  return (
    <header className="border-b border-[var(--rule)] bg-[var(--bg-surface)]">
      {/* Iconic Economist-style 4px vermilion top editorial bar */}
      <div className="h-1 w-full bg-[var(--vermilion)]" />
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <svg width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <rect width="32" height="32" rx="6" fill="#141413" />
            <rect x="0" y="0" width="32" height="5" rx="2" fill="#C23B22" />
            <path d="M6 23V17M12 23V13M18 23V15M24 23V9" stroke="#FCFAF7" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="24" cy="9" r="2.2" fill="#C23B22" />
          </svg>
          <div>
            <span className="font-editorial text-xl font-bold tracking-tight text-[var(--ink-primary)]">
              TreasuryPulse
            </span>
          </div>
        </div>

        {/* Clean asset selector */}
        <nav aria-label="Treasury asset selector" className="flex items-center gap-1 rounded-lg border border-[var(--rule)] bg-[var(--bg-tint)] p-1">
          {ASSET_TABS.map((t) => {
            const active = asset === t.id;
            const info = totals?.[t.id];
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onAssetChange(t.id)}
                className={`btn-press flex items-center gap-2 rounded-md px-3 py-1.5 text-sm font-semibold ${
                  active
                    ? "bg-[var(--bg-surface)] text-[var(--ink-primary)] shadow-xs"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                <span>{t.label}</span>
                {info && (
                  <span className="font-mono-num hidden text-xs text-[var(--ink-muted)] sm:inline">
                    {formatUsdShort(info.valueUsd)}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-3">
          {totals && (
            <span className="font-mono-num hidden text-sm text-[var(--ink-secondary)] md:inline">
              {asset === "solana" ? "SOL" : asset === "bitcoin" ? "BTC" : "ETH"}{" "}
              <strong className="text-[var(--ink-primary)]">{formatPriceUsd(totals[asset].spotPriceUsd)}</strong>
            </span>
          )}
          <button
            type="button"
            onClick={onExportCsv}
            disabled={!canExport}
            className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[var(--rule-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-sm font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-tint)] disabled:opacity-50"
          >
            <Download className="h-4 w-4" strokeWidth={1.8} />
            <span>Export CSV</span>
          </button>
        </div>
      </div>
    </header>
  );
}
