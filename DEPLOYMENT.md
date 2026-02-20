# Contract Deployment Guide

This guide walks you through deploying the Zylla smart contracts.

## Prerequisites

1. **Node.js and npm** - Already installed
2. **Hardhat** - Installed via `npm install` in contracts directory
3. **Wallet with funds** - For gas fees
4. **RPC URL** - For the network you want to deploy to

## Step 1: Set Up Environment Variables

1. Navigate to the `contracts` directory:
```powershell
cd contracts
```

2. Create a `.env` file:
```powershell
# Copy the example (if it exists) or create new
```

3. Add your configuration to `.env`:
```env
# Mainnet (or testnet RPC URL)
MAINNET_RPC_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY
# Or use public RPC: https://eth.llamarpc.com

# Your private key (NEVER share this!)
PRIVATE_KEY=your_private_key_here_without_0x_prefix

# Optional: Etherscan API key for contract verification
ETHERSCAN_API_KEY=your_etherscan_api_key
```

**⚠️ IMPORTANT:** 
- Never commit your `.env` file to git
- Never share your private key
- Use a dedicated wallet with minimal funds for deployment

## Step 2: Compile Contracts

Before deploying, compile the contracts:

```powershell
cd contracts
$env:PATH = "C:\Program Files\nodejs;$env:PATH"
npm run compile
```

This will compile all Solidity contracts and check for errors.

## Step 3: Deploy to Local Network (Testing)

For testing, deploy to a local Hardhat network:

### Terminal 1 - Start Local Network:
```powershell
cd contracts
$env:PATH = "C:\Program Files\nodejs;$env:PATH"
npx hardhat node
```

This starts a local blockchain with 20 test accounts, each with 10000 ETH.

### Terminal 2 - Deploy Contracts:
```powershell
cd contracts
$env:PATH = "C:\Program Files\nodejs;$env:PATH"
npm run deploy:local
```

The deployment script will:
1. Deploy `SnapshotRegistry`
2. Deploy `WrapperFactory` (linked to SnapshotRegistry)
3. Deploy `BridgeRegistry`
4. Save addresses to `contracts/deployments/localhost.json`

## Step 4: Deploy to Testnet (Sepolia/Goerli)

Before deploying to mainnet, test on a testnet:

1. **Get testnet ETH**:
   - Sepolia: https://sepoliafaucet.com/
   - Goerli: https://goerlifaucet.com/

2. **Add testnet network to hardhat.config.js**:
   ```javascript
   sepolia: {
     url: process.env.SEPOLIA_RPC_URL || "",
     accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
   },
   ```

3. **Add to .env**:
   ```env
   SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_API_KEY
   ```

4. **Deploy**:
   ```powershell
   npx hardhat run scripts/deploy.js --network sepolia
   ```

## Step 5: Deploy to Mainnet

⚠️ **Only deploy to mainnet when you're ready!**

1. **Double-check your `.env` file** - Make sure it's correct
2. **Test on testnet first** - Verify everything works
3. **Deploy**:
   ```powershell
   npm run deploy:mainnet
   ```

Or directly:
```powershell
npx hardhat run scripts/deploy.js --network mainnet
```

## Step 6: Update Frontend Configuration

After deployment, update the frontend with contract addresses:

1. **Check deployment file**:
   - Local: `contracts/deployments/localhost.json`
   - Mainnet: `contracts/deployments/mainnet.json`
   - Testnet: `contracts/deployments/sepolia.json`

2. **Update frontend `.env` file**:
   ```env
   VITE_SNAPSHOT_REGISTRY_ADDRESS=0x...
   VITE_WRAPPER_FACTORY_ADDRESS=0x...
   VITE_BRIDGE_REGISTRY_ADDRESS=0x...
   ```

3. **Or update `frontend/src/config.js` directly**:
   ```javascript
   export const CONFIG = {
     snapshotRegistry: '0x...', // From deployments file
     wrapperFactory: '0x...',
     bridgeRegistry: '0x...',
   };
   ```

4. **Restart frontend dev server**:
   ```powershell
   cd frontend
   npm run dev
   ```

## Deployment Output Example

After successful deployment, you'll see:

```
Deploying Zylla contracts...

1. Deploying SnapshotRegistry...
SnapshotRegistry deployed to: 0x5FbDB2315678afecb367f032d93F642f64180aa3

2. Deploying WrapperFactory...
WrapperFactory deployed to: 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512

3. Deploying BridgeRegistry...
BridgeRegistry deployed to: 0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0

=== Deployment Summary ===
SnapshotRegistry: 0x5FbDB2315678afecb367f032d93F642f64180aa3
WrapperFactory: 0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512
BridgeRegistry: 0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0

Addresses saved to deployments/localhost.json
```

## Quick Deployment Script

I'll also create a helper script to deploy and automatically update the frontend config. Check `contracts/scripts/deploy-and-update.js`.

## Troubleshooting

### "Cannot find module" errors
- Run `npm install` in the contracts directory
- Make sure all dependencies are installed

### "Insufficient funds" error
- Make sure your wallet has enough ETH for gas
- Check gas prices on the network

### "Contract already deployed" error
- The contract is already deployed at that address
- Check the deployments folder for existing addresses

### Frontend can't connect to contracts
- Verify contract addresses in frontend config match deployment
- Make sure you're on the correct network in MetaMask
- Check RPC URL is correct for the network

## Next Steps

After deployment:
1. ✅ Verify contracts on Etherscan (optional but recommended)
2. ✅ Test admin functions (create snapshot, create wrapper)
3. ✅ Test wrapping NFTs
4. ✅ Test bridging functionality

