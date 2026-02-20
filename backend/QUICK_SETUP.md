# Quick Setup - Etherscan API Configured ✅

Your Etherscan API key has been added to `backend/.env`:

```
ETHERSCAN_API_KEY=VI9U5XERZ1TK3CVEMWA3P9MCGBBRV38MCG
PORT=3001
```

## Next Steps

1. **Restart the backend server** to load the API key:
   ```powershell
   cd backend
   # Stop current server (Ctrl+C if running)
   npm start
   ```

2. **Verify it's working:**
   - Check console output for: `Etherscan API: ✓ Configured`
   - The backend should start successfully

3. **Test NFT fetching:**
   - Open frontend: http://localhost:3000
   - Go to "Wrap NFT" tab
   - Select a collection (e.g., Milady)
   - Click "Load NFTs"
   - Should now fetch your NFTs from Etherscan!

## What's Configured

✅ **Etherscan API** - Will use this to fetch NFT ownership
✅ **Backend ready** - NFT fetching endpoint available at `/api/nfts/:collection/:owner`

## Testing

Try fetching NFTs for a collection:
- Collection: `0x5af0d9827e0c53e4799bb226655a1de152a425a5` (Milady)
- Your wallet address (connected in MetaMask)

The backend will:
1. Query Etherscan for NFT transfers
2. Calculate current ownership
3. Return list of NFTs you own

## Optional: Add Alchemy API

For better NFT fetching (recommended), also add Alchemy:
1. Get key from: https://www.alchemy.com/
2. Add to `.env`:
   ```env
   ALCHEMY_API_KEY=your_key
   ALCHEMY_RPC_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY
   ```

Alchemy is faster and better for NFT metadata, but Etherscan works too!

