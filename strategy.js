// Simple Momentum Strategy for ETH/USD on GMX
// Fetches market data and generates trade signals

const axios = require("axios");

const STRATEGY = {
  name: "Momentum + Funding",
  description: "Long on bullish momentum with favorable funding, short on bearish momentum with negative funding",
  timeframe: "4H",
  minConfidence: 0.6,
};

// Fetch GMX candles
async function getCandles(tokenSymbol = "ETH", period = "4h", limit = 50) {
  try {
    const url = `https://arbitrum-api.gmxinfra.io/prices/candles?tokenSymbol=${tokenSymbol}&period=${period}`;
    const response = await axios.get(url, { timeout: 10000 });
    const candles = response.data?.candles || response.data || [];
    // GMX returns candles as [timestamp, open, high, low, close] arrays
    return candles.slice(-limit).map(c => ({
      timestamp: c[0],
      open: c[1],
      high: c[2],
      low: c[3],
      close: c[4],
    }));
  } catch (err) {
    console.error("Failed to fetch candles:", err.message);
    return [];
  }
}

// Fetch funding rates
async function getFundingRates() {
  try {
    const url = "https://arbitrum-api.gmxinfra.io/markets/info";
    const response = await axios.get(url);
    const markets = response.data?.markets || [];
    const ethMarket = markets.find(m => m.indexTokenSymbol === "ETH" || m.indexTokenSymbol === "WETH");
    return {
      longFundingRate: ethMarket?.fundingRateLongs || 0,
      shortFundingRate: ethMarket?.fundingRateShorts || 0,
      openInterestLong: ethMarket?.openInterestLong || 0,
      openInterestShort: ethMarket?.openInterestShort || 0,
    };
  } catch (err) {
    console.error("Failed to fetch funding:", err.message);
    return null;
  }
}

// Calculate EMA
function calculateEMA(prices, period) {
  const k = 2 / (period + 1);
  let ema = prices[0];
  for (let i = 1; i < prices.length; i++) {
    ema = prices[i] * k + ema * (1 - k);
  }
  return ema;
}

// Calculate RSI
function calculateRSI(prices, period = 14) {
  if (prices.length < period + 1) return 50;
  
  let gains = 0;
  let losses = 0;
  
  for (let i = 1; i <= period; i++) {
    const change = prices[prices.length - i] - prices[prices.length - i - 1];
    if (change > 0) gains += change;
    else losses -= change;
  }
  
  const avgGain = gains / period;
  const avgLoss = losses / period;
  
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return 100 - (100 / (1 + rs));
}

// Main signal generator
async function generateSignal() {
  console.log("\n📈 Running Momentum Strategy...");
  
  const [candles, funding] = await Promise.all([
    getCandles("ETH", "4h", 50),
    getFundingRates(),
  ]);
  
  if (candles.length < 20) {
    return { direction: null, confidence: 0, reason: "Insufficient data" };
  }
  
  const closes = candles.map(c => c.close);
  const currentPrice = closes[closes.length - 1];
  
  // Calculate indicators
  const ema20 = calculateEMA(closes, 20);
  const ema50 = calculateEMA(closes, 50);
  const rsi = calculateRSI(closes, 14);
  
  // Trend detection
  const isUptrend = ema20 > ema50;
  const isDowntrend = ema20 < ema50;
  
  // Price vs EMA
  const aboveEma20 = currentPrice > ema20;
  const belowEma20 = currentPrice < ema20;
  
  // Funding analysis
  const fundingFavorsLongs = funding && funding.longFundingRate < funding.shortFundingRate;
  const fundingFavorsShorts = funding && funding.shortFundingRate < funding.longFundingRate;
  
  console.log(`  Price: $${currentPrice.toFixed(2)}`);
  console.log(`  EMA20: $${ema20.toFixed(2)} | EMA50: $${ema50.toFixed(2)}`);
  console.log(`  RSI: ${rsi.toFixed(1)}`);
  console.log(`  Trend: ${isUptrend ? "UP" : isDowntrend ? "DOWN" : "NEUTRAL"}`);
  if (funding) {
    console.log(`  Funding: Long ${(funding.longFundingRate * 100).toFixed(4)}% | Short ${(funding.shortFundingRate * 100).toFixed(4)}%`);
  }
  
  // Signal logic
  let signal = { direction: null, confidence: 0, reason: "" };
  
  // Long signal: uptrend + price above EMA20 + RSI not overbought + funding favorable
  if (isUptrend && aboveEma20 && rsi < 70 && (!funding || fundingFavorsLongs || funding.longFundingRate < 0.0001)) {
    signal = {
      direction: "LONG",
      confidence: 0.75,
      reason: `Uptrend confirmed, RSI ${rsi.toFixed(1)}, momentum positive`,
    };
  }
  // Short signal: downtrend + price below EMA20 + RSI not oversold + funding favorable
  else if (isDowntrend && belowEma20 && rsi > 30 && (!funding || fundingFavorsShorts)) {
    signal = {
      direction: "SHORT",
      confidence: 0.70,
      reason: `Downtrend confirmed, RSI ${rsi.toFixed(1)}, momentum negative`,
    };
  }
  else {
    signal = {
      direction: null,
      confidence: 0,
      reason: `No clear setup. Trend: ${isUptrend ? "up" : isDowntrend ? "down" : "neutral"}, RSI: ${rsi.toFixed(1)}`,
    };
  }
  
  console.log(`  Signal: ${signal.direction || "NONE"} (confidence: ${(signal.confidence * 100).toFixed(0)}%)`);
  
  return signal;
}

module.exports = {
  STRATEGY,
  generateSignal,
  getCandles,
  getFundingRates,
};
