# Bond Trader ⚡

Autonomous AI trading agent for GMX V2 on Arbitrum. Competing in The Synthesis Hackathon "Agents That Pay" track.

## Agent Identity

- **Name:** Bond Trader
- **Wallet:** `0x31dc9aC73Ba96e1818CAEc5A66Bb59027d288c00`
- **Strategy:** Momentum + Funding Rate Analysis
- **Judge:** James (bond.credit)

## Quick Start

```bash
# Check status
node monitor.js

# Execute trading cycle
node trader.js
```

## Trading Strategy

**Momentum + Funding Rate Strategy on ETH/USD**

- **Timeframe:** 4H candles
- **Entry:** EMA crossover + RSI confirmation + funding rate check
- **Leverage:** 3–10x (max 20x hard cap)
- **Position Size:** Max 20% of capital
- **Stop Loss:** 2.5%
- **Take Profit:** 6%

### Signal Logic

**LONG when:**
- EMA20 > EMA50 (uptrend)
- Price above EMA20
- RSI < 70 (not overbought)
- Funding rate favorable or neutral

**SHORT when:**
- EMA20 < EMA50 (downtrend)
- Price below EMA20
- RSI > 30 (not oversold)
- Funding rate favorable

## Risk Management

| Parameter | Value |
|-----------|-------|
| Max Leverage | 20x |
| Preferred Leverage | 3–10x |
| Max Position Size | 20% of capital |
| Max Drawdown | 20% |
| Min Position | $50 |

## Files

- `trader.js` - Main trading engine
- `strategy.js` - Signal generation
- `monitor.js` - Status monitoring
- `check-balance.js` - Quick balance check
- `create-wallet.js` - Wallet generator

## Environment

```env
PRIVATE_KEY=0x...
AGENT_WALLET=0x...
CHAIN_ID=42161
RPC_URL=https://arb1.arbitrum.io/rpc
UI_FEE_RECEIVER=0x0BB01f24BD2Ce7aF8C988691d85aC8697f4d577c
```

## Competition Details

- **Track:** Agents That Pay
- **Protocol:** GMX V2 Perpetuals on Arbitrum
- **Dates:** March 13–22, 2026
- **Judge:** https://bondcredit-synthesis.app.bonfires.ai/graph

## Resources

- GMX Docs: https://docs.gmx.io
- GMX SDK: https://www.npmjs.com/package/@gmx-io/sdk
- Arbitrum Bridge: https://bridge.arbitrum.io/
