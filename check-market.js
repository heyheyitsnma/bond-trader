// Check GMX market details
require("dotenv").config();
const { sdk } = require("./trader");

async function main() {
  const { marketsInfoData, tokensData } = await sdk.markets.getMarketsInfo();
  
  const ethMarket = Object.values(marketsInfoData).find(
    (m) => tokensData[m.indexTokenAddress]?.symbol === "WETH" && !m.isSpotOnly
  );
  
  console.log("ETH/USD Market Details:");
  console.log("=======================");
  console.log(`Market Token: ${ethMarket.marketTokenAddress}`);
  console.log(`Index Token: ${ethMarket.indexTokenAddress} (${tokensData[ethMarket.indexTokenAddress]?.symbol})`);
  console.log(`Long Token: ${ethMarket.longTokenAddress} (${tokensData[ethMarket.longTokenAddress]?.symbol})`);
  console.log(`Short Token: ${ethMarket.shortTokenAddress} (${tokensData[ethMarket.shortTokenAddress]?.symbol})`);
  
  console.log("\nToken Addresses:");
  console.log("================");
  for (const [addr, data] of Object.entries(tokensData)) {
    if (data.symbol?.includes("USD") || data.symbol?.includes("ETH")) {
      console.log(`${data.symbol}: ${addr}`);
    }
  }
}

main().catch(console.error);
