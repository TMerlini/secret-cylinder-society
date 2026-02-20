# Backend API

Backend service for processing NFT wrapping and bridging.

## Setup

```bash
npm install
npm start
```

## Environment Variables

Copy `.env.example` to `.env` and configure:

### Required for NFT Fetching

**At least one of these is required:**

```env
# Alchemy API (Recommended for NFTs)
ALCHEMY_API_KEY=your_alchemy_api_key
ALCHEMY_RPC_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY

# OR Etherscan API (Alternative)
ETHERSCAN_API_KEY=your_etherscan_api_key

# OR Direct RPC (Advanced)
MAINNET_RPC_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY
```

### Optional

```env
PORT=3001
SNAPSHOT_REGISTRY_ADDRESS=
WRAPPER_FACTORY_ADDRESS=
BRIDGE_REGISTRY_ADDRESS=
```

## API Endpoints

- `POST /api/wrap` - Process NFT wrapping (metadata + image)
- `GET /api/chains` - Get supported chain colors
- `GET /api/health` - Health check
- `GET /api/nfts/:collection/:owner` - Fetch NFTs owned by address in collection
- `POST /api/deploy` - Deploy contracts (requires Hardhat)
- `GET /api/deployments` - Get deployed contract addresses

## Getting API Keys

### Alchemy (Recommended)
1. Go to https://www.alchemy.com/
2. Sign up / Log in
3. Create a new app
4. Copy API key
5. Add to `.env`: `ALCHEMY_API_KEY=your_key`

### Etherscan (Alternative)
1. Go to https://etherscan.io/register
2. Sign up
3. Go to API-KEYs section
4. Create API key
5. Add to `.env`: `ETHERSCAN_API_KEY=your_key`

## NFT Fetching

The backend automatically tries multiple methods:
1. **Alchemy API** (if configured) - Best for NFTs
2. **Direct Contract Calls** (if RPC available) - Real-time
3. **Etherscan API** (fallback) - Transaction history

See [NFT_FETCHING.md](../NFT_FETCHING.md) for detailed configuration.
