// Monitor agent - tracks positions, PnL, and reports to console
// Run this to check status without executing trades

require("dotenv").config();
const { sdk, getBalances, getMarketData, getPositions } = require("./trader");
const { generateSignal } = require("./strategy");

async function monitor() {
  console.log("⚡ Bond Trader Monitor");
  console.log(`Wallet: ${process.env.AGENT_WALLET}`);
  console.log("======================\n");
  
  try {
    // 1. Balances
    const balances = await getBalances();
    console.log("💰 BALANCES");
    console.log(`  ETH:  ${balances.eth.toFixed(6)} (~$${(balances.eth * 2000).toFixed(2)})`);
    console.log(`  USDC: ${balances.usdc.toFixed(2)}`);
    console.log(`  WETH: ${balances.weth.toFixed(6)} (~$${(balances.weth * 2000).toFixed(2)})`);
    console.log(`  Total (est): $${(balances.usdc + balances.weth * 2000).toFixed(2)}\n`);
    
    // 2. Market data
    const marketData = await getMarketData();
    console.log("📊 MARKET");
    console.log(`  ETH/USD: $${marketData.ethPrice}\n`);
    
    // 3. Positions
    const positions = await getPositions(marketData.marketsInfoData, marketData.tokensData);
    console.log("📈 POSITIONS");
    if (positions.length === 0) {
      console.log("  No open positions\n");
    } else {
      positions.forEach((p, i) => {
        const size = (Number(p.sizeInUsd) / 1e30).toFixed(2);
        const collateral = (Number(p.collateralAmount) / 1e6).toFixed(2);
        const pnl = p.pnl ? (Number(p.pnl) / 1e30).toFixed(2) : "0.00";
        const leverage = (Number(p.sizeInUsd) / Number(p.collateralAmount || 1)).toFixed(1);
        const liqPrice = p.liquidationPrice ? (Number(p.liquidationPrice) / 1e30).toFixed(2) : "N/A";
        
        console.log(`  ${i + 1}. ${p.isLong ? "🟢 LONG" : "🔴 SHORT"} ${p.marketInfo.name}`);
        console.log(`     Size: $${size} | Collateral: $${collateral} | Leverage: ${leverage}x`);
        console.log(`     PnL: $${pnl} | Liq: $${liqPrice}\n`);
      });
    }
    
    // 4. Strategy signal
    const signal = await generateSignal();
    console.log("🎯 STRATEGY SIGNAL");
    console.log(`  Direction: ${signal.direction || "WAIT"}`);
    console.log(`  Reason: ${signal.reason}\n`);
    
    // 5. Readiness
    console.log("📋 STATUS");
    if (balances.usdc < 50 && balances.weth * 2000 < 50) {
      console.log("  ❌ INSUFFICIENT COLLATERAL - Need USDC or WETH to trade");
    } else if (balances.eth < 0.001) {
      console.log("  ⚠️  LOW GAS - May need more ETH for transactions");
    } else if (positions.length > 0) {
      console.log("  ⏸️  IN POSITION - Managing existing trade");
    } else {
      console.log(`  ✅ READY TO TRADE - ${signal.direction ? `Signal: ${signal.direction}` : "Waiting for setup"}`);
    }
    
  } catch (err) {
    console.error("Monitor error:", err.message);
  }
}

monitor().catch(console.error);
