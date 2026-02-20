# Zylla - Setup Guide

Complete setup guide for the NFT wrapping and bridging platform.

## Prerequisites

- Node.js 18+ and npm
- Python 3.8+ with pip
- Hardhat for smart contract development
- MetaMask browser extension
- Git

## Installation

### 1. Install Contract Dependencies

```bash
cd contracts
npm install
```

### 2. Install Backend Dependencies

```bash
cd backend
npm install

# Install Python dependencies
pip install -r requirements.txt
```

### 3. Install Frontend Dependencies

```bash
cd frontend
npm install
```

## Configuration

### Contracts

1. Copy `.env.example` to `.env` in the `contracts/` directory
2. Fill in your RPC URLs and private key (for deployment)

```bash
cd contracts
cp .env.example .env
# Edit .env with your values
```

### Backend

The backend uses default port 3001. You can change it by setting the `PORT` environment variable.

### Frontend

1. Copy `.env.example` to `.env` in the `frontend/` directory
2. After deploying contracts, update the contract addresses:

```bash
cd frontend
cp .env.example .env
# Edit .env with deployed contract addresses
```

## Deployment

### 1. Deploy Smart Contracts

```bash
cd contracts

# Deploy to local network (Hardhat)
npx hardhat node
# In another terminal:
npx hardhat run scripts/deploy.js --network localhost

# Deploy to mainnet (update network config first)
npx hardhat run scripts/deploy.js --network mainnet
```

The deployment script will save contract addresses to `contracts/deployments/[network].json`.

### 2. Update Frontend Config

After deployment, update `frontend/.env` with the deployed contract addresses from the deployment file.

## Running the Application

### 1. Start Backend Server

```bash
cd backend
npm start
# Or for development:
npm run dev
```

Backend runs on `http://localhost:3001` by default.

### 2. Start Frontend

```bash
cd frontend
npm run dev
```

Frontend runs on `http://localhost:3000` by default.

## Usage

1. **Connect Wallet**: Click "Connect Wallet" in the header
2. **Wrap NFT**:
   - Navigate to "Wrap NFT" page
   - Enter original collection address
   - Select eligible NFTs from your wallet
   - Click "Wrap NFT" (first wrapper pays deployment fee)
3. **Bridge NFT**:
   - Navigate to "Bridge NFT" page
   - Enter wrapped collection address
   - Select wrapped NFTs
   - Choose target L2 chain
   - Click "Bridge to [Chain]"

## Project Structure

```
Zylla/
├── contracts/          # Smart contracts (Solidity)
│   ├── contracts/      # Contract source files
│   ├── scripts/        # Deployment scripts
│   └── test/           # Contract tests
├── backend/            # Backend API (Node.js)
│   ├── server.js       # Express server
│   └── package.json
├── frontend/           # React frontend
│   ├── src/
│   │   ├── pages/      # Page components
│   │   └── components/ # Reusable components
│   └── package.json
├── jar.py              # Image wrapping script (Python)
└── README.md
```

## Troubleshooting

### Python script not found
Make sure Python is in your PATH and all dependencies are installed:
```bash
pip install opencv-python numpy matplotlib Pillow
```

### Contract deployment fails
- Check RPC URL is correct
- Ensure you have enough ETH for gas
- Verify network configuration in `hardhat.config.js`

### Backend API errors
- Check backend server is running on port 3001
- Verify Python dependencies are installed
- Check console for detailed error messages

### Frontend can't connect to backend
- Verify backend URL in `frontend/src/config.js`
- Check CORS settings in backend
- Ensure backend is running

## Next Steps

- [ ] Add comprehensive tests for smart contracts
- [ ] Set up IPFS for metadata/image storage
- [ ] Implement actual bridge contracts for L2 networks
- [ ] Add NFT metadata fetching from collection contracts
- [ ] Implement batch operations for better UX
- [ ] Add transaction history/status tracking

