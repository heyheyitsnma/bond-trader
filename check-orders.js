// Check pending orders
require("dotenv").config();
const { sdk } = require("./trader");

async function main() {
  const { marketsInfoData, tokensData } = await sdk.markets.getMarketsInfo();
  const { ordersInfoData } = await sdk.orders.getOrders({ marketsInfoData, tokensData });
  
  console.log("📋 PENDING ORDERS");
  console.log("=================");
  
  const orders = Object.values(ordersInfoData);
  if (orders.length === 0) {
    console.log("No pending orders");
  } else {
    orders.forEach((o, i) => {
      console.log(`${i + 1}. ${o.orderType} ${o.isLong ? "LONG" : "SHORT"} - Size: $${(Number(o.sizeDeltaUsd) / 1e30).toFixed(2)}`);
    });
  }
  
  // Also check trade history
  console.log("\n📊 RECENT TRADES");
  console.log("================");
  const trades = await sdk.trades.getTradeHistory({ marketsInfoData, tokensData, pageSize: 5 });
  if (trades.length === 0) {
    console.log("No recent trades");
  } else {
    trades.slice(0, 3).forEach((t, i) => {
      console.log(`${i + 1}. ${t.eventName} - ${t.marketInfo.name} - $${(Number(t.sizeDeltaUsd) / 1e30).toFixed(2)}`);
    });
  }
}

main().catch(console.error);
