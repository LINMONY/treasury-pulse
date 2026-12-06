"use client";

import { ExternalLink, FileText, Loader2, X } from "lucide-react";
import type { EntityDetailResponse } from "@/lib/types";
import { formatPriceUsd, formatUsdShort } from "@/lib/analytics";

interface EntityDrawerProps {
  open: boolean;
  loading: boolean;
  error: string | null;
  detail: EntityDetailResponse | null;
  onClose: () => void;
}

export function EntityDrawer({ open, loading, error, detail, onClose }: EntityDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Corporate treasury filings and purchase history"
    >
      <div className="flex h-full w-full max-w-lg flex-col border-l border-[var(--rule)] bg-[var(--bg-surface)] shadow-2xl">
        <div className="flex items-start justify-between border-b border-[var(--rule)] px-6 py-4">
          <div>
            <h2 className="font-editorial text-xl font-bold text-[var(--ink-primary)]">
              {detail?.name || "Company filings"}
            </h2>
            {detail && (
              <p className="font-mono-num mt-0.5 text-xs text-[var(--ink-muted)]">
                {detail.symbol} {detail.country ? `(${detail.country})` : ""} {detail.figi ? `FIGI ${detail.figi}` : ""}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close company drawer"
            className="btn-press rounded-lg p-1.5 text-[var(--ink-secondary)] hover:bg-[var(--bg-tint)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-14 text-sm text-[var(--ink-secondary)]">
              <Loader2 className="h-5 w-5 animate-spin text-[var(--slate)]" />
              <span>Loading verified SEC filings & purchase history from CoinGecko...</span>
            </div>
          )}

          {error && !loading && (
            <div className="rounded-lg border border-[var(--vermilion-border)] bg-[var(--vermilion-soft)] p-4 text-sm text-[var(--vermilion)]">
              {error}
            </div>
          )}

          {detail && !loading && (
            <>
              {/* Valuation vs NAV summary */}
              <div className="grid grid-cols-2 gap-4 border-b border-[var(--rule)] pb-5">
                <div>
                  <p className="text-xs text-[var(--ink-muted)]">Total crypto treasury</p>
                  <p className="font-mono-num mt-1 text-xl font-bold text-[var(--ink-primary)]">
                    {formatUsdShort(detail.totalTreasuryValueUsd)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--ink-muted)]">Valuation multiple (mNAV)</p>
                  <p className="font-mono-num mt-1 text-xl font-bold text-[var(--slate)]">
                    {detail.mNav !== null ? `${detail.mNav}x` : "N/A"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--ink-muted)]">Disclosed unrealized P&L</p>
                  <p
                    className={`font-mono-num mt-1 text-lg font-semibold ${
                      detail.unrealizedPnlUsd === null
                        ? "text-[var(--ink-muted)]"
                        : detail.unrealizedPnlUsd < 0
                          ? "text-[var(--vermilion)]"
                          : "text-[var(--sage)]"
                    }`}
                  >
                    {detail.unrealizedPnlUsd !== null ? formatUsdShort(detail.unrealizedPnlUsd) : "Undisclosed"}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-[var(--ink-muted)]">Crypto NAV per share</p>
                  <p className="font-mono-num mt-1 text-lg font-semibold text-[var(--ink-primary)]">
                    {detail.assetPerShareUsd !== null ? formatPriceUsd(detail.assetPerShareUsd) : "N/A"}
                  </p>
                </div>
              </div>

              {detail.websiteUrl && (
                <a
                  href={detail.websiteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--slate)] hover:underline"
                >
                  <span>Official investor relations website</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}

              {/* Verified Purchase / Sale History with primary SEC/PR links */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-[var(--vermilion)]" />
                  <h3 className="font-editorial text-lg font-semibold text-[var(--ink-primary)]">
                    Verified treasury transactions ({detail.transactions.length})
                  </h3>
                </div>

                {detail.transactions.length === 0 ? (
                  <p className="text-sm text-[var(--ink-muted)]">
                    No itemized filing history indexed by CoinGecko for this entity yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--rule)] border-t border-[var(--rule)]">
                    {detail.transactions.map((tx, idx) => (
                      <div key={`${tx.dateMs}-${idx}`} className="py-3.5 text-sm">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="font-semibold text-[var(--ink-primary)]">{tx.dateLabel}</span>
                          <span
                            className={`font-mono-num rounded px-2 py-0.5 text-xs font-semibold ${
                              tx.type.toLowerCase() === "sell"
                                ? "bg-[var(--vermilion-soft)] text-[var(--vermilion)]"
                                : "bg-[var(--sage-soft)] text-[var(--sage)]"
                            }`}
                          >
                            {tx.type.toUpperCase()}{" "}
                            {tx.holdingNetChange >= 0 ? "+" : ""}
                            {tx.holdingNetChange.toLocaleString("en-US", { maximumFractionDigits: 1 })}{" "}
                            {tx.coinId.toUpperCase()}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
                          <span className="font-mono-num">
                            {tx.transactionValueUsd > 0 ? `Value ${formatUsdShort(tx.transactionValueUsd)}` : "Value undisclosed"}
                            {tx.averageEntryPriceUsd ? ` at ${formatPriceUsd(tx.averageEntryPriceUsd)}` : ""}
                          </span>
                          <span className="font-mono-num text-[var(--ink-muted)]">
                            Balance: {tx.holdingBalance.toLocaleString("en-US", { maximumFractionDigits: 0 })}
                          </span>
                        </div>
                        {tx.sourceUrl && (
                          <a
                            href={tx.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-[var(--slate)] hover:underline"
                          >
                            <span>Primary filing / press release</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
