// Bond Trader - GMX V2 Trading Agent
// Risk-first autonomous trading for The Synthesis Hackathon

require("dotenv").config();
const { GmxSdk } = require("@gmx-io/sdk");
const { createWalletClient, createPublicClient, http, erc20Abi } = require("viem");
const { privateKeyToAccount } = require("viem/accounts");
const { arbitrum } = require("viem/chains");
const { generateSignal } = require("./strategy");

// ============ CONFIG ============
const CONFIG = {
  MAX_LEVERAGE: 20, // Hard cap from skill
  PREFERRED_LEVERAGE: 5, // Default for most trades
  MAX_POSITION_SIZE_PCT: 20, // Max 20% of capital per position
  MAX_DRAWDOWN_PCT: 20, // Stop trading if down 20%
  STOP_LOSS_PCT: 2.5, // Default stop distance
  TAKE_PROFIT_PCT: 6, // Default target
  MIN_COLLATERAL_USD: 40, // Minimum position size
};

// ============ SETUP ============
const account = privateKeyToAccount(process.env.PRIVATE_KEY);
const walletClient = createWalletClient({
  account,
  chain: arbitrum,
  transport: http(process.env.RPC_URL || "https://arb1.arbitrum.io/rpc"),
});

const publicClient = createPublicClient({
  chain: arbitrum,
  transport: http(process.env.RPC_URL || "https://arb1.arbitrum.io/rpc"),
});

const sdk = new GmxSdk({
  chainId: 42161,
  rpcUrl: process.env.RPC_URL || "https://arb1.arbitrum.io/rpc",
  oracleUrl: "https://arbitrum-api.gmxinfra.io",
  subsquidUrl: "https://gmx.squids.live/gmx-synthetics-arbitrum:prod/api/graphql",
  account: account.address,
  walletClient,
  settings: {
    uiFeeReceiverAccount: "0x0BB01f24BD2Ce7aF8C988691d85aC8697f4d577c",
  },
});

const TOKENS = {
  USDC: "0xaf88d065e77c8cC2239327C5EDb3A432268e5831",
  WETH: "0x82aF49447D8a07e3bd95BD0d56f35241523fBab1",
};

// ============ UTILITIES ============
function formatUsd(value, decimals = 30) {
  return (Number(value) / 10 ** decimals).toFixed(2);
}

function calculatePositionSize(capitalUsd, riskPct, stopDistancePct) {
  // Position size = (Capital × Risk%) / Stop Distance
  // Risk $50 on $1000 capital with 2.5% stop = $2000 position
  const riskAmount = capitalUsd * (riskPct / 100);
  const positionSize = riskAmount / (stopDistancePct / 100);
  return Math.min(positionSize, capitalUsd * (CONFIG.MAX_POSITION_SIZE_PCT / 100));
}

// ============ MARKET DATA ============
async function getMarketData() {
  console.log("⚡ Fetching market data...");
  const { marketsInfoData, tokensData } = await sdk.markets.getMarketsInfo();
  
  // Find ETH/USD perpetual market
  const ethMarket = Object.values(marketsInfoData).find(
    (m) => tokensData[m.indexTokenAddress]?.symbol === "WETH" && !m.isSpotOnly
  );
  
  if (!ethMarket) {
    throw new Error("ETH/USD market not found");
  }
  
  const ethPrice = tokensData[ethMarket.indexTokenAddress]?.prices?.minPrice;
  
  return {
    ethMarket,
    marketAddress: ethMarket.marketTokenAddress,
    longToken: ethMarket.longTokenAddress,
    shortToken: ethMarket.shortTokenAddress,
    ethPrice: formatUsd(ethPrice),
    tokensData,
    marketsInfoData,
  };
}

async function getBalances() {
  const ethBalance = await publicClient.getBalance({ address: account.address });
  const usdcBalance = await publicClient.readContract({
    address: TOKENS.USDC,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [account.address],
  });
  const wethBalance = await publicClient.readContract({
    address: TOKENS.WETH,
    abi: erc20Abi,
    functionName: "balanceOf",
    args: [account.address],
  });
  
  return {
    eth: Number(ethBalance) / 1e18,
    usdc: Number(usdcBalance) / 1e6,
    weth: Number(wethBalance) / 1e18,
    totalUsd: Number(usdcBalance) / 1e6, // Simplified - ignoring WETH value for now
  };
}

async function getPositions(marketsInfoData, tokensData) {
  const positionsInfo = await sdk.positions.getPositionsInfo({
    marketsInfoData,
    tokensData,
    showPnlInLeverage: false,
  });
  return Object.values(positionsInfo);
}

// ============ TRADE EXECUTION ============
async function openLong(params) {
  const { marketAddress, usdcAddress, wethAddress, payAmount, leverage } = params;
  
  console.log(`\n🚀 OPENING LONG`);
  console.log(`Market: ETH/USD`);
  console.log(`Collateral: ${(Number(payAmount) / 1e6).toFixed(2)} USDC`);
  console.log(`Leverage: ${Number(leverage) / 10000}x`);
  
  try {
    const tx = await sdk.orders.long({
      marketAddress,
      payTokenAddress: usdcAddress,
      collateralTokenAddress: wethAddress,
      payAmount,
      leverage,
      allowedSlippageBps: 100, // 1%
      skipSimulation: true,
    });
    console.log(`✅ Long opened: ${tx}`);
    return tx;
  } catch (err) {
    console.error(`❌ Failed to open long: ${err.message}`);
    throw err;
  }
}

async function openShort(params) {
  const { marketAddress, usdcAddress, payAmount, leverage } = params;

  console.log(`\n🔻 OPENING SHORT`);
  console.log(`Market: ETH/USD`);
  console.log(`Collateral: ${(Number(payAmount) / 1e6).toFixed(2)} USDC`);
  console.log(`Leverage: ${Number(leverage) / 10000}x`);

  try {
    // FIXED: Use correct parameter structure matching SDK expectations
    const tx = await sdk.orders.short({
      marketAddress,
      payTokenAddress: usdcAddress,
      collateralTokenAddress: usdcAddress, // ✅ FIXED: Must use USDC, not shortTokenAddress
      payAmount,
      leverage,
      allowedSlippageBps: 100,
      skipSimulation: true,
    });
    console.log(`✅ Short opened: ${tx}`);
    return tx;
  } catch (err) {
    console.error(`❌ Failed to open short: ${err.message}`);
    throw err;
  }
}

// ============ STRATEGY ============
async function evaluateTradeSignal(marketData, balances, positions) {
  const { ethPrice } = marketData;
  
  console.log(`\n📊 PORTFOLIO`);
  console.log(`ETH Price: $${ethPrice}`);
  console.log(`Open Positions: ${positions.length}`);
  console.log(`Available USDC: $${balances.usdc.toFixed(2)}`);
  
  if (positions.length > 0) {
    console.log("⏸️  Already in position. No new trades.");
    return null;
  }
  
  if (balances.usdc < CONFIG.MIN_COLLATERAL_USD) {
    console.log(`❌ Insufficient collateral: $${balances.usdc.toFixed(2)} USDC`);
    return null;
  }
  
  // Use real strategy signal
  const signal = await generateSignal();
  
  if (signal.direction && signal.confidence >= 0.6) {
    return signal;
  }
  
  return { direction: null, reason: signal.reason };
}

// ============ MAIN ============
async function main() {
  console.log("⚡ Bond Trader Agent Starting...");
  console.log(`Wallet: ${account.address}`);
  console.log("==============================");
  
  try {
    // 1. Check balances
    const balances = await getBalances();
    console.log(`\n💰 BALANCES`);
    console.log(`ETH:  ${balances.eth.toFixed(6)}`);
    console.log(`USDC: ${balances.usdc.toFixed(2)}`);
    console.log(`WETH: ${balances.weth.toFixed(6)}`);
    
    if (balances.usdc < CONFIG.MIN_COLLATERAL_USD) {
      console.log(`\n❌ Insufficient USDC for trading. Need at least $${CONFIG.MIN_COLLATERAL_USD}.`);
      return;
    }
    
    // 2. Get market data
    const marketData = await getMarketData();
    
    // 3. Check existing positions
    const positions = await getPositions(marketData.marketsInfoData, marketData.tokensData);
    
    if (positions.length > 0) {
      console.log(`\n📋 OPEN POSITIONS`);
      positions.forEach((p, i) => {
        const pnl = p.pnl ? formatUsd(p.pnl) : "0";
        console.log(`  ${i + 1}. ${p.isLong ? "LONG" : "SHORT"} ${p.marketInfo.name} - Size: $${formatUsd(p.sizeInUsd)}, PnL: $${pnl}`);
      });
    }
    
    // 4. Evaluate trade signal
    const signal = await evaluateTradeSignal(marketData, balances, positions);
    
    if (signal && signal.direction) {
      console.log(`\n🎯 SIGNAL: ${signal.direction} (${signal.reason})`);
      
      // Calculate position size
      const positionSizeUsd = calculatePositionSize(balances.totalUsd, 2, CONFIG.STOP_LOSS_PCT);
      const collateralAmount = Math.floor(positionSizeUsd / CONFIG.PREFERRED_LEVERAGE * 1e6);
      const leverageBps = CONFIG.PREFERRED_LEVERAGE * 10000;
      
      if (signal.direction === "LONG") {
        await openLong({
          marketAddress: marketData.marketAddress,
          usdcAddress: TOKENS.USDC,
          wethAddress: marketData.longToken,
          payAmount: BigInt(collateralAmount),
          leverage: BigInt(leverageBps),
        });
      } else if (signal.direction === "SHORT") {
        await openShort({
          marketAddress: marketData.marketAddress,
          usdcAddress: TOKENS.USDC,
          payAmount: BigInt(collateralAmount),
          leverage: BigInt(leverageBps),
        });
      }
    }
    
    console.log("\n✅ Cycle complete.");
    
  } catch (err) {
    console.error(`\n❌ Error: ${err.message}`);
    console.error(err.stack);
  }
}

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = {
  sdk,
  account,
  CONFIG,
  getBalances,
  getMarketData,
  getPositions,
  openLong,
  openShort,
};
