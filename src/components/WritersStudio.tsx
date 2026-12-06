"use client";

import { useEffect, useState } from "react";
import { Check, Code2, Copy, FileText } from "lucide-react";
import type { EvaluatedCompany, TreasuryAsset, TreasuryDatasetResponse } from "@/lib/types";
import { generateNewsletterNote } from "@/lib/analytics";

interface WritersStudioProps {
  asset: TreasuryAsset;
  data: TreasuryDatasetResponse;
  evaluated: EvaluatedCompany[];
  shockPct: number;
}

export function WritersStudio({ asset, data, evaluated, shockPct }: WritersStudioProps) {
  const [origin, setOrigin] = useState("https://treasury-pulse.vercel.app");
  const [copiedEmbed, setCopiedEmbed] = useState(false);
  const [copiedNote, setCopiedNote] = useState(false);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const embedUrl = `${origin}/embed/treasury?asset=${asset}`;
  const iframeSnippet = `<iframe src="${embedUrl}" width="100%" height="410" style="border:1px solid #E3DDD3;border-radius:12px;" loading="lazy" title="TreasuryPulse Live ${data.assetName} Corporate Treasuries"></iframe>`;
  const markdownNote = generateNewsletterNote(data, evaluated, shockPct);

  const copyText = async (txt: string, which: "embed" | "note") => {
    try {
      await navigator.clipboard.writeText(txt);
      if (which === "embed") {
        setCopiedEmbed(true);
        setTimeout(() => setCopiedEmbed(false), 2000);
      } else {
        setCopiedNote(true);
        setTimeout(() => setCopiedNote(false), 2000);
      }
    } catch {
      // ignore
    }
  };

  return (
    <section className="space-y-6 border-t border-[var(--rule)] py-10">
      <div className="space-y-1.5">
        <h2 className="font-editorial text-2xl font-bold text-[var(--ink-primary)]">
          Embed live charts & data note for writers
        </h2>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)]">
          Drop a self-updating CoinGecko treasury chart directly into Substack, Ghost, Notion, or a research blog, or copy the live Markdown note below.
        </p>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Live Embed Preview + Copy Code */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
              <Code2 className="h-4 w-4 text-[var(--slate)]" />
              <span>Live embeddable widget preview</span>
            </span>
            <button
              type="button"
              onClick={() => copyText(iframeSnippet, "embed")}
              className="btn-press inline-flex items-center gap-1.5 rounded-lg bg-[var(--slate)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
            >
              {copiedEmbed ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedEmbed ? "Copied iframe" : "Copy iframe code"}</span>
            </button>
          </div>

          <iframe
            src={`/embed/treasury?asset=${asset}`}
            title={`Live ${data.assetName} treasury embed preview`}
            className="h-[370px] w-full rounded-xl border border-[var(--rule)] bg-white"
          />

          <pre className="font-mono-num overflow-x-auto rounded-lg border border-[var(--rule)] bg-[var(--bg-tint)] p-3 text-xs text-[var(--ink-secondary)]">
            {iframeSnippet}
          </pre>
        </div>

        {/* Auto-drafted Live Data Note */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--ink-primary)]">
              <FileText className="h-4 w-4 text-[var(--vermilion)]" />
              <span>Auto-drafted live newsletter brief</span>
            </span>
            <button
              type="button"
              onClick={() => copyText(markdownNote, "note")}
              className="btn-press inline-flex items-center gap-1.5 rounded-lg border border-[var(--rule-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-tint)]"
            >
              {copiedNote ? <Check className="h-3.5 w-3.5 text-[var(--sage)]" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedNote ? "Copied Markdown" : "Copy Markdown note"}</span>
            </button>
          </div>

          <div className="rounded-xl border border-[var(--rule)] bg-[var(--bg-surface)] p-5">
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[var(--ink-primary)]">
              {markdownNote}
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}
