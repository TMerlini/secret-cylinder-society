# Zylla - NFT Wrapping & Bridging Platform

A platform for wrapping Remilia collection NFTs into jar NFTs and bridging them across L2 networks.

## Features

- **Snapshot System**: Create snapshots of Remilia collections to establish eligible NFTs
- **NFT Wrapping**: Wrap eligible NFTs on Ethereum mainnet into jar NFTs with modified metadata
- **Cross-Chain Bridging**: Bridge wrapped jar NFTs to major L2 networks with chain-specific colored jar tops
- **1:1 Collections**: Each wrapped/bridged collection maintains 1:1 mapping with originals

## Architecture

```
├── contracts/        # Smart contracts (Solidity)
├── frontend/         # React frontend application
├── backend/          # Node.js backend for metadata/image processing
└── jar.py           # Image wrapping script (enhanced with chain colors)
```

## Supported L2 Chains

- Optimism (Red/Orange jar tops)
- Arbitrum (Blue jar tops)
- Base (Blue/Teal jar tops)
- Polygon (Purple jar tops)
- zkSync (Blue jar tops)
- Scroll (Purple/Blue jar tops)

## Getting Started

### Prerequisites

Before installing dependencies, you need:
- **Node.js 18+** and npm - [Download here](https://nodejs.org/)
- **Python 3.8+** with pip - [Download here](https://www.python.org/downloads/)
  - **Important**: Check "Add Python to PATH" during installation

See [INSTALL.md](./INSTALL.md) for detailed installation instructions.

### Quick Start

1. **Install Dependencies** (see [INSTALL.md](./INSTALL.md))

2. **Deploy Contracts** (REQUIRED before using the app):
   - See [QUICK_START.md](./QUICK_START.md) for fastest setup
   - Or [DEPLOYMENT.md](./DEPLOYMENT.md) for detailed deployment guide
   - **Local testing**: `npm run deploy:local:update` (easiest)
   - **Mainnet**: `npm run deploy:mainnet:update`

3. **Start Backend**: `cd backend && npm start`

4. **Start Frontend**: `cd frontend && npm run dev`

5. **Open**: http://localhost:3000

⚠️ **Important**: Contracts must be deployed before the app functions will work!

### Quick Start

1. Install dependencies for all modules:
   ```bash
   cd contracts && npm install
   cd ../backend && npm install && pip install -r requirements.txt
   cd ../frontend && npm install
   ```

2. Deploy contracts (see `contracts/scripts/deploy.js`)

3. Start backend: `cd backend && npm start`

4. Start frontend: `cd frontend && npm run dev`

## Tech Stack

- **Smart Contracts**: Solidity, Hardhat, OpenZeppelin
- **Frontend**: React, Vite, Ethers.js
- **Backend**: Node.js, Express
- **Image Processing**: Python, OpenCV, Matplotlib, PIL

## Architecture Overview

### Smart Contracts

- **SnapshotRegistry**: Manages eligibility snapshots of Remilia collections
- **WrapperNFT**: ERC-721 wrapper contract (1:1 with original collection)
- **WrapperFactory**: Factory to deploy wrapper collections
- **BridgeRegistry**: Tracks bridging across L2 networks

### Backend API

- `/api/wrap` - Process NFT wrapping (fetch metadata/image, wrap in jar, modify metadata)
- `/api/chains` - Get supported chain colors
- `/api/health` - Health check

### Frontend

- Wallet connection (MetaMask)
- NFT selection interface
- Wrap functionality
- Bridge functionality with chain selection

