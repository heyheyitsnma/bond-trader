// Test the fixed SDK trade with correct parameters
require("dotenv").config();
const { GmxSdk } = require("@gmx-io/sdk");
const { createWalletClient, createPublicClient, http, erc20Abi } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");
const { arbitrum } = require("viem/chains");

const account = privateKeyToAccount(process.env.PRIVATE_KEY);

const walletClient = createWalletClient({
  account,
  chain: arbitrum,
  transport: http("https://arb1.arbitrum.io/rpc"),
});

const publicClient = createPublicClient({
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

async function checkBalance() {
  const balance = await publicClient.readContract({
    address: USDC,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [account.address],
  });
  return balance;
}

async function main() {
  console.log("⚡ Testing GMX SDK Trade (FIXED)");
  console.log(`📍 Wallet: ${account.address}\n`);

  try {
    // 1. Check balance
    const balance = await checkBalance();
    console.log(`💰 USDC Balance: $${Number(balance) / 1e6} USDC`);

    if (balance < BigInt(15 * 1e6)) {
      console.log("❌ Insufficient USDC (need $15)");
      return;
    }

    // 2. Get market data
    console.log("\n📊 Fetching market data...");
    const { marketsInfoData, tokensData } = await sdk.markets.getMarketsInfo();

    const ethMarket = Object.values(marketsInfoData).find(
      (m) => tokensData[m.indexTokenAddress]?.symbol === "WETH" && !m.isSpotOnly
    );

    if (!ethMarket) {
      console.log("❌ ETH market not found");
      return;
    }

    const usdc = Object.values(tokensData).find(t => t.symbol === "USDC")?.address;

    console.log(`✅ Found market:`);
    console.log(`   Market Token: ${ethMarket.marketTokenAddress}`);
    console.log(`   Short Token: ${ethMarket.shortTokenAddress}`);
    console.log(`   USDC: ${usdc}`);

    // 3. Create SHORT order with CORRECTED parameters
    console.log("\n🚀 Creating SHORT order with FIXED collateral...");
    console.log(`   Pay Token: USDC`);
    console.log(`   Collateral Token: USDC ✅ (FIXED - was shortTokenAddress before)`);
    console.log(`   Collateral: $15 USDC`);
    console.log(`   Leverage: 5x`);

    console.log("\n⏳ Submitting order...");

    const tx = await sdk.orders.short({
      marketAddress: ethMarket.marketTokenAddress,
      payTokenAddress: usdc,
      collateralTokenAddress: usdc, // ✅ FIXED: Use USDC as collateral, not shortTokenAddress
      payAmount: BigInt(15 * 1e6), // $15
      leverage: BigInt(50000), // 5x
      allowedSlippageBps: 200, // 2% slippage
      skipSimulation: true,
    });

    console.log(`\n✅ Order created: ${tx}`);
    console.log(`🔗 Track: https://arbiscan.io/tx/${tx}`);
    console.log("\n🎉 SUCCESS! SDK trade executed with corrected parameters.");

  } catch (err) {
    console.error(`\n❌ Error: ${err.message}`);
    if (err.cause) {
      console.error(`📋 Cause: ${err.cause.message}`);
    }
    console.error("\nTroubleshooting:");
    console.log("1. Run 'node setup-approvals.js' to ensure all contracts are approved");
    console.log("2. Verify wallet has enough USDC balance");
    console.log("3. Check that ETH price is reasonable on the chain");
  }
}

main().catch(console.error);
