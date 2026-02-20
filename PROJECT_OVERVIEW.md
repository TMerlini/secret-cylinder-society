# Zylla - Project Overview

## Concept

Zylla is a platform that allows users to:
1. **Snapshot** Remilia collection NFTs to establish eligibility
2. **Wrap** eligible NFTs into jar NFTs on Ethereum mainnet
3. **Bridge** wrapped jar NFTs to L2 networks with chain-specific colored jar tops

Each wrapped/bridged collection maintains a 1:1 mapping with the original collection.

## Workflow

### 1. Snapshot Creation

- Admin creates a snapshot of a Remilia collection
- Specific token IDs are marked as eligible for wrapping
- Snapshots are stored on-chain in `SnapshotRegistry`

### 2. NFT Wrapping

**User Flow:**
1. Connect wallet (MetaMask)
2. Enter original collection address
3. Load NFTs from their wallet in that collection
4. Select eligible NFTs (checked against snapshot)
5. Click "Wrap NFT"
6. First wrapper pays deployment fee for wrapper contract
7. NFTs are wrapped into jar NFTs with:
   - Modified metadata (title includes "(wrapped)")
   - Wrapped image (NFT inside jar using `jar.py`)
   - 1:1 token ID mapping

**Technical Flow:**
1. Frontend checks eligibility via `SnapshotRegistry`
2. User approves/transfers NFTs (or contract checks ownership)
3. `WrapperNFT` contract mints wrapped tokens
4. Backend API processes:
   - Fetches original NFT metadata
   - Fetches original NFT image
   - Wraps image in jar using Python script
   - Modifies metadata
   - Returns wrapped metadata/image
5. Metadata is updated on-chain or IPFS

### 3. NFT Bridging

**User Flow:**
1. Connect wallet
2. Enter wrapped collection address
3. Load wrapped NFTs from wallet
4. Select wrapped NFTs to bridge
5. Select target L2 chain (Optimism, Arbitrum, Base, etc.)
6. Click "Bridge"
7. NFT is bridged to selected chain with chain-colored jar top

**Technical Flow:**
1. Frontend loads wrapped NFTs from `WrapperNFT` contract
2. User selects NFTs and target chain
3. Bridge process:
   - Lock/burn NFT on source chain
   - Mint on destination chain with modified metadata
   - Update `BridgeRegistry`
4. Backend generates new image with chain-specific jar top color
5. Metadata updated with chain information

## Data Structures

### Wrapped Collection

- **Name**: w[OriginalCollection] (e.g., "wMilady")
- **Symbol**: W[ORIGINAL] (e.g., "WMILADY")
- **1:1 Mapping**: Token ID in wrapped = Token ID in original
- **Metadata**: Original metadata + "(wrapped)" in name + "Wrapped" attribute

### Bridged Collection

- **Name**: w[OriginalCollection] (same as wrapped)
- **Symbol**: W[ORIGINAL] (same as wrapped)
- **Chain**: L2 network (Optimism, Arbitrum, etc.)
- **1:1 Mapping**: Token ID in bridged = Token ID in wrapped = Token ID in original
- **Metadata**: Wrapped metadata + Chain information
- **Image**: Same jar image but with chain-colored jar top

## Chain Colors

| Chain | Chain ID | Color (Hex) | RGB |
|-------|----------|-------------|-----|
| Ethereum | 1 | 0x627EEA | Blue |
| Optimism | 10 | 0xFF0420 | Red |
| Arbitrum | 42161 | 0x28A0F0 | Blue |
| Base | 8453 | 0x0052FF | Blue/Teal |
| Polygon | 137 | 0x8247E5 | Purple |
| zkSync | 324 | 0x4E529A | Blue |
| Scroll | 534352 | 0xFFE66D | Yellow/Blue |

## Smart Contract Architecture

### SnapshotRegistry
- Manages snapshots per collection
- Tracks eligible token IDs
- Check eligibility for wrapping

### WrapperNFT
- ERC-721 contract for wrapped NFTs
- Stores mapping: wrappedTokenId => (originalCollection, originalTokenId)
- Manages wrapping fee (first wrapper pays deployment)
- Batch wrapping support

### WrapperFactory
- Deploys wrapper contracts for each original collection
- Tracks wrapper deployments
- One wrapper per original collection

### BridgeRegistry
- Registers supported L2 chains
- Tracks bridged collections per chain
- Stores chain colors for UI/metadata
- Marks NFTs as bridged

## Image Processing

### Jar Wrapping Process

1. Fetch original NFT image (from IPFS/HTTP)
2. Resize and prepare image
3. Create 3D cylinder texture from image
4. Generate chain-colored jar top overlay
5. Composite jar top overlay onto cylinder
6. Output wrapped jar image

The `jar.py` script handles the 3D wrapping:
- Uses OpenCV for image processing
- Uses Matplotlib for 3D rendering
- Uses PIL for compositing
- Generates colored jar tops based on chain

## API Endpoints

### Backend API (`/api/*`)

- `POST /api/wrap`
  - Input: `{ tokenURI, chainId, tokenId }`
  - Output: `{ metadata, image }`
  - Fetches original NFT, wraps image, modifies metadata

- `GET /api/chains`
  - Output: `{ chainId: { name, color }, ... }`
  - Returns supported chains and colors

- `GET /api/health`
  - Health check endpoint

## Frontend Routes

- `/` - Home page with overview
- `/wrap` - Wrap NFT page
- `/bridge` - Bridge NFT page

## Development Status

✅ Project structure  
✅ Smart contracts (core functionality)  
✅ Backend API (metadata/image processing)  
✅ Frontend UI (wallet connection, wrap, bridge)  
✅ Image wrapping script with chain colors  

🚧 To be implemented:
- Full bridge contract implementation (L2 deployments)
- IPFS integration for metadata storage
- NFT metadata fetching from collection contracts
- Transaction status tracking
- Batch operations optimization
- Comprehensive testing

## Next Steps

1. **Deploy contracts** to testnet/mainnet
2. **Test end-to-end** wrapping flow
3. **Implement L2 bridge contracts** for actual bridging
4. **Set up IPFS** for decentralized metadata storage
5. **Add NFT metadata fetching** from on-chain sources
6. **Implement transaction tracking** for user feedback
7. **Add comprehensive tests** for all components
8. **Optimize image processing** for production scale

