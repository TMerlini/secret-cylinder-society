# Quick Start - Deploy Contracts

## Fastest Way to Get Started

### Option 1: Deploy Locally (Recommended for Testing)

**Terminal 1 - Start Local Blockchain:**
```powershell
cd contracts
$env:PATH = "C:\Program Files\nodejs;$env:PATH"
npx hardhat node
```

**Terminal 2 - Deploy Contracts:**
```powershell
cd contracts
$env:PATH = "C:\Program Files\nodejs;$env:PATH"
npm run deploy:local:update
```

This will:
- ✅ Deploy all contracts to local network
- ✅ Automatically update frontend config
- ✅ Save addresses to `deployments/localhost.json`

**Terminal 3 - Start Frontend:**
```powershell
cd frontend
$env:PATH = "C:\Program Files\nodejs;$env:PATH"
npm run dev
```

**Terminal 4 - Start Backend:**
```powershell
cd backend
$env:PATH = "C:\Program Files\nodejs;$env:PATH"
node server.js
```

### Connect MetaMask to Local Network

1. Open MetaMask
2. Click network dropdown → "Add Network" → "Add Network Manually"
3. Enter:
   - Network Name: `Hardhat Local`
   - RPC URL: `http://127.0.0.1:8545`
   - Chain ID: `1337`
   - Currency Symbol: `ETH`
4. Import one of the test accounts from Terminal 1 (copy private key)

### Now You Can:

1. **Open**: http://localhost:3000
2. **Connect Wallet**: Click "Connect Wallet" (use imported test account)
3. **Go to Admin**: Click "Admin" tab
4. **Create Snapshot**: 
   - Enter collection address
   - Enter token IDs (e.g., "1-100")
   - Click "Create Snapshot"
5. **Create Wrapper**: 
   - Enter collection address
   - Click "Create Wrapper Collection"
6. **Wrap NFTs**: Go to "Wrap NFT" tab and wrap your NFTs!

---

## Option 2: Deploy to Testnet (Sepolia)

### 1. Get Testnet ETH
- Visit: https://sepoliafaucet.com/
- Enter your wallet address
- Wait for testnet ETH

### 2. Set Up Environment

Create `contracts/.env`:
```env
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_API_KEY
PRIVATE_KEY=your_private_key_here
```

### 3. Add Sepolia to Hardhat Config

Add to `contracts/hardhat.config.js`:
```javascript
sepolia: {
  url: process.env.SEPOLIA_RPC_URL || "",
  accounts: process.env.PRIVATE_KEY ? [process.env.PRIVATE_KEY] : [],
},
```

### 4. Deploy
```powershell
cd contracts
$env:PATH = "C:\Program Files\nodejs;$env:PATH"
npx hardhat run scripts/deploy-and-update.js --network sepolia
```

### 5. Update Frontend Config
The script will auto-update, or manually update `frontend/src/config.js` with the deployed addresses.

---

## What Gets Deployed?

1. **SnapshotRegistry** - Manages eligible NFT snapshots
2. **WrapperFactory** - Creates wrapper collections
3. **BridgeRegistry** - Manages cross-chain bridging

All contracts are linked together and ready to use!

---

## Troubleshooting

**"Port already in use"**
- Kill existing node processes: `Get-Process node | Stop-Process`

**"Cannot find module"**
- Run `npm install` in contracts directory

**"Insufficient funds"**
- Local network: Use accounts from `npx hardhat node`
- Testnet: Get more testnet ETH from faucet

**Frontend shows old addresses**
- Restart frontend dev server after deployment
- Check `frontend/src/config.js` has new addresses

