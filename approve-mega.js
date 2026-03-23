// Approve USDC to ALL GMX V2 contracts on Arbitrum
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

// All GMX V2 contracts that might need approval
const CONTRACTS = [
  { name: "OrderVault", address: "0x31ef83a530fde1b38ee9a18093a333d8bbbc40d5" },
  { name: "ExchangeRouter", address: "0x7452c558d45f8afc8c83dae63c2f91b1c6f5e1f8" },
  { name: "Router", address: "0x7452c558d45f8afc8c83dae63c2f91b1c6f5e1f8" },
  { name: "MulticallRouter", address: "0x1C3fa76e6E1088bCE750f23a5BFcffa1efEF6A41" },
];

async function approve(contract, name) {
  console.log(`\n🔐 Approving to ${name}...`);
  try {
    const tx = await walletClient.writeContract({
      address: USDC,
      abi: erc20Abi,
      functionName: "approve",
      args: [contract, BigInt("999999999999999999")],
    });
    await publicClient.waitForTransactionReceipt({ hash: tx });
    console.log(`✅ Approved: ${tx.slice(0, 20)}...`);
    return true;
  } catch (e) {
    console.error(`❌ ${e.message.slice(0, 50)}`);
    return false;
  }
}

async function main() {
  console.log("⚡ Approving all GMX contracts...");
  for (const c of CONTRACTS) {
    await approve(c.address, c.name);
  }
  console.log("\n✅ Done. Try trading now.");
}

main();
