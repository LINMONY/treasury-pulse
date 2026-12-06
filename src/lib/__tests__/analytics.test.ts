import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTreasuryCsv,
  computeNiceTicks,
  evaluateCompanyAtShock,
  formatUsdShort,
} from "../analytics";
import type { TreasuryCompanyRow } from "../types";

const SAMPLE_UNDERWATER: TreasuryCompanyRow = {
  entityId: "upexi",
  name: "Upexi",
  symbol: "UPXI.US",
  country: "US",
  totalHoldings: 2_000_000,
  totalEntryValueUsd: 300_000_000, // $150 avg entry
  totalCurrentValueUsd: 120_000_000,
  pctOfTotalSupply: 0.35,
  mNav: 1.76,
  assetPerShareUsd: 1.5,
};

test("evaluateCompanyAtShock computes accurate avg entry, underwater PnL, and rally needed", () => {
  const res = evaluateCompanyAtShock(SAMPLE_UNDERWATER, 60, 0);
  assert.equal(res.avgEntryPriceUsd, 150);
  assert.equal(res.simulatedValueUsd, 120_000_000);
  assert.equal(res.unrealizedPnlUsd, -180_000_000);
  assert.equal(res.unrealizedPnlPct, -60);
  assert.equal(res.rallyToBreakevenPct, 150);
  assert.equal(res.riskGrade, "deep_underwater");
});

test("evaluateCompanyAtShock grades positive cushion accurately under upside shock", () => {
  const res = evaluateCompanyAtShock(SAMPLE_UNDERWATER, 200, 25); // $250 spot vs $150 cost -> 40% drop buffer
  assert.equal(res.riskGrade, "cushioned");
  assert.equal(res.dropToBreakevenPct, 40);
  assert.equal(res.rallyToBreakevenPct, 0);
});

test("evaluateCompanyAtShock marks zero cost basis honestly as undisclosed", () => {
  const res = evaluateCompanyAtShock({ ...SAMPLE_UNDERWATER, totalEntryValueUsd: 0 }, 65, 0);
  assert.equal(res.riskGrade, "undisclosed");
  assert.equal(res.avgEntryPriceUsd, null);
  assert.equal(res.unrealizedPnlUsd, null);
});

test("computeNiceTicks returns clean round axis ticks", () => {
  const ticks = computeNiceTicks(534_000_000, 4);
  assert.equal(ticks[0], 0);
  assert.ok(ticks[ticks.length - 1] >= 534_000_000);
  assert.equal(ticks[1] % 100_000_000, 0);
});

test("buildTreasuryCsv sanitizes formula prefixes and formats USD cleanly", () => {
  const row = evaluateCompanyAtShock({ ...SAMPLE_UNDERWATER, name: "=SUM(A1)" }, 60, 0);
  const csv = buildTreasuryCsv([row], "solana");
  assert.ok(csv.includes("'=SUM(A1)"));
  assert.equal(formatUsdShort(-192_500_000), "-$192.5M");
});
