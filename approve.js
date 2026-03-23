// Approve USDC for GMX trading
require("dotenv").config();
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

const USDC = "0xaf88d065e77c8cC2239327C5EDb3A432268e5831";

// GMX ExchangeRouter on Arbitrum (what SDK actually calls)
const GMX_ROUTER = "0x1C3fa76e6E1088bCE750f23a5BFcffa1efEF6A41";

async function approve() {
  console.log("🔐 Approving USDC for GMX...");
  
  const tx = await walletClient.writeContract({
    address: USDC,
    abi: erc20Abi,
    functionName: "approve",
    args: [GMX_ROUTER, BigInt("100000000000")], // $100k allowance
  });
  
  console.log(`Approve tx: ${tx}`);
  await publicClient.waitForTransactionReceipt({ hash: tx });
  console.log("✅ USDC approved for GMX");
}

approve().catch(console.error);
