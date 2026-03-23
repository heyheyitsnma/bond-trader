// Open SHORT position with small collateral
require("dotenv").config();
const { ethers } = require("ethers");

const PRIVATE_KEY = process.env.PRIVATE_KEY;
const provider = new ethers.providers.JsonRpcProvider("https://arb1.arbitrum.io/rpc");
const wallet = new ethers.Wallet(PRIVATE_KEY, provider);

const USDC = "0xaf88d065e77c8cC2239327C5EDb3A432268e5831";
const ETH_MARKET = "0x70d95587d40A2caf56bd97485aB3Eec10Bee6336";
const ORDER_VAULT = "0x31ef83a530fde1b38ee9a18093a333d8bbbc40d5";
const EXCHANGE_ROUTER = "0x7452c558d45f8afc8c83dae63c2f91b1c6f5e1f8";
const UI_FEE_RECEIVER = "0x0BB01f24BD2Ce7aF8C988691d85aC8697f4d577c";

const ERC20_ABI = [
  "function approve(address spender, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
];

const EXCHANGE_ROUTER_ABI = [
  "function multicall(bytes[] calldata data) payable",
  "function sendTokens(address token, address receiver, uint256 amount)",
  "function createOrder(tuple(address receiver, address cancellationReceiver, address uiFeeReceiver, address market, address initialCollateralToken, address[] swapPath, uint256 sizeDeltaUsd, uint256 initialCollateralDeltaAmount, uint256 triggerPrice, uint256 acceptablePrice, uint256 executionFee, uint256 callbackGasLimit, uint256 minOutputAmount, uint8 orderType, uint8 decreasePositionSwapType, bool isLong, bool shouldUnwrapNativeToken) params)",
];

async function main() {
  console.log("⚡ Opening SHORT - $3 USDC");
  
  const usdcContract = new ethers.Contract(USDC, ERC20_ABI, provider);
  const balance = await usdcContract.balanceOf(wallet.address);
  console.log(`USDC Balance: ${ethers.utils.formatUnits(balance, 6)}`);

  const collateralAmount = ethers.utils.parseUnits("3", 6); // $3 USDC
  const sizeDeltaUsd = ethers.utils.parseUnits("15", 30); // $15 position (5x)
  const executionFee = ethers.utils.parseEther("0.0015");

  const routerContract = new ethers.Contract(EXCHANGE_ROUTER, EXCHANGE_ROUTER_ABI, wallet);

  const sendTokensData = routerContract.interface.encodeFunctionData("sendTokens", [
    USDC, ORDER_VAULT, collateralAmount,
  ]);

  const orderParams = {
    receiver: wallet.address,
    cancellationReceiver: wallet.address,
    uiFeeReceiver: UI_FEE_RECEIVER,
    market: ETH_MARKET,
    initialCollateralToken: USDC,
    swapPath: [],
    sizeDeltaUsd: sizeDeltaUsd,
    initialCollateralDeltaAmount: collateralAmount,
    triggerPrice: 0,
    acceptablePrice: ethers.utils.parseUnits("2500", 30),
    executionFee: executionFee,
    callbackGasLimit: 0,
    minOutputAmount: 0,
    orderType: 0,
    decreasePositionSwapType: 0,
    isLong: false, // SHORT
    shouldUnwrapNativeToken: false,
  };

  const createOrderData = routerContract.interface.encodeFunctionData("createOrder", [orderParams]);

  console.log(`Collateral: $3 USDC | Size: $15 (5x) | SHORT`);
  
  const tx = await routerContract.multicall([sendTokensData, createOrderData], {
    value: executionFee,
    gasLimit: 3000000,
  });

  console.log(`✅ Tx: ${tx.hash}`);
  console.log(`Track: https://arbiscan.io/tx/${tx.hash}`);
  
  await tx.wait();
  console.log("✅ Confirmed!");
}

main().catch(console.error);
