// Complete approval setup for GMX SDK trading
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

// GMX V2 contracts that SDK uses internally
const GMX_CONTRACTS = {
  ExchangeRouter: "0x7452c558d45f8afc8c83dae63c2f91b1c6f5e1f8",
  OrderVault: "0x31ef83a530fde1b38ee9a18093a333d8bbbc40d5",
  Router: "0x7452c558d45f8afc8c83dae63c2f91b1c6f5e1f8", // Same as ExchangeRouter
  MulticallRouter: "0x1C3fa76e6E1088bCE750f23a5BFcffa1efEF6A41",
};

const ALLOWANCE_NEEDED = BigInt(1000000000000000); // $1M allowance

async function checkAllowance(spender, spenderName) {
  try {
    const allowance = await publicClient.readContract({
      address: USDC,
      abi: erc20Abi,
      functionName: "allowance",
      args: [account.address, spender],
    });
    const allowanceUSD = Number(allowance) / 1e6;
    const status = allowance >= ALLOWANCE_NEEDED ? "✅" : "❌";
    console.log(`${status} ${spenderName.padEnd(20)} $${allowanceUSD.toFixed(2).padStart(10)}`);
    return allowance >= ALLOWANCE_NEEDED;
  } catch (err) {
    console.error(`❌ ${spenderName.padEnd(20)} Error: ${err.message.slice(0, 40)}`);
    return false;
  }
}

async function approveTo(spender, spenderName) {
  try {
    console.log(`\n  🔐 Approving USDC to ${spenderName}...`);
    const tx = await walletClient.writeContract({
      address: USDC,
      abi: erc20Abi,
      functionName: "approve",
      args: [spender, ALLOWANCE_NEEDED],
    });

    console.log(`     Tx: ${tx}`);
    await publicClient.waitForTransactionReceipt({ hash: tx });
    console.log(`     ✅ Approved!`);
    return true;
  } catch (err) {
    console.error(`     ❌ Failed: ${err.message}`);
    return false;
  }
}

async function main() {
  console.log("⚡ GMX SDK Approval Setup");
  console.log(`📍 Wallet: ${account.address}`);
  console.log("========================\n");

  // Check current allowances
  console.log("📋 Current Allowances:");
  const statuses = {};

  for (const [name, addr] of Object.entries(GMX_CONTRACTS)) {
    const hasAllowance = await checkAllowance(addr, name);
    statuses[name] = hasAllowance;
  }

  // Approve contracts that need it
  const needsApproval = Object.entries(statuses).filter(([_, has]) => !has);

  if (needsApproval.length === 0) {
    console.log("\n✅ All contracts have sufficient allowance!");
    return;
  }

  console.log(`\n⚠️  ${needsApproval.length} contract(s) need approval:\n`);

  for (const [name, _] of needsApproval) {
    const addr = GMX_CONTRACTS[name];
    await approveTo(addr, name);
  }

  console.log("\n✅ Approval setup complete! Ready to trade with SDK.");
}

main().catch(console.error);
