# NFT Fetching Configuration

The system supports multiple methods to fetch NFTs from collections. Configure API keys to enable NFT detection.

## Supported Methods

### 1. Alchemy API (Recommended)
**Best for:** NFT metadata, reliable, fast

**Setup:**
1. Get API key from: https://www.alchemy.com/
2. Add to `backend/.env`:
   ```env
   ALCHEMY_API_KEY=your_alchemy_api_key_here
   ALCHEMY_RPC_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY
   ```

**Pros:**
- Fast and reliable
- Great for NFT metadata
- Free tier available
- Supports multiple chains

### 2. Etherscan API
**Best for:** Fallback option, transaction history

**Setup:**
1. Get API key from: https://etherscan.io/apis
2. Add to `backend/.env`:
   ```env
   ETHERSCAN_API_KEY=your_etherscan_api_key_here
   ```

**Pros:**
- Free tier available
- Good for transaction history
- Works with Etherscan-compatible networks

**Cons:**
- Rate limits on free tier
- Slower than Alchemy
- Limited NFT-specific features

### 3. Direct Contract Calls
**Best for:** Real-time, no API limits (but needs RPC)

**Setup:**
1. Get RPC URL (from Alchemy, Infura, etc.)
2. Add to `backend/.env`:
   ```env
   MAINNET_RPC_URL=https://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY
   ```

**Pros:**
- No API rate limits
- Real-time data
- Direct blockchain access

**Cons:**
- Requires RPC endpoint (often needs API key anyway)
- Slower for large collections
- Requires ERC-721Enumerable standard

## How It Works

The system tries methods in this order:
1. **Alchemy API** (if configured)
2. **Direct Contract Calls** (if provider available)
3. **Etherscan API** (fallback)

The first successful method is used.

## Configuration Steps

1. **Choose your method(s):**
   - Recommended: Alchemy API (best for NFTs)
   - Alternative: Etherscan API
   - Advanced: Direct contract calls

2. **Get API keys:**
   - Alchemy: https://www.alchemy.com/ → Create App → Copy API Key
   - Etherscan: https://etherscan.io/register → API-KEYs → Create

3. **Configure backend:**
   ```bash
   cd backend
   cp .env.example .env
   # Edit .env with your API keys
   ```

4. **Restart backend:**
   ```bash
   npm start
   ```

## API Endpoints

### Fetch NFTs
```
GET /api/nfts/:collectionAddress/:ownerAddress?network=mainnet
```

**Example:**
```
GET /api/nfts/0x5af0d9827e0c53e4799bb226655a1de152a425a5/0x1234...abcd?network=mainnet
```

**Response:**
```json
[
  {
    "tokenId": 123,
    "collection": "0x5af0d9827e0c53e4799bb226655a1de152a425a5",
    "owner": "0x1234...abcd",
    "name": "Milady #123",
    "image": "https://ipfs.io/ipfs/...",
    "metadata": { ... }
  }
]
```

## Testing

Once configured, test by:
1. Opening Wrap page in frontend
2. Entering a collection address
3. Clicking "Load NFTs"
4. NFTs should load from your connected wallet

## Troubleshooting

### "No NFT fetching method available"
- **Fix:** Configure at least one API key in `backend/.env`
- Check that `.env` file exists and has correct keys

### "Rate limit exceeded"
- **Fix:** Upgrade API plan or add more API keys
- Or use direct contract calls (requires RPC)

### NFTs not loading
- **Check:** Collection address is correct
- **Check:** Wallet address owns NFTs from that collection
- **Check:** API keys are valid
- **Check:** Network matches (mainnet vs testnet)

### Slow loading
- **Fix:** Use Alchemy API (fastest for NFTs)
- Or add more API keys for parallel requests

## Free Tier Limits

- **Alchemy:** 300M compute units/month (free tier)
- **Etherscan:** 5 calls/second, 100K calls/day (free tier)
- **Direct RPC:** Varies by provider

For production, consider upgrading API plans or using multiple keys.

