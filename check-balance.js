const { createPublicClient, http, erc20Abi } = require("viem");
const { arbitrum } = require("viem/chains");

const client = createPublicClient({
  chain: arbitrum,
  transport: http("https://arb1.arbitrum.io/rpc"),
});

const USDC = "0xaf88d065e77c8cC2239327C5EDb3A432268e5831";
const WETH = "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1";
const wallet = "0x31dc9aC73Ba96e1818CAEc5A66Bb59027d288c00";

async function checkBalances() {
  const ethBalance = await client.getBalance({ address: wallet });
  const usdcBalance = await client.readContract({
    address: USDC,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [wallet],
  });
  const wethBalance = await client.readContract({
    address: WETH,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [wallet],
  });

  console.log("⚡ Agent Wallet Balances");
  console.log("========================");
  console.log(`ETH:  ${(Number(ethBalance) / 1e18).toFixed(6)}`);
  console.log(`USDC: ${(Number(usdcBalance) / 1e6).toFixed(2)}`);
  console.log(`WETH: ${(Number(wethBalance) / 1e18).toFixed(6)}`);
  console.log("");
  
  if (Number(usdcBalance) === 0 && Number(wethBalance) === 0) {
    console.log("❌ No trading collateral. Deposit USDC or WETH to start trading.");
  } else {
    console.log("✅ Ready to trade.");
  }
}

checkBalances().catch(console.error);
