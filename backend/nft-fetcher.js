import axios from 'axios';
import { ethers } from 'ethers';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

/**
 * Fetch NFTs owned by an address from a collection
 * Supports multiple methods: Etherscan API, Alchemy API, or direct contract calls
 */

const ETHERSCAN_API_KEY = process.env.ETHERSCAN_API_KEY || '';
const ALCHEMY_API_KEY = process.env.ALCHEMY_API_KEY || '';
const ALCHEMY_RPC_URL = process.env.ALCHEMY_RPC_URL || (ALCHEMY_API_KEY ? `https://eth-mainnet.g.alchemy.com/v2/${ALCHEMY_API_KEY}` : '');

/**
 * Fetch NFTs using Etherscan API
 */
async function fetchNFTsViaEtherscan(collectionAddress, ownerAddress, network = 'mainnet') {
  if (!ETHERSCAN_API_KEY) {
    throw new Error('ETHERSCAN_API_KEY not configured');
  }

  const baseURL = network === 'mainnet' 
    ? 'https://api.etherscan.io/api'
    : `https://api-${network}.etherscan.io/api`;

  try {
    console.log(`[Etherscan] Fetching NFTs for collection: ${collectionAddress}, owner: ${ownerAddress}`);
    
    // Get all transfer events for this collection
    const response = await axios.get(baseURL, {
      params: {
        module: 'account',
        action: 'tokennfttx',
        contractaddress: collectionAddress,
        address: ownerAddress,
        startblock: 0,
        endblock: 99999999,
        sort: 'asc',
        apikey: ETHERSCAN_API_KEY,
      },
      timeout: 30000,
    });

    console.log(`[Etherscan] Response status: ${response.data.status}`);
    console.log(`[Etherscan] Response message: ${response.data.message || 'None'}`);
    
    if (response.data.status !== '1') {
      const errorMsg = response.data.message || response.data.result || 'Unknown error';
      console.error(`[Etherscan] API returned error: ${errorMsg}`);
      
      // Etherscan might return "No transactions found" which is okay
      if (typeof errorMsg === 'string' && (
        errorMsg.toLowerCase().includes('no transactions') ||
        errorMsg.toLowerCase().includes('no token transfers found') ||
        errorMsg.toLowerCase().includes('no records found')
      )) {
        console.log(`[Etherscan] No transactions found - returning empty array`);
        return [];
      }
      
      // Rate limiting or invalid API key
      if (typeof errorMsg === 'string' && (
        errorMsg.toLowerCase().includes('rate limit') ||
        errorMsg.toLowerCase().includes('invalid api key') ||
        errorMsg.toLowerCase().includes('max rate limit')
      )) {
        throw new Error(`Etherscan API error: ${errorMsg}. Please check your API key or wait before retrying.`);
      }
      
      throw new Error(`Etherscan API error: ${errorMsg}`);
    }

    const transactions = response.data.result || [];
    
    if (!Array.isArray(transactions)) {
      return [];
    }
    
    // Extract unique token IDs owned by the address
    // Track balances to handle multiple transfers
    const tokenBalances = new Map(); // tokenID -> balance
    
    transactions.forEach(tx => {
      const tokenId = tx.tokenID || tx.tokenId;
      if (!tokenId) return;
      
      const currentBalance = tokenBalances.get(tokenId) || 0;
      
      // NFT received
      if (tx.to && tx.to.toLowerCase() === ownerAddress.toLowerCase()) {
        tokenBalances.set(tokenId, currentBalance + 1);
      }
      // NFT sent away
      if (tx.from && tx.from.toLowerCase() === ownerAddress.toLowerCase()) {
        tokenBalances.set(tokenId, Math.max(0, currentBalance - 1));
      }
    });

    // Return only tokens with balance > 0 (currently owned)
    const ownedTokens = [];
    for (const [tokenId, balance] of tokenBalances.entries()) {
      if (balance > 0) {
        // Handle hex token IDs
        const numericId = tokenId.startsWith('0x') 
          ? parseInt(tokenId, 16) 
          : parseInt(tokenId, 10);
        
        if (!isNaN(numericId)) {
          ownedTokens.push({
            tokenId: numericId,
            collection: collectionAddress,
            owner: ownerAddress,
          });
        }
      }
    }

    return ownedTokens;
  } catch (error) {
    console.error('Etherscan API error:', error);
    throw new Error(`Failed to fetch NFTs via Etherscan: ${error.message}`);
  }
}

/**
 * Fetch NFTs using Alchemy API
 */
async function fetchNFTsViaAlchemy(collectionAddress, ownerAddress, network = 'mainnet') {
  if (!ALCHEMY_API_KEY) {
    throw new Error('ALCHEMY_API_KEY not configured');
  }

  const chain = network === 'mainnet' ? 'eth-mainnet' : `eth-${network}`;
  const url = `https://${chain}.g.alchemy.com/v2/${ALCHEMY_API_KEY}/getNFTs`;

  try {
    console.log(`[Alchemy] Fetching NFTs for collection: ${collectionAddress}, owner: ${ownerAddress}`);
    const response = await axios.get(url, {
      params: {
        owner: ownerAddress,
        'contractAddresses[]': collectionAddress,
        withMetadata: true, // Get metadata from Alchemy
      },
      timeout: 30000,
    });

    console.log(`[Alchemy] Response received: ${response.data.ownedNfts?.length || 0} NFTs`);

    if (response.data.ownedNfts && Array.isArray(response.data.ownedNfts)) {
      return response.data.ownedNfts.map(nft => {
        // Parse token ID - handle both hex and decimal
        let tokenId;
        if (typeof nft.id?.tokenId === 'string') {
          tokenId = nft.id.tokenId.startsWith('0x') 
            ? parseInt(nft.id.tokenId, 16) 
            : parseInt(nft.id.tokenId, 10);
        } else {
          tokenId = parseInt(nft.id?.tokenId || 0);
        }
        
        // Get token URI
        const tokenUri = nft.tokenUri?.raw || nft.tokenUri?.gateway || nft.contract?.tokenUri;
        
        // Get image from metadata if available
        let image = nft.media?.[0]?.gateway 
          || nft.media?.[0]?.raw 
          || nft.metadata?.image 
          || nft.metadata?.image_url;
        
        // Convert nftstorage.link URLs to standard IPFS gateway
        if (image?.includes('.ipfs.nftstorage.link')) {
          const match = image.match(/https?:\/\/([a-zA-Z0-9]+)\.ipfs\.nftstorage\.link\/(.+)$/);
          if (match) {
            const [, ipfsHash, path] = match;
            image = `https://ipfs.io/ipfs/${ipfsHash}/${path}`;
            console.log(`[Alchemy] Converted nftstorage.link URL for token ${tokenId}: ${image}`);
          }
        }
        
        console.log(`[Alchemy] NFT #${tokenId}: image=${image ? 'yes' : 'no'}, metadata=${nft.metadata ? 'yes' : 'no'}`);
        if (image) {
          console.log(`[Alchemy] NFT #${tokenId} image URL: ${image}`);
        }
        
        return {
          tokenId: tokenId,
          collection: collectionAddress,
          owner: ownerAddress,
          tokenUri: tokenUri,
          // Include Alchemy's metadata directly
          metadata: nft.metadata,
          image: image,
        };
      });
    }

    return [];
  } catch (error) {
    console.error('[Alchemy] API error:', error.response?.data || error.message);
    throw new Error(`Failed to fetch NFTs via Alchemy: ${error.message}`);
  }
}

/**
 * Fetch NFTs using direct contract calls (ERC-721)
 */
async function fetchNFTsViaContract(collectionAddress, ownerAddress, provider) {
  try {
    console.log(`[Contract] Fetching NFTs for collection: ${collectionAddress}, owner: ${ownerAddress}`);
    
    // Standard ERC-721 ABI
    const erc721ABI = [
      'function balanceOf(address owner) view returns (uint256)',
      'function tokenOfOwnerByIndex(address owner, uint256 index) view returns (uint256)',
      'function tokenURI(uint256 tokenId) view returns (string)',
      'function ownerOf(uint256 tokenId) view returns (address)',
      'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)',
    ];

    const contract = new ethers.Contract(collectionAddress, erc721ABI, provider);

    // Get balance first
    const balance = await contract.balanceOf(ownerAddress);
    console.log(`[Contract] Balance: ${balance.toString()}`);
    
    if (balance === 0n || Number(balance) === 0) {
      console.log(`[Contract] No NFTs owned - returning empty array`);
      return [];
    }

    const nfts = [];
    const balanceNum = Number(balance);
    console.log(`[Contract] Attempting to fetch ${balanceNum} token(s)...`);
    
    // Method 1: Try ERC-721Enumerable first (if supported)
    let enumerableWorks = false;
    for (let i = 0; i < balanceNum; i++) {
      try {
        console.log(`[Contract] Trying tokenOfOwnerByIndex(${ownerAddress}, ${i})...`);
        const tokenId = await contract.tokenOfOwnerByIndex(ownerAddress, i);
        enumerableWorks = true;
        console.log(`[Contract] ✓ Success! Token ${i + 1}/${balanceNum}: ID ${tokenId.toString()}`);
        
        let tokenUri = null;
        try {
          tokenUri = await contract.tokenURI(tokenId);
          console.log(`[Contract] Token URI: ${tokenUri}`);
        } catch (e) {
          console.log(`[Contract] Token URI not available: ${e.message}`);
        }

        nfts.push({
          tokenId: Number(tokenId),
          collection: collectionAddress,
          owner: ownerAddress,
          tokenUri: tokenUri,
        });
        console.log(`[Contract] Added NFT to results: tokenId=${Number(tokenId)}`);
      } catch (error) {
        console.error(`[Contract] ✗ tokenOfOwnerByIndex failed at index ${i}:`, error.message);
        if (i === 0) {
          console.log(`[Contract] Enumerable interface not supported - will try Transfer events...`);
          break;
        }
      }
    }

    // Method 2: If enumerable didn't work, scan Transfer events
    if (nfts.length === 0 || !enumerableWorks) {
      console.log(`[Contract] Enumerable didn't work or returned 0 NFTs. Scanning Transfer events...`);
      try {
        const currentBlock = await provider.getBlockNumber();
        console.log(`[Contract] Current block: ${currentBlock}`);
        // Scan further back - try last 200k blocks (~1 month) instead of 50k
        const startBlock = Math.max(0, currentBlock - 200000);
        console.log(`[Contract] Scanning blocks ${startBlock} to ${currentBlock} (${currentBlock - startBlock} blocks)`);
        
        // Transfer event signature
        const transferTopic = ethers.id('Transfer(address,address,uint256)');
        const ownerTopic = ethers.zeroPadValue(ownerAddress, 32);
        
        // Get transfers TO this address
        const toFilter = {
          address: collectionAddress,
          topics: [transferTopic, null, ownerTopic],
          fromBlock: startBlock,
          toBlock: 'latest',
        };

        // Get transfers FROM this address
        const fromFilter = {
          address: collectionAddress,
          topics: [transferTopic, ownerTopic, null],
          fromBlock: startBlock,
          toBlock: 'latest',
        };

        const [toLogs, fromLogs] = await Promise.all([
          provider.getLogs(toFilter),
          provider.getLogs(fromFilter),
        ]);

        console.log(`[Contract] Found ${toLogs.length} transfers TO and ${fromLogs.length} transfers FROM`);

        // Track token balances
        const tokenBalances = new Map();
        
        // Process received tokens
        for (const log of toLogs) {
          if (log.topics.length >= 4) {
            const tokenId = BigInt(log.topics[3]);
            tokenBalances.set(tokenId, (tokenBalances.get(tokenId) || 0n) + 1n);
          }
        }

        // Process sent tokens
        for (const log of fromLogs) {
          if (log.topics.length >= 4) {
            const tokenId = BigInt(log.topics[3]);
            tokenBalances.set(tokenId, Math.max(0n, (tokenBalances.get(tokenId) || 0n) - 1n));
          }
        }

        // Verify ownership for tokens with balance > 0
        console.log(`[Contract] Verifying ownership for ${tokenBalances.size} unique tokens found in events...`);
        for (const [tokenId, bal] of tokenBalances.entries()) {
          if (bal > 0n) {
            try {
              console.log(`[Contract] Verifying ownership of token ${tokenId.toString()} (balance: ${bal.toString()})...`);
              const owner = await contract.ownerOf(tokenId);
              console.log(`[Contract] Current owner: ${owner}, Expected: ${ownerAddress}`);
              if (owner.toLowerCase() === ownerAddress.toLowerCase()) {
                console.log(`[Contract] ✓ Token ${tokenId.toString()} is owned by ${ownerAddress}`);
                let tokenUri = null;
                try {
                  tokenUri = await contract.tokenURI(tokenId);
                  console.log(`[Contract] Token URI: ${tokenUri}`);
                } catch (e) {
                  console.log(`[Contract] Token URI not available: ${e.message}`);
                }

                nfts.push({
                  tokenId: Number(tokenId),
                  collection: collectionAddress,
                  owner: ownerAddress,
                  tokenUri: tokenUri,
                });
                console.log(`[Contract] Added NFT from events: tokenId=${Number(tokenId)}`);
              } else {
                console.log(`[Contract] Token ${tokenId.toString()} is NOT owned by ${ownerAddress} (owner: ${owner})`);
              }
            } catch (error) {
              console.warn(`[Contract] Could not verify token ${tokenId.toString()}: ${error.message}`);
            }
          }
        }
      } catch (error) {
        console.error(`[Contract] Error scanning events:`, error.message);
      }
    }

    // Method 3: If still no NFTs found but balance > 0, try brute force for small collections
    if (nfts.length === 0 && balanceNum > 0 && balanceNum <= 5) {
      console.log(`[Contract] Balance is ${balanceNum} but no NFTs found. Trying brute force scan...`);
      console.log(`[Contract] This will check ownerOf for token IDs 0-1000 (may take a while)`);
      
      // Increase max token ID - many collections have high token IDs
      const maxTokenId = 10000; // Check up to 10k tokens
      const foundTokens = [];
      
      // Check in batches to avoid overwhelming the RPC
      for (let startId = 0; startId < maxTokenId && foundTokens.length < balanceNum; startId += 50) {
        const endId = Math.min(startId + 50, maxTokenId);
        const checks = [];
        
        for (let tokenId = startId; tokenId < endId; tokenId++) {
          checks.push(
            contract.ownerOf(tokenId)
              .then(owner => {
                if (owner.toLowerCase() === ownerAddress.toLowerCase()) {
                  console.log(`[Contract] ✓ Found token ${tokenId} owned by ${ownerAddress}`);
                  return tokenId;
                }
                return null;
              })
              .catch(() => null) // Token doesn't exist or error
          );
        }
        
        const results = await Promise.all(checks);
        for (const tokenId of results) {
          if (tokenId !== null) {
            foundTokens.push(tokenId);
            if (foundTokens.length >= balanceNum) break;
          }
        }
        
        if (foundTokens.length >= balanceNum) break;
      }
      
      // Get token URIs for found tokens
      for (const tokenId of foundTokens) {
        let tokenUri = null;
        try {
          tokenUri = await contract.tokenURI(tokenId);
        } catch (e) {
          // Token URI might not be available
        }
        
        nfts.push({
          tokenId: tokenId,
          collection: collectionAddress,
          owner: ownerAddress,
          tokenUri: tokenUri,
        });
      }
      
      if (nfts.length > 0) {
        console.log(`[Contract] Brute force found ${nfts.length} NFT(s)`);
      } else {
        console.log(`[Contract] Brute force found no NFTs (checked up to token ID ${maxTokenId})`);
      }
    }

    console.log(`[Contract] Successfully fetched ${nfts.length} NFTs`);
    return nfts;
  } catch (error) {
    console.error('[Contract] Fetch error:', error.message);
    throw new Error(`Failed to fetch NFTs via contract: ${error.message}`);
  }
}

/**
 * Main function to fetch NFTs - tries multiple methods
 */
export async function fetchNFTs(collectionAddress, ownerAddress, network = 'mainnet', provider = null) {
  console.log(`[NFT Fetcher] Starting fetch for collection: ${collectionAddress}, owner: ${ownerAddress}`);
  
  // Normalize addresses
  collectionAddress = ethers.getAddress(collectionAddress);
  ownerAddress = ethers.getAddress(ownerAddress);
  
  console.log(`[NFT Fetcher] Normalized addresses - collection: ${collectionAddress}, owner: ${ownerAddress}`);

  // Try methods in order of preference
  const methods = [];

  // Method 1: Direct contract calls (if provider available) - try this first as it's most reliable
  if (provider) {
    methods.push({ name: 'Contract', fn: () => fetchNFTsViaContract(collectionAddress, ownerAddress, provider) });
  }

  // Method 2: Alchemy (most reliable for NFTs)
  if (ALCHEMY_API_KEY) {
    console.log(`[NFT Fetcher] Alchemy API key configured`);
    methods.push({ name: 'Alchemy', fn: () => fetchNFTsViaAlchemy(collectionAddress, ownerAddress, network) });
  } else {
    console.log(`[NFT Fetcher] Alchemy API key NOT configured`);
  }

  // Method 3: Etherscan (fallback)
  if (ETHERSCAN_API_KEY) {
    console.log(`[NFT Fetcher] Etherscan API key configured`);
    methods.push({ name: 'Etherscan', fn: () => fetchNFTsViaEtherscan(collectionAddress, ownerAddress, network) });
  } else {
    console.log(`[NFT Fetcher] Etherscan API key NOT configured`);
  }

  if (methods.length === 0) {
    const error = 'No NFT fetching method available. Please configure ALCHEMY_API_KEY, ETHERSCAN_API_KEY, or provide a provider.';
    console.error(`[NFT Fetcher] ${error}`);
    throw new Error(error);
  }

  console.log(`[NFT Fetcher] Will try ${methods.length} method(s): ${methods.map(m => m.name).join(', ')}`);

  // Try each method until one succeeds
  const errors = [];
  for (const method of methods) {
    try {
      console.log(`[NFT Fetcher] Trying ${method.name} method...`);
      const nfts = await method.fn();
      if (nfts && Array.isArray(nfts)) {
        if (nfts.length > 0) {
          console.log(`[NFT Fetcher] ✓ ${method.name} succeeded: Found ${nfts.length} NFTs`);
          return nfts;
        } else {
          console.log(`[NFT Fetcher] ✓ ${method.name} succeeded but returned empty array (no NFTs found)`);
          // Continue to try other methods in case this one has false negatives
          errors.push(`${method.name}: Returned empty array (may be false negative)`);
          continue;
        }
      }
    } catch (error) {
      const errorMsg = error.message || String(error);
      console.error(`[NFT Fetcher] ✗ ${method.name} failed:`, errorMsg);
      errors.push(`${method.name}: ${errorMsg}`);
      // Try next method
      continue;
    }
  }

  // If we get here, all methods returned empty or failed
  console.error(`[NFT Fetcher] All methods exhausted. Errors:\n${errors.join('\n')}`);
  console.log(`[NFT Fetcher] Returning empty array as fallback`);
  return []; // Return empty array instead of throwing - maybe the user genuinely has no NFTs
}

/**
 * Fetch NFT metadata from token URI
 */
export async function fetchNFTMetadata(tokenUri) {
  if (!tokenUri) {
    console.warn('[Metadata] No tokenURI provided');
    return null;
  }

  try {
    // Handle IPFS URIs - try multiple gateways for better reliability
    let metadataUrl = tokenUri;
    const ipfsGateways = [
      'https://ipfs.io/ipfs/',
      'https://gateway.pinata.cloud/ipfs/',
      'https://cloudflare-ipfs.com/ipfs/',
      'https://dweb.link/ipfs/',
    ];

    if (tokenUri.startsWith('ipfs://')) {
      const ipfsHash = tokenUri.replace('ipfs://', '');
      for (const gateway of ipfsGateways) {
        try {
          metadataUrl = gateway + ipfsHash;
          console.log(`[Metadata] Trying IPFS gateway: ${metadataUrl}`);
          const response = await axios.get(metadataUrl, { 
            timeout: 15000,
            headers: {
              'Accept': 'application/json',
              'User-Agent': 'Mozilla/5.0'
            }
          });
          console.log(`[Metadata] ✓ Successfully fetched from ${gateway}`);
          return response.data;
        } catch (error) {
          console.warn(`[Metadata] Failed with gateway ${gateway}:`, error.message);
          continue;
        }
      }
      throw new Error('All IPFS gateways failed');
    }

    console.log(`[Metadata] Fetching from: ${metadataUrl}`);
    const response = await axios.get(metadataUrl, { 
      timeout: 15000,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0'
      }
    });
    
    if (response.data) {
      console.log(`[Metadata] ✓ Metadata fetched successfully, keys:`, Object.keys(response.data));
    }
    
    return response.data;
  } catch (error) {
    console.error('[Metadata] Error fetching NFT metadata:', {
      tokenUri: tokenUri,
      message: error.message,
      response: error.response?.status,
      responseData: error.response?.data
    });
    return null;
  }
}

