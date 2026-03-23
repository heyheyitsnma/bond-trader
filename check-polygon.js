const { createPublicClient, http, erc20Abi } = require("viem");
const { polygon } = require("viem/chains");

const client = createPublicClient({
  chain: polygon,
  transport: http("https://polygon.drpc.org"),
});

const USDC_POLYGON = "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174"; // USDC.e on Polygon
const WALLET = "0x31dc9aC73Ba96e1818CAEc5A66Bb59027d288c00";

async function checkPolygon() {
  console.log("🔍 Checking Polygon for funds...");
  console.log(`Address: ${WALLET}`);
  console.log("");
  
  try {
    const maticBalance = await client.getBalance({ address: WALLET });
    const usdcBalance = await client.readContract({
      address: USDC_POLYGON,
      abi: erc20Abi,
      functionName: "balanceOf",
      args: [WALLET],
    });
    
    console.log("💰 POLYGON BALANCES");
    console.log(`MATIC: ${(Number(maticBalance) / 1e18).toFixed(6)}`);
    console.log(`USDC:  ${(Number(usdcBalance) / 1e6).toFixed(2)}`);
    
    if (Number(usdcBalance) > 0) {
      console.log("\n✅ Found USDC on Polygon!");
      console.log(`Amount: $${(Number(usdcBalance) / 1e6).toFixed(2)}`);
      return Number(usdcBalance);
    } else {
      console.log("\n❌ No USDC found on this Polygon address.");
      return 0;
    }
  } catch (err) {
    console.error("Error checking Polygon:", err.message);
    return 0;
  }
}

checkPolygon();
