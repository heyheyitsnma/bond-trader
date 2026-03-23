// Bridge USDC from Polygon to Arbitrum using LayerZero/Across or similar
// Using Socket.tech API or similar bridge aggregator

require("dotenv").config();
const { createWalletClient, http, parseUnits } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");
const { polygon, arbitrum } = require("viem/chains");
const axios = require("axios");

const account = privateKeyToAccount(process.env.PRIVATE_KEY);

const polygonClient = createWalletClient({
  account,
  chain: polygon,
  transport: http("https://polygon.meowrpc.com"),
});

const TOKENS = {
  USDC_POLYGON: "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
  USDC_ARBITRUM: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
};

async function getBridgeQuote() {
  console.log("🔍 Getting bridge quote...");
  
  try {
    // Try Socket.tech API for bridging
    const response = await axios.post("https://api.socket.tech/v2/quote", {
      fromChainId: 137, // Polygon
      toChainId: 42161, // Arbitrum
      fromTokenAddress: TOKENS.USDC_POLYGON,
      toTokenAddress: TOKENS.USDC_ARBITRUM,
      fromAmount: "200000000", // 200 USDC (6 decimals)
      userAddress: account.address,
      recipient: account.address,
      uniqueRoutesPerBridge: true,
      sort: "output",
    }, {
      headers: {
        "API-KEY": "645b2c8c-0425-4d54-b0ae-ef6794b8d7d4", // Public demo key
      },
    });
    
    return response.data;
  } catch (err) {
    console.error("Socket API failed:", err.message);
    
    // Fallback: direct Stargate or Across
    console.log("\n⚠️  Auto-bridge requires manual approval via UI.");
    console.log("\n🌉 MANUAL BRIDGE INSTRUCTIONS:");
    console.log("============================");
    console.log("1. Go to: https://www.layerswap.io/app/");
    console.log("2. From: Polygon");
    console.log("3. To: Arbitrum");  
    console.log("4. Asset: USDC");
    console.log("5. Amount: 200");
    console.log(`6. Destination: ${account.address}`);
    console.log("\n⏱️  Takes 5-10 minutes");
    
    return null;
  }
}

async function main() {
  console.log("⚡ Bridge Agent: Polygon → Arbitrum");
  console.log(`Wallet: ${account.address}`);
  console.log("====================================\n");
  
  const quote = await getBridgeQuote();
  
  if (!quote) {
    console.log("\n❌ Could not auto-bridge. Use manual instructions above.");
    return;
  }
  
  console.log("Quote received:", quote);
}

main().catch(console.error);
