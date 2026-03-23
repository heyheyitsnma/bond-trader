// Raw GMX V2 contract execution via ethers.js
// Bypasses SDK entirely

require("dotenv").config();
const { ethers } = require("ethers");

const PRIVATE_KEY = process.env.PRIVATE_KEY;
const WALLET = process.env.AGENT_WALLET;

// Arbitrum RPC
const provider = new ethers.providers.JsonRpcProvider("https://arb1.arbitrum.io/rpc");
const wallet = new ethers.Wallet(PRIVATE_KEY, provider);

// Token addresses
const USDC = "0xaf88d065e77c8cC2239327C5EDb3A432268e5831";
const WETH = "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1";
const ETH_MARKET = "0x70d95587d40A2caf56bd97485aB3Eec10Bee6336";

// GMX V2 contracts
const EXCHANGE_ROUTER = "0x7452c558d45f8afc8c83dae63c2f91b1c6f5e1f8";
const ORDER_VAULT = "0x31ef83a530fde1b38ee9a18093a333d8bbbc40d5";
const DATASTORE = "0xFD70de6b91282D8017aA4E741e9Ae325CAb992d8";
const UI_FEE_RECEIVER = "0x0BB01f24BD2Ce7aF8C988691d85aC8697f4d577c";

// USDC ABI (just what we need)
const ERC20_ABI = [
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
];

// ExchangeRouter ABI (simplified)
const EXCHANGE_ROUTER_ABI = [
  "function multicall(bytes[] calldata data) payable",
  "function sendTokens(address token, address receiver, uint256 amount)",
  "function createOrder(tuple(address receiver, address cancellationReceiver, address uiFeeReceiver, address market, address initialCollateralToken, address[] swapPath, uint256 sizeDeltaUsd, uint256 initialCollateralDeltaAmount, uint256 triggerPrice, uint256 acceptablePrice, uint256 executionFee, uint256 callbackGasLimit, uint256 minOutputAmount, uint8 orderType, uint8 decreasePositionSwapType, bool isLong, bool shouldUnwrapNativeToken) params)",
];

async function main() {
  console.log("⚡ RAW GMX CONTRACT EXECUTION");
  console.log(`Wallet: ${wallet.address}`);
  console.log("============================\n");

  // Check balances
  const usdcContract = new ethers.Contract(USDC, ERC20_ABI, provider);
  const usdcBalance = await usdcContract.balanceOf(wallet.address);
  console.log(`USDC Balance: ${ethers.utils.formatUnits(usdcBalance, 6)}`);

  // Approve OrderVault to spend USDC
  console.log("\n🔐 Approving OrderVault...");
  const approveTx = await usdcContract.connect(wallet).approve(
    ORDER_VAULT,
    ethers.constants.MaxUint256
  );
  await approveTx.wait();
  console.log(`✅ Approved: ${approveTx.hash}`);

  // Check allowance
  const allowance = await usdcContract.allowance(wallet.address, ORDER_VAULT);
  console.log(`Allowance: ${ethers.utils.formatUnits(allowance, 6)} USDC`);

  // Now create order via ExchangeRouter
  const routerContract = new ethers.Contract(EXCHANGE_ROUTER, EXCHANGE_ROUTER_ABI, wallet);

  const collateralAmount = ethers.utils.parseUnits("20", 6); // $20 USDC
  const sizeDeltaUsd = ethers.utils.parseUnits("100", 30); // $100 position (5x)
  const executionFee = ethers.utils.parseEther("0.0015"); // ~$3.5

  // Build multicall data
  // First: sendTokens to vault
  const sendTokensData = routerContract.interface.encodeFunctionData("sendTokens", [
    USDC,
    ORDER_VAULT,
    collateralAmount,
  ]);

  // Second: createOrder
  const orderParams = {
    receiver: wallet.address,
    cancellationReceiver: wallet.address,
    uiFeeReceiver: UI_FEE_RECEIVER,
    market: ETH_MARKET,
    initialCollateralToken: USDC,
    swapPath: [],
    sizeDeltaUsd: sizeDeltaUsd,
    initialCollateralDeltaAmount: collateralAmount,
    triggerPrice: 0, // Market order
    acceptablePrice: ethers.utils.parseUnits("2400", 30), // Accept up to $2400
    executionFee: executionFee,
    callbackGasLimit: 0,
    minOutputAmount: 0,
    orderType: 0, // MarketIncrease
    decreasePositionSwapType: 0,
    isLong: false, // SHORT
    shouldUnwrapNativeToken: false,
  };

  const createOrderData = routerContract.interface.encodeFunctionData("createOrder", [orderParams]);

  console.log("\n🚀 Executing multicall...");
  console.log(`Collateral: $${ethers.utils.formatUnits(collateralAmount, 6)} USDC`);
  console.log(`Size: $${ethers.utils.formatUnits(sizeDeltaUsd, 30)} (5x leverage)`);
  console.log(`Direction: SHORT`);
  console.log(`Execution Fee: ${ethers.utils.formatEther(executionFee)} ETH`);

  try {
    const tx = await routerContract.multicall([sendTokensData, createOrderData], {
      value: executionFee,
      gasLimit: 3000000,
    });

    console.log(`\n✅ TRANSACTION SUBMITTED!`);
    console.log(`Hash: ${tx.hash}`);
    console.log(`Track: https://arbiscan.io/tx/${tx.hash}`);

    // Wait for confirmation
    console.log("\n⏳ Waiting for confirmation...");
    const receipt = await tx.wait();
    console.log(`✅ Confirmed in block ${receipt.blockNumber}`);

    if (receipt.status === 1) {
      console.log("\n🎉 TRADE EXECUTED SUCCESSFULLY!");
    } else {
      console.log("\n❌ Transaction failed");
    }

  } catch (err) {
    console.error(`\n❌ FAILED: ${err.message}`);
    if (err.code === "INSUFFICIENT_FUNDS") {
      console.log("\n💡 Need more ETH for gas + execution fee");
    }
  }
}

main().catch(console.error);
