// Manual entry script - execute trade immediately
require("dotenv").config();
const { sdk, CONFIG } = require("./trader");

const TOKENS = {
  USDC: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
  WETH: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
};

async function main() {
  console.log("⚡ MANUAL ENTRY EXECUTED");
  console.log("Strategy signal: WAIT (ignored)");
  console.log("==========================\n");
  
  const { marketsInfoData, tokensData } = await sdk.markets.getMarketsInfo();
  
  const ethMarket = Object.values(marketsInfoData).find(
    (m) => tokensData[m.indexTokenAddress]?.symbol === "WETH" && !m.isSpotOnly
  );
  
  const marketAddress = ethMarket.marketTokenAddress;
  const ethPrice = Number(tokensData[ethMarket.indexTokenAddress]?.prices?.minPrice) / 1e30;
  
  console.log(`ETH Price: $${ethPrice.toFixed(2)}`);
  console.log(`Trend: DOWN (per strategy)`);
  console.log(`Direction: SHORT (following trend)`);
  console.log(`Leverage: 5x`);
  console.log(`Collateral: $20 USDC (40% of capital)`);
  console.log(`Stop: 2.5% | Target: 5%\n`);
  
  // Open SHORT (follow the trend)
  const payAmount = BigInt(20 * 1e6); // $20 USDC
  const leverage = BigInt(50000); // 5x
  
  console.log("🚀 OPENING SHORT...");
  
  try {
    const tx = await sdk.orders.short({
      marketAddress,
      payTokenAddress: TOKENS.USDC,
      collateralTokenAddress: TOKENS.USDC,
      payAmount,
      leverage,
      allowedSlippageBps: 100,
      skipSimulation: true,
    });
    
    console.log(`\n✅ SHORT OPENED: ${tx}`);
    console.log(`Entry: ~$${ethPrice.toFixed(2)}`);
    console.log(`Position size: ~$${(20 * 5).toFixed(0)}`);
    console.log(`Stop est: $${(ethPrice * 1.025).toFixed(2)} (+2.5%)`);
    console.log(`Target est: $${(ethPrice * 0.95).toFixed(2)} (-5%)`);
    console.log(`\nTrack: https://arbiscan.io/tx/${tx}`);
    
  } catch (err) {
    console.error(`\n❌ FAILED: ${err.message}`);
  }
}

main().catch(console.error);
