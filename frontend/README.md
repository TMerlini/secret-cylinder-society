# Frontend

React frontend for NFT wrapping and bridging platform.

## Setup

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Environment Variables

Copy `.env.example` to `.env` and fill in contract addresses after deployment.

- `VITE_SNAPSHOT_REGISTRY_ADDRESS` - SnapshotRegistry contract address
- `VITE_WRAPPER_FACTORY_ADDRESS` - WrapperFactory contract address
- `VITE_BRIDGE_REGISTRY_ADDRESS` - BridgeRegistry contract address
- `VITE_BACKEND_URL` - Backend API URL (default: http://localhost:3001)

