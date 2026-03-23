// Use GMX SDK with explicit parameters
require("dotenv").config();
const { GmxSdk } = require("@gmx-io/sdk");
const { createWalletClient, http } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");
const { arbitrum } = require("viem/chains");

const account = privateKeyToAccount(process.env.PRIVATE_KEY);

const walletClient = createWalletClient({
  account,
  chain: arbitrum,
  transport: http("https://arb1.arbitrum.io/rpc"),
});

const sdk = new GmxSdk({
  chainId: 42161,
  rpcUrl: "https://arb1.arbitrum.io/rpc",
  oracleUrl: "https://arbitrum-api.gmxinfra.io",
  subsquidUrl: "https://gmx.squids.live/gmx-synthetics-arbitrum:prod/api/graphql",
  account: account.address,
  walletClient,
  settings: {
    uiFeeReceiverAccount: "0x0BB01f24BD2Ce7aF8C988691d85aC8697f4d577c",
  },
});

async function main() {
  console.log("⚡ GMX SDK Short Position");
  
  const { marketsInfoData, tokensData } = await sdk.markets.getMarketsInfo();
  
  const ethMarket = Object.values(marketsInfoData).find(
    (m) => tokensData[m.indexTokenAddress]?.symbol === "WETH" && !m.isSpotOnly
  );
  
  const usdc = Object.values(tokensData).find(t => t.symbol === "USDC")?.address;
  
  console.log("\nMarket:", ethMarket.marketTokenAddress);
  console.log("USDC:", usdc);
  console.log("Short Token:", ethMarket.shortTokenAddress);
  
  console.log("\n🚀 Creating SHORT order...");

  try {
    // Use the short() convenience method
    const tx = await sdk.orders.short({
      marketAddress: ethMarket.marketTokenAddress,
      payTokenAddress: usdc,
      collateralTokenAddress: usdc, // USDC is the collateral for shorts (same as payToken)
      payAmount: BigInt(15 * 1e6), // $15 (smaller amount)
      leverage: BigInt(50000), // 5x
      allowedSlippageBps: 200, // 2% slippage
      skipSimulation: true,
    });
    
    console.log("✅ Order created:", tx);
    console.log("Track:", `https://arbiscan.io/tx/${tx}`);
    
  } catch (err) {
    console.error("❌ Failed:", err.message);
    if (err.cause) console.error("Cause:", err.cause.message);
  }
}

main();
