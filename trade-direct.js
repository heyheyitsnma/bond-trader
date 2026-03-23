// Direct GMX V2 contract call via ExchangeRouter multicall
require("dotenv").config();
const { createWalletClient, createPublicClient, http, encodeFunctionData } = require("viem");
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

// Contract addresses
const EXCHANGE_ROUTER = "0x7452c558d45f8afc8c83dae63c2f91b1c6f5e1f8";
const ORDER_VAULT = "0x31ef83a530fde1b38ee9a18093a333d8bbbc40d5";
const USDC = "0xaf88d065e77c8cC2239327C5EDb3A432268e5831";
const MARKET = "0x70d95587d40A2caf56bd97485aB3Eec10Bee6336";

// Build multicall data for a short position
async function buildShortOrder() {
  const collateralAmount = BigInt(20 * 1e6); // 20 USDC
  const sizeDeltaUsd = BigInt(100 * 1e30); // $100 position (5x leverage)
  const acceptablePrice = BigInt(2400 * 1e30); // Accept up to $2400
  const executionFee = BigInt(1500000000000000); // ~$3.5 in ETH
  
  // 1. Send USDC to OrderVault
  const sendTokensCall = encodeFunctionData({
    abi: [{
      name: "sendTokens",
      type: "function",
      inputs: [
        { name: "token", type: "address" },
        { name: "receiver", type: "address" },
        { name: "amount", type: "uint256" },
      ],
      outputs: [],
    }],
    args: [USDC, ORDER_VAULT, collateralAmount],
  });
  
  // 2. Create order
  const createOrderCall = encodeFunctionData({
    abi: [{
      name: "createOrder",
      type: "function",
      inputs: [
        { name: "receiver", type: "address" },
        { name: "cancellationReceiver", type: "address" },
        { name: "uiFeeReceiver", type: "address" },
        { name: "market", type: "address" },
        { name: "initialCollateralToken", type: "address" },
        { name: "swapPath", type: "address[]" },
        { name: "sizeDeltaUsd", type: "uint256" },
        { name: "initialCollateralDeltaAmount", type: "uint256" },
        { name: "triggerPrice", type: "uint256" },
        { name: "acceptablePrice", type: "uint256" },
        { name: "executionFee", type: "uint256" },
        { name: "callbackGasLimit", type: "uint256" },
        { name: "minOutputAmount", type: "uint256" },
        { name: "orderType", type: "uint8" },
        { name: "decreasePositionSwapType", type: "uint8" },
        { name: "isLong", type: "bool" },
        { name: "shouldUnwrapNativeToken", type: "bool" },
      ],
      outputs: [],
    }],
    args: [
      account.address, // receiver
      account.address, // cancellationReceiver
      "0x0BB01f24BD2Ce7aF8C988691d85aC8697f4d577c", // uiFeeReceiver
      MARKET, // market
      USDC, // initialCollateralToken
      [], // swapPath
      sizeDeltaUsd, // sizeDeltaUsd
      collateralAmount, // initialCollateralDeltaAmount
      0, // triggerPrice (market order)
      acceptablePrice, // acceptablePrice
      executionFee, // executionFee
      0, // callbackGasLimit
      0, // minOutputAmount
      0, // orderType (MarketIncrease)
      0, // decreasePositionSwapType
      false, // isLong (SHORT)
      false, // shouldUnwrapNativeToken
    ],
  });
  
  return [sendTokensCall, createOrderCall];
}

async function main() {
  console.log("⚡ Direct GMX Contract Call");
  console.log("Opening SHORT...\n");
  
  try {
    const calls = await buildShortOrder();
    
    console.log(`Multicall with ${calls.length} operations`);
    console.log(`Collateral: $20 USDC`);
    console.log(`Leverage: 5x ($100 position)`);
    console.log(`Direction: SHORT\n`);
    
    const tx = await walletClient.writeContract({
      address: EXCHANGE_ROUTER,
      abi: [{
        name: "multicall",
        type: "function",
        inputs: [{ name: "data", type: "bytes[]" }],
        outputs: [],
      }],
      functionName: "multicall",
      args: [calls],
      value: BigInt(1500000000000000), // execution fee in ETH
    });
    
    console.log(`✅ Order submitted: ${tx}`);
    console.log(`Track: https://arbiscan.io/tx/${tx}`);
    
  } catch (err) {
    console.error(`❌ Error: ${err.message}`);
  }
}

main();
