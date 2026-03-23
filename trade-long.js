// Try opening a LONG position instead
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
  console.log("⚡ Trying LONG position...");
  
  const { marketsInfoData, tokensData } = await sdk.markets.getMarketsInfo();
  
  const ethMarket = Object.values(marketsInfoData).find(
    (m) => tokensData[m.indexTokenAddress]?.symbol === "WETH" && !m.isSpotOnly
  );
  
  const usdc = Object.values(tokensData).find(t => t.symbol === "USDC")?.address;
  
  console.log("Paying with USDC, using WETH as collateral for LONG");
  console.log("Long token:", ethMarket.longTokenAddress);
  
  try {
    const tx = await sdk.orders.long({
      marketAddress: ethMarket.marketTokenAddress,
      payTokenAddress: usdc,
      collateralTokenAddress: ethMarket.longTokenAddress, // WETH for longs
      payAmount: BigInt(10 * 1e6), // $10 only
      leverage: BigInt(50000), // 5x
      allowedSlippageBps: 300, // 3%
      skipSimulation: true,
    });
    
    console.log("✅ LONG order created:", tx);
    console.log("Track:", `https://arbiscan.io/tx/${tx}`);
    
  } catch (err) {
    console.error("❌ Failed:", err.message);
  }
}

main();
