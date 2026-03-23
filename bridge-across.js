// Bridge USDC from Polygon to Arbitrum using Across Protocol
// Across is fast (1-5 min) and cheap

require("dotenv").config();
const { createWalletClient, createPublicClient, http, parseUnits, formatUnits, erc20Abi } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");
const { polygon, arbitrum } = require("viem/chains");
const axios = require("axios");

const account = privateKeyToAccount(process.env.PRIVATE_KEY);

// Across API endpoint
const ACROSS_API = "https://app.across.to/api";

const TOKENS = {
  USDC_POLYGON: "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174", // USDC.e
  USDC_ARBITRUM: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
};

const CHAIN_IDS = {
  POLYGON: 137,
  ARBITRUM: 42161,
};

const polygonClient = createWalletClient({
  account,
  chain: polygon,
  transport: http("https://polygon.drpc.org"),
});

const polygonPublic = createPublicClient({
  chain: polygon,
  transport: http("https://polygon.drpc.org"),
});

async function getAcrossQuote(amount) {
  console.log("🔍 Getting Across quote...");
  
  try {
    // Across API for suggested fees
    const response = await axios.get(`${ACROSS_API}/suggested-fees`, {
      params: {
        token: TOKENS.USDC_POLYGON,
        originChainId: CHAIN_IDS.POLYGON,
        destinationChainId: CHAIN_IDS.ARBITRUM,
        amount: amount.toString(),
        recipient: account.address,
      },
    });
    
    return response.data;
  } catch (err) {
    console.error("Across API error:", err.message);
    if (err.response) {
      console.error("Response:", err.response.data);
    }
    return null;
  }
}

async function checkPolygonUSDC() {
  console.log("💰 Checking Polygon USDC balance...");
  
  const balance = await polygonPublic.readContract({
    address: TOKENS.USDC_POLYGON,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [account.address],
  });
  
  const formatted = Number(balance) / 1e6;
  console.log(`  USDC on Polygon: ${formatted.toFixed(2)}`);
  return { raw: balance, formatted };
}

async function approveUSDC(spender, amount) {
  console.log("🔐 Approving USDC for Across...");
  
  const tx = await polygonClient.writeContract({
    address: TOKENS.USDC_POLYGON,
    abi: erc20Abi,
    functionName: "approve",
    args: [spender, amount],
  });
  
  console.log(`  Approve tx: ${tx}`);
  await polygonPublic.waitForTransactionReceipt({ hash: tx });
  console.log("  ✅ Approved");
  return tx;
}

// Across SpokePool on Polygon
const ACROSS_SPOKEPOOL_POLYGON = "0x9295ee1d8C5b022Be15A596451F177E5a0741F2c";

async function depositToAcross(amount, quote) {
  console.log("\n🌉 Depositing to Across...");
  console.log(`  Amount: ${(Number(amount) / 1e6).toFixed(2)} USDC`);
  console.log(`  Relayer fee: ${formatUnits(quote.relayFeeTotal, 6)} USDC`);
  console.log(`  You receive: ${formatUnits(amount - BigInt(quote.relayFeeTotal), 6)} USDC`);
  
  // Build deposit transaction
  const depositTx = await polygonClient.writeContract({
    address: ACROSS_SPOKEPOOL_POLYGON,
    abi: [
      {
        inputs: [
          { name: "recipient", type: "address" },
          { name: "originToken", type: "address" },
          { name: "amount", type: "uint256" },
          { name: "destinationChainId", type: "uint256" },
          { name: "relayerFeePct", type: "int64" },
          { name: "quoteTimestamp", type: "uint32" },
          { name: "message", type: "bytes" },
          { name: "maxCount", type: "uint256" },
        ],
        name: "deposit",
        outputs: [],
        stateMutability: "nonpayable",
        type: "function",
      },
    ],
    functionName: "deposit",
    args: [
      account.address, // recipient
      TOKENS.USDC_POLYGON, // originToken
      amount, // amount
      CHAIN_IDS.ARBITRUM, // destinationChainId
      quote.relayFeePct || 0, // relayerFeePct
      Math.floor(Date.now() / 1000), // quoteTimestamp
      "0x", // message
      0n, // maxCount
    ],
  });
  
  console.log(`\n✅ Deposit submitted: ${depositTx}`);
  console.log(`⏱️  Funds arrive on Arbitrum in 1-5 minutes`);
  console.log(`\nTrack: https://across.to/transactions/${depositTx}`);
  
  return depositTx;
}

async function main() {
  console.log("⚡ Across Bridge: Polygon → Arbitrum");
  console.log(`Wallet: ${account.address}`);
  console.log("====================================\n");
  
  // 1. Check Polygon balance
  const balance = await checkPolygonUSDC();
  
  if (balance.formatted < 10) {
    console.log("\n❌ Insufficient USDC on Polygon. Need at least $10.");
    return;
  }
  
  // 2. Get quote
  const amount = balance.raw;
  const quote = await getAcrossQuote(amount);
  
  if (!quote) {
    console.log("\n❌ Failed to get quote. Trying alternative...");
    // Fallback: use manual quote
    console.log("\n📝 MANUAL ACROSS BRIDGE:");
    console.log("1. Go to https://across.to/bridge");
    console.log("2. From: Polygon");
    console.log("3. To: Arbitrum");
    console.log("4. Token: USDC");
    console.log(`5. Amount: ${balance.formatted.toFixed(2)}`);
    console.log(`6. Recipient: ${account.address}`);
    return;
  }
  
  console.log("\n💸 QUOTE");
  console.log(`  Send: ${balance.formatted.toFixed(2)} USDC`);
  console.log(`  Fee: ~${(Number(quote.relayFeeTotal) / 1e6).toFixed(4)} USDC`);
  console.log(`  Receive: ~${(Number(amount - BigInt(quote.relayFeeTotal)) / 1e6).toFixed(2)} USDC`);
  
  // 3. Approve and deposit
  await approveUSDC(ACROSS_SPOKEPOOL_POLYGON, amount);
  const tx = await depositToAcross(amount, quote);
  
  console.log("\n⏳ Waiting for bridge completion (1-5 min)...");
  console.log("The deposit is on-chain. Relayers will fill on Arbitrum shortly.");
}

main().catch((err) => {
  console.error("\n❌ Error:", err.message);
  console.error(err.stack);
});
