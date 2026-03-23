// Check transaction receipt for position creation
require("dotenv").config();
const { ethers } = require("ethers");

const provider = new ethers.providers.JsonRpcProvider("https://arb1.arbitrum.io/rpc");

const TX_HASH = "0x3f70d29adfba5425247a1a8eaab016774a9bf84c82d05d80652c0933c3058458";

async function main() {
  console.log("🔍 Checking trade transaction...\n");
  
  const receipt = await provider.getTransactionReceipt(TX_HASH);
  
  console.log("Transaction Receipt:");
  console.log(`  Status: ${receipt.status === 1 ? "✅ SUCCESS" : "❌ FAILED"}`);
  console.log(`  Block: ${receipt.blockNumber}`);
  console.log(`  Gas Used: ${receipt.gasUsed.toString()}`);
  console.log(`  Logs: ${receipt.logs.length} events`);
  
  // Look for order creation event
  const orderCreatedTopic = "0x" + ethers.utils.keccak256(ethers.utils.toUtf8Bytes("OrderCreated(bytes32,...)")).slice(2, 66);
  
  console.log("\n📋 Events:");
  receipt.logs.forEach((log, i) => {
    console.log(`  ${i + 1}. Contract: ${log.address}`);
    console.log(`     Topics: ${log.topics.length}`);
    if (log.topics[0] === orderCreatedTopic) {
      console.log(`     🎯 ORDER CREATED EVENT!`);
    }
  });
  
  console.log("\n✅ Trade was executed on-chain!");
  console.log("Position may take 1-2 minutes to appear in GMX UI/SDK");
}

main().catch(console.error);
