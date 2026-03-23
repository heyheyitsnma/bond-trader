// Check USDC allowances to all GMX contracts
require("dotenv").config();
const { createPublicClient, http, erc20Abi } = require("viem");
const { arbitrum } = require("viem/chains");

const publicClient = createPublicClient({
  chain: arbitrum,
  transport: http("https://arb1.arbitrum.io/rpc"),
});

const USDC = "0xaf88d065e77c8cC2239327C5EDb3A432268e5831";
const WALLET = "0x31dc9aC73Ba96e1818CAEc5A66Bb59027d288c00";

const CONTRACTS = [
  { name: "OrderVault", address: "0x31ef83a530fde1b38ee9a18093a333d8bbbc40d5" },
  { name: "ExchangeRouter", address: "0x7452c558d45f8afc8c83dae63c2f91b1c6f5e1f8" },
  { name: "MulticallRouter", address: "0x1C3fa76e6E1088bCE750f23a5BFcffa1efEF6A41" },
  { name: "Router", address: "0x7452c558d45f8afc8c83dae63c2f91b1c6f5e1f8" },
  { name: "DataStore", address: "0xFD70de6b91282D8017aA4E741e9Ae325CAb992d8" },
];

async function main() {
  console.log("🔍 USDC Allowances Check");
  console.log("========================\n");
  
  for (const c of CONTRACTS) {
    try {
      const allowance = await publicClient.readContract({
        address: USDC,
        abi: erc20Abi,
        functionName: "allowance",
        args: [WALLET, c.address],
      });
      console.log(`${c.name}: ${(Number(allowance) / 1e6).toFixed(2)} USDC`);
    } catch (e) {
      console.log(`${c.name}: Error - ${e.message.slice(0, 30)}`);
    }
  }
  
  // Check balance
  const balance = await publicClient.readContract({
    address: USDC,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [WALLET],
  });
  console.log(`\nWallet Balance: ${(Number(balance) / 1e6).toFixed(2)} USDC`);
}

main();
