const { generatePrivateKey, privateKeyToAccount } = require("viem/accounts");
const fs = require("fs");
const path = require("path");

// Generate new private key
const privateKey = generatePrivateKey();
const account = privateKeyToAccount(privateKey);

console.log("⚡ Wallet Generated");
console.log("===================");
console.log(`Address: ${account.address}`);
console.log(`Private Key: ${privateKey}`);
console.log("");
console.log("⚠️  SAVE THIS PRIVATE KEY SECURELY");
console.log("If you lose it, the funds are gone forever.");

// Save to .env file
const envContent = `# Bond Trader Agent Wallet - Arbitrum
PRIVATE_KEY=${privateKey}
AGENT_WALLET=${account.address}
CHAIN_ID=42161
RPC_URL=https://arb1.arbitrum.io/rpc

# GMX Settings
UI_FEE_RECEIVER=0x0BB01f24BD2Ce7aF8C988691d85aC8697f4d577c
`;

const envPath = path.join(__dirname, ".env");
fs.writeFileSync(envPath, envContent);
console.log(`\n✅ Saved to ${envPath}`);
console.log("\n📋 NEXT STEPS:");
console.log("1. Fund this address with ETH for gas (Arbitrum network)");
console.log("2. Fund with USDC or WETH for trading collateral");
console.log("3. Never commit .env to git - add it to .gitignore");
