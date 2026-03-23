// Check GMX SDK contracts and approve properly
require("dotenv").config();
const { sdk } = require("./trader");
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

// GMX V2 contracts on Arbitrum
const GMX_CONTRACTS = {
  // These are the main contracts that need USDC approval
  ExchangeRouter: "0x7452c558d45f8afc8c83dae63c2f91b1c6f5e1f8",
  OrderVault: "0x31ef83a530fde1b38ee9a18093a333d8bbbc40d5", // from error tx
  Router: "0x7452c558d45f8afc8c83dae63c2f91b1c6f5e1f8",
};

async function approveTo(contract, name) {
  console.log(`\n🔐 Approving USDC to ${name}...`);
  console.log(`  Address: ${contract}`);
  
  try {
    const tx = await walletClient.writeContract({
      address: USDC,
      abi: erc20Abi,
      functionName: "approve",
      args: [contract, BigInt("1000000000000000")], // $1M allowance
    });
    
    console.log(`  Tx: ${tx}`);
    await publicClient.waitForTransactionReceipt({ hash: tx });
    console.log(`  ✅ ${name} approved`);
    return true;
  } catch (err) {
    console.error(`  ❌ Failed: ${err.message}`);
    return false;
  }
}

async function checkAllowance(spender) {
  const allowance = await publicClient.readContract({
    address: USDC,
    abi: erc20Abi,
    functionName: "allowance",
    args: [account.address, spender],
  });
  console.log(`  Allowance: ${Number(allowance) / 1e6} USDC`);
  return allowance;
}

async function main() {
  console.log("⚡ GMX Approval Setup");
  console.log(`Wallet: ${account.address}`);
  console.log("====================\n");
  
  // Check current allowances
  console.log("Current allowances:");
  for (const [name, addr] of Object.entries(GMX_CONTRACTS)) {
    const allowance = await checkAllowance(addr);
    if (allowance < BigInt(1000000000)) {
      await approveTo(addr, name);
    }
  }
  
  console.log("\n✅ All approvals done. Ready to trade.");
}

main().catch(console.error);
