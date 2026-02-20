# Zylla - System Architecture

## Overview

Zylla is a complete full-stack system for wrapping Remilia collection NFTs into jar NFTs and bridging them across L2 networks. The system consists of smart contracts, a backend API, and a React frontend.

## System Components

### 1. Smart Contracts (Solidity)

**Location**: `contracts/contracts/`

#### SnapshotRegistry.sol
- Manages snapshots of Remilia collections
- Tracks eligible token IDs for wrapping
- Functions:
  - `createSnapshot()` - Create snapshot for a collection
  - `isEligible()` - Check if token is eligible
  - `updateSnapshot()` - Update eligibility

#### WrapperNFT.sol
- ERC-721 wrapper contract for wrapped NFTs
- 1:1 mapping with original collection
- Stores original collection + token ID mapping
- Functions:
  - `wrapNFT()` - Wrap single NFT
  - `batchWrapNFT()` - Wrap multiple NFTs
  - `getOriginalToken()` - Get original token info

#### WrapperFactory.sol
- Factory contract to deploy wrapper collections
- One wrapper per original collection
- Functions:
  - `createWrapper()` - Deploy wrapper for collection

#### BridgeRegistry.sol
- Manages bridging to L2 networks
- Tracks bridged collections per chain
- Stores chain colors for jar tops
- Functions:
  - `markAsBridged()` - Mark NFT as bridged
  - `getBridgedCollection()` - Get bridged collection address
  - `getChainColor()` - Get chain color

### 2. Backend API (Node.js + Express)

**Location**: `backend/`

#### server.js
- Express server for metadata/image processing
- Endpoints:
  - `POST /api/wrap` - Process NFT wrapping
  - `GET /api/chains` - Get supported chains
  - `GET /api/health` - Health check

#### Features:
- Fetches NFT metadata from IPFS/HTTP
- Fetches NFT images
- Calls Python script to wrap images in jars
- Modifies metadata (adds "(wrapped)" to title)
- Generates chain-colored jar tops

### 3. Frontend (React + Vite)

**Location**: `frontend/src/`

#### Pages:
- `Home.jsx` - Landing page with overview
- `Wrap.jsx` - Wrap NFT interface
- `Bridge.jsx` - Bridge NFT interface

#### Components:
- `Layout.jsx` - Main layout with navigation
- `WalletButton.jsx` - MetaMask wallet connection
- `NFTGrid.jsx` - NFT selection grid
- `ChainSelector.jsx` - L2 chain selection

#### Features:
- MetaMask wallet connection
- NFT loading from collections
- Eligibility checking
- Batch NFT selection
- Wrap functionality UI
- Bridge functionality UI
- Chain selection with colors

### 4. Image Processing (Python)

**Location**: `jar.py`

#### Functions:
- `blur_sides()` - Blur edges of image for cylinder effect
- `save_cylinder_textured_image()` - Render 3D jar with NFT inside
- `generate_jar_top_overlay()` - Generate colored jar top based on chain
- `process_images()` - Batch process multiple images

#### Libraries:
- OpenCV - Image processing
- Matplotlib - 3D rendering
- PIL/Pillow - Image compositing
- NumPy - Numerical operations

## Data Flow

### Wrapping Flow

```
User Action
  ↓
Frontend: Connect Wallet → Load NFTs → Select Eligible NFTs
  ↓
Frontend: Call wrapNFT() on WrapperNFT contract
  ↓
Smart Contract: Mint wrapped NFT (1:1 mapping)
  ↓
Backend: POST /api/wrap
  ├─ Fetch original metadata
  ├─ Fetch original image
  ├─ Call Python script (jar.py) with chain color
  │   └─ Wrap image in 3D jar with colored top
  ├─ Modify metadata (add "(wrapped)")
  └─ Return wrapped metadata + image
  ↓
Frontend: Update UI with wrapped NFT
```

### Bridging Flow

```
User Action
  ↓
Frontend: Load Wrapped NFTs → Select NFTs → Select Chain
  ↓
Frontend: Call bridge functions on contracts
  ↓
Smart Contract: Lock/burn on source, mint on destination
  ↓
BridgeRegistry: Mark as bridged + record chain
  ↓
Backend: Process with chain color (if new metadata needed)
  ↓
Frontend: Update UI with bridged NFT
```

## Configuration

### Chain Colors

Defined in:
- `backend/server.js` - Backend chain colors
- `frontend/src/config.js` - Frontend chain config
- `contracts/contracts/BridgeRegistry.sol` - On-chain colors

**Default Colors:**
- Ethereum (1): Blue (0x627EEA)
- Optimism (10): Red (0xFF0420)
- Arbitrum (42161): Blue (0x28A0F0)
- Base (8453): Blue/Teal (0x0052FF)
- Polygon (137): Purple (0x8247E5)
- zkSync (324): Blue (0x4E529A)
- Scroll (534352): Yellow/Blue (0xFFE66D)

## Deployment

### Smart Contracts

1. Deploy `SnapshotRegistry`
2. Deploy `WrapperFactory` (linked to SnapshotRegistry)
3. Deploy `BridgeRegistry`
4. Save addresses to `contracts/deployments/[network].json`

### Backend

1. Install Node.js dependencies
2. Install Python dependencies
3. Set environment variables (PORT, etc.)
4. Start server: `npm start`

### Frontend

1. Install dependencies
2. Copy `.env.example` to `.env`
3. Update contract addresses in `.env`
4. Build: `npm run build`
5. Dev server: `npm run dev`

## Environment Variables

### Contracts
- `MAINNET_RPC_URL`
- `PRIVATE_KEY`
- `ETHERSCAN_API_KEY`

### Frontend
- `VITE_SNAPSHOT_REGISTRY_ADDRESS`
- `VITE_WRAPPER_FACTORY_ADDRESS`
- `VITE_BRIDGE_REGISTRY_ADDRESS`
- `VITE_BACKEND_URL`

### Backend
- `PORT` (default: 3001)

## File Structure

```
Zylla/
├── contracts/
│   ├── contracts/           # Solidity contracts
│   ├── scripts/            # Deployment scripts
│   ├── test/               # Contract tests
│   ├── hardhat.config.js   # Hardhat configuration
│   └── package.json
├── backend/
│   ├── server.js           # Express server
│   ├── package.json
│   └── requirements.txt    # Python dependencies
├── frontend/
│   ├── src/
│   │   ├── pages/         # Page components
│   │   ├── components/    # Reusable components
│   │   └── config.js      # Configuration
│   ├── package.json
│   └── vite.config.js
├── jar.py                  # Image wrapping script
├── README.md
├── SETUP.md
├── PROJECT_OVERVIEW.md
└── ARCHITECTURE.md
```

## Security Considerations

1. **Smart Contracts**:
   - Use OpenZeppelin libraries
   - ReentrancyGuard on wrapping functions
   - Access control with Ownable
   - Input validation

2. **Backend**:
   - Input validation
   - Error handling
   - Timeout on external requests
   - Temporary file cleanup

3. **Frontend**:
   - Wallet connection validation
   - Transaction confirmation
   - Error handling
   - User feedback

## Future Enhancements

- [ ] IPFS integration for metadata storage
- [ ] Actual bridge contracts for L2 networks
- [ ] NFT metadata fetching from collection contracts
- [ ] Transaction status tracking
- [ ] Batch operations optimization
- [ ] Comprehensive testing suite
- [ ] Analytics dashboard
- [ ] Gas optimization

