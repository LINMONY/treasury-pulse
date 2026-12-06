# TreasuryPulse — Public Crypto Treasury Risk Tracker & Live Solana Supply Monitor

**Built from scratch for the CoinGecko Long Tail Hackathon (Analytics, Data & Media track).**

TreasuryPulse turns CoinGecko's Public Treasury, SEC filing history, and Solana on-chain endpoints into an interactive data-journalism report and live embeddable chart studio. Instead of listing raw token counts, it answers the question analysts and readers actually care about: **which public companies holding SOL, BTC, and ETH are currently underwater, what is their mNAV valuation multiple, and how much of Solana's real circulating supply sits on corporate balance sheets?**

---

## Key Features

- **Live Balance-Sheet Risk & Underwater Analysis:** Compares disclosed purchase cost basis against live market value across **24 public Solana treasury companies** (`18.8M+ SOL`), **181 Bitcoin treasury companies**, and **Ethereum treasuries**.
- **Interactive Drawdown Stress-Test (`-50%` to `+150%`):** Drag one slider to simulate price shocks and watch every company's unrealized P&L, breakeven distance, and horizontal cost-vs-value chart recalculate instantly.
- **Verified Filing & Transaction History Drawer:** Click any public company (e.g. `Upexi`, `Solana Company`, `Forward Industries`, `DeFi Development Corp.`, `Galaxy Digital`, `SOL Strategies`, `Strategy`) to inspect live `mNAV`, `NAV / share`, and itemized buys/sells linked directly to primary **SEC Form 8-K PDFs and investor press releases**.
- **Live Solana Mainnet Supply & On-Chain DEX Depth:** Queries Solana Mainnet JSON-RPC (`getSupply`, `getEpochInfo`) and CoinGecko Onchain top SOL pools to calculate corporate treasuries' exact share of real circulating SOL and how many days of top DEX volume it would take to absorb them.
- **Writers' Studio (Live Iframe Embeds + Newsletter Note + CSV):** Includes a standalone embed route (`/embed/treasury?asset=solana`) with copyable `<iframe>` code for Substack/Ghost/Medium writers, a live auto-drafted Markdown brief, and formula-safe CSV export.

---

## Screenshots

| Live Solana Corporate Treasury Report & Charts | Drawdown Stress Test & Balance-Sheet Table |
| :---: | :---: |
| ![TreasuryPulse Solana front-page report](docs/tp_1_solana_story.png) | ![Drawdown stress test and corporate table](docs/tp_2_stress_table.png) |

| Verified SEC Filings & mNAV Drawer | Writers' Studio Live Iframe Embed & Note |
| :---: | :---: |
| ![Upexi SEC filing history and mNAV](docs/tp_3_filing_drawer.png) | ![Live embeddable chart widget for writers](docs/tp_4_writers_embed.png) |

---

## How CoinGecko API is Used

All CoinGecko Analyst API requests run server-side through Next.js Route Handlers with short TTL caching (`COINGECKO_API_KEY` is never exposed to the client):

1. **Public Corporate Treasuries** (`GET /companies/public_treasury/{solana|bitcoin|ethereum}`): Fetches every public company's holdings, disclosed entry cost basis, live valuation, and market-cap dominance.
2. **Entity Directory & Valuation Multiples** (`GET /entities/list` & `GET /public_treasury/{entity_id}`): Enriches top corporate holders with live `m_nav`, `total_asset_value_per_share_usd`, `unrealized_pnl`, FIGI identifiers, and official investor relations URLs.
3. **Verified Purchase History** (`GET /public_treasury/{entity_id}/transaction_history`): Streams itemized corporate purchases and sales with primary SEC Form 8-K and press release links.
4. **Spot Prices & 180-Day History** (`GET /simple/price` & `GET /coins/{id}/market_chart`): Powers the live 180-day spot price vs weighted corporate entry price reference chart.
5. **Solana On-Chain DEX Depth** (`GET /onchain/networks/solana/tokens/So111.../pools`): Measures real top-pool SOL liquidity and 24-hour DEX turnover to contextualize corporate SOL holdings.

Data powered by [CoinGecko API](https://www.coingecko.com/en/api).

---

## How Solana is Used

- **Solana Corporate Treasury Focus:** Defaults to and highlights all 24 public corporations accumulating SOL on their balance sheets alongside BTC/ETH benchmarks.
- **Live Solana Mainnet JSON-RPC (`getSupply`, `getEpochInfo`):** Fetches live on-chain circulating SOL supply, current epoch, and slot height to verify corporate treasuries' exact share of real circulating supply.
- **Solana On-Chain DEX Turnover Comparison:** Cross-references corporate SOL holdings against live Orca/Raydium/Meteora SOL pool liquidity and 24-hour spot volume via CoinGecko Onchain API.

---

## Run Locally

```bash
npm install
cp .env.example .env.local
# Add your server-side COINGECKO_API_KEY to .env.local
npm test
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) (or embed live at `/embed/treasury?asset=solana`).

*Data powered by [CoinGecko API](https://www.coingecko.com/en/api).*
