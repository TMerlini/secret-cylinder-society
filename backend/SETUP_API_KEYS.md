# Setting Up API Keys

## Quick Setup for Etherscan API

1. **Navigate to backend directory:**
   ```powershell
   cd backend
   ```

2. **Create .env file** (if it doesn't exist):
   ```powershell
   # Check if .env exists
   # If not, create it manually or copy from .env.example
   ```

3. **Add your Etherscan API key:**
   Open `.env` file and add:
   ```env
   ETHERSCAN_API_KEY=VI9U5XERZ1TK3CVEMWA3P9MCGBBRV38MCG
   PORT=3001
   ```

4. **Restart backend server:**
   ```powershell
   # Stop current server (Ctrl+C)
   # Then restart:
   npm start
   ```

5. **Verify it's working:**
   - Backend should start without errors
   - Check console for: `Etherscan API: ✓ Configured`
   - Try loading NFTs in the frontend

## Testing

After setup, test NFT fetching:
1. Open frontend: http://localhost:3000
2. Go to "Wrap NFT" tab
3. Select a collection (e.g., Milady: 0x5af0d9827e0c53e4799bb226655a1de152a425a5)
4. Click "Load NFTs"
5. Should fetch NFTs owned by your wallet

## Next Steps (Optional)

For better NFT fetching, consider also adding Alchemy:
1. Get Alchemy API key: https://www.alchemy.com/
2. Add to `.env`:
   ```env
   ALCHEMY_API_KEY=your_alchemy_key
   ALCHEMY_RPC_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY
   ```

Alchemy is recommended for NFTs because:
- Faster for NFT metadata
- Better NFT-specific features
- More reliable for large collections

