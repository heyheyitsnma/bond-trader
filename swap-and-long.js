// Swap USDC to WETH using GMX swap function, then open LONG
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

const USDC = "0xaf88d065e77c8cC2239327C5EDb3A432268e5831";
const WETH = "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1";

async function main() {
  console.log("⚡ Swap USDC → WETH, then LONG");
  console.log("==============================\n");
  
  // Step 1: Swap half USDC to WETH
  const swapAmount = BigInt(20 * 1e6); // $20 USDC
  
  console.log("Step 1: Swapping $20 USDC → WETH...");
  try {
    const swapTx = await sdk.orders.swap({
      fromTokenAddress: USDC,
      toTokenAddress: WETH,
      fromAmount: swapAmount,
      allowedSlippageBps: 100,
    });
    console.log(`✅ Swap tx: ${swapTx}\n`);
  } catch (err) {
    console.error(`❌ Swap failed: ${err.message}`);
    console.log("\nTrying LONG with USDC instead...");
  }
  
  // Step 2: Get updated balances
  const { marketsInfoData, tokensData } = await sdk.markets.getMarketsInfo();
  const tokens = await sdk.tokens.getTokensBalances({
    account: account.address,
    tokensData,
  });
  
  const wethBalance = tokens[WETH]?.balance || 0n;
  console.log(`WETH balance: ${Number(wethBalance) / 1e18}\n`);
  
  if (wethBalance < BigInt(0.001 * 1e18)) {
    console.log("❌ Insufficient WETH for LONG. Need at least 0.001 WETH.");
    return;
  }
  
  // Step 3: Open LONG with WETH
  console.log("Step 2: Opening LONG with WETH...");
  const ethMarket = Object.values(marketsInfoData).find(
    (m) => tokensData[m.indexTokenAddress]?.symbol === "WETH" && !m.isSpotOnly
  );
  
  try {
    const longTx = await sdk.orders.long({
      marketAddress: ethMarket.marketTokenAddress,
      payTokenAddress: WETH,      // Pay with WETH
      collateralTokenAddress: WETH, // WETH as collateral
      payAmount: wethBalance,     // Use all WETH
      leverage: BigInt(50000),    // 5x
      allowedSlippageBps: 200,
      skipSimulation: true,
    });
    
    console.log(`✅ LONG opened: ${longTx}`);
    console.log(`Track: https://arbiscan.io/tx/${longTx}`);
    
  } catch (err) {
    console.error(`❌ LONG failed: ${err.message}`);
  }
}

main().catch(console.error);
