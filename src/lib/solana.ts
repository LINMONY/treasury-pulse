const RPCS = [
  process.env.SOLANA_RPC_URL?.trim(),
  "https://solana-rpc.publicnode.com",
  "https://api.mainnet-beta.solana.com",
].filter((u): u is string => Boolean(u));

async function rpcCall<T>(method: string, params: unknown[] = [], timeoutMs = 8000): Promise<T> {
  let lastErr: unknown;
  for (const url of RPCS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`Solana RPC HTTP ${res.status}`);
      const json = (await res.json()) as { result?: T; error?: { message?: string } };
      if (json.error) throw new Error(json.error.message || "RPC error");
      return json.result as T;
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("Solana RPC unavailable");
}

export interface LiveSolanaSupply {
  slot: number;
  epoch: number;
  circulatingSol: number;
  totalSol: number;
}

export async function fetchLiveSolanaSupply(fallbackCirculatingSol?: number): Promise<LiveSolanaSupply | null> {
  const [epochSettled, supplySettled] = await Promise.allSettled([
    rpcCall<{ epoch?: number; absoluteSlot?: number }>("getEpochInfo", [], 6000),
    rpcCall<{
      context?: { slot?: number };
      value?: { circulating?: number; total?: number };
    }>("getSupply", [{ excludeNonCirculatingAccountsList: true }], 9000),
  ]);

  const epochRes = epochSettled.status === "fulfilled" ? epochSettled.value : null;
  const supplyRes = supplySettled.status === "fulfilled" ? supplySettled.value : null;

  const slot = supplyRes?.context?.slot || epochRes?.absoluteSlot || 0;
  const epoch = epochRes?.epoch || 0;
  const circLamports = supplyRes?.value?.circulating || 0;
  const totalLamports = supplyRes?.value?.total || 0;

  const circulatingSol =
    circLamports > 0
      ? Math.round(circLamports / 1e9)
      : fallbackCirculatingSol && fallbackCirculatingSol > 0
        ? Math.round(fallbackCirculatingSol)
        : 0;

  if (circulatingSol <= 0) return null;

  return {
    slot,
    epoch,
    circulatingSol,
    totalSol: totalLamports > 0 ? Math.round(totalLamports / 1e9) : circulatingSol,
  };
}
