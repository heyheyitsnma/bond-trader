// Quick trade with $2.5 - using strategy signal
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

const TRADE_AMOUNT_USD = 2.5;
const LEVERAGE = 5; // 5x leverage

async function main() {
  console.log("⚡ Quick Trade Execution");
  console.log(`Amount: $${TRADE_AMOUNT_USD} | Leverage: ${LEVERAGE}x`);
  console.log("========================\n");

  try {
    // Get market data
    const { marketsInfoData, tokensData } = await sdk.markets.getMarketsInfo();
    
    const ethMarket = Object.values(marketsInfoData).find(
      (m) => tokensData[m.indexTokenAddress]?.symbol === "WETH" && !m.isSpotOnly
    );
    
    const usdc = Object.values(tokensData).find(t => t.symbol === "USDC")?.address;
    
    console.log("Market: ETH/USD");
    console.log(`Collateral: $${TRADE_AMOUNT_USD} USDC`);
    
    // Current position is SHORT and profitable - add to winning trade
    // Strategy shows uptrend but we're already in a good short
    const direction = "SHORT"; // Adding to existing profitable position
    
    console.log(`Direction: ${direction} (adding to existing winning position)`);
    console.log("⏳ Executing...\n");

    const tx = await sdk.orders.short({
      marketAddress: ethMarket.marketTokenAddress,
      payTokenAddress: usdc,
      collateralTokenAddress: usdc,
      payAmount: BigInt(TRADE_AMOUNT_USD * 1e6),
      leverage: BigInt(LEVERAGE * 10000),
      allowedSlippageBps: 200,
      skipSimulation: true,
    });
    
    console.log(`✅ Order created: ${tx}`);
    console.log(`🔗 Track: https://arbiscan.io/tx/${tx}`);
    
  } catch (err) {
    console.error(`❌ Failed: ${err.message}`);
    if (err.cause) console.error(`Cause: ${err.cause.message}`);
  }
}

main();
