// Trade via SDK using createIncreaseOrder
require("dotenv").config();
const { sdk } = require("./trader");

const TOKENS = {
  USDC: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
  WETH: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
};

async function main() {
  console.log("⚡ Opening SHORT via SDK...\n");
  
  try {
    const { marketsInfoData, tokensData } = await sdk.markets.getMarketsInfo();
    
    const ethMarket = Object.values(marketsInfoData).find(
      (m) => tokensData[m.indexTokenAddress]?.symbol === "WETH" && !m.isSpotOnly
    );
    
    const marketAddress = ethMarket.marketTokenAddress;
    const ethPrice = Number(tokensData[ethMarket.indexTokenAddress]?.prices?.minPrice) / 1e30;
    
    console.log(`ETH Price: $${ethPrice.toFixed(2)}`);
    console.log(`Market: ${marketAddress}\n`);
    
    // Get increase amounts
    const { getIncreasePositionAmounts } = require("@gmx-io/sdk/utils/trade");
    
    const marketInfo = marketsInfoData[marketAddress];
    const collateralToken = tokensData[TOKENS.USDC];
    const initialCollateralAmount = BigInt(20 * 1e6); // $20
    const leverage = BigInt(50000); // 5x
    const isLong = false;
    
    const { minCollateralUsd, minPositionSizeUsd } = await sdk.positions.getPositionsConstants();
    const uiFeeFactor = await sdk.utils.getUiFeeFactor();
    
    const increaseAmounts = getIncreasePositionAmounts({
      marketInfo,
      collateralToken,
      isLong,
      initialCollateralAmount,
      leverage,
      indexPrice: tokensData[ethMarket.indexTokenAddress]?.prices?.maxPrice,
      userReferralInfo: undefined,
      minCollateralUsd,
      minPositionSizeUsd,
      uiFeeFactor,
    });
    
    console.log("Position sizing:");
    console.log(`  Collateral: $${Number(initialCollateralAmount) / 1e6}`);
    console.log(`  Leverage: ${Number(leverage) / 10000}x`);
    console.log(`  Size: $${Number(increaseAmounts.sizeDeltaUsd) / 1e30}\n`);
    
    // Create order
    console.log("Creating increase order...");
    
    const order = await sdk.orders.createIncreaseOrder({
      marketsInfoData,
      tokensData,
      marketInfo,
      collateralToken,
      isLong,
      increaseAmounts,
      selectedCollateralTokenAddress: TOKENS.USDC,
      selectedCollateralAmount: initialCollateralAmount,
      allowedSlippage: 100, // 1%
    });
    
    console.log(`\n✅ Order created: ${order}`);
    console.log(`Track: https://arbiscan.io/tx/${order}`);
    
  } catch (err) {
    console.error(`\n❌ Error: ${err.message}`);
    console.error(err.stack);
  }
}

main();
