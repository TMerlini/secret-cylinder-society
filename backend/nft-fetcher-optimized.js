import axios from 'axios';
import { ethers } from 'ethers';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

/**
 * OPTIMIZED: Batch fetch NFTs from multiple collections using direct blockchain queries
 * This version uses parallel contract calls for much faster loading
 */
export async function batchFetchNFTs(collections, ownerAddress, provider) {
  console.log(`[Batch Fetch] Starting batch fetch for ${collections.length} collections...`);
  
  if (!provider) {
    throw new Error('Provider required for batch fetch');
  }

  // Normalize owner address
  ownerAddress = ethers.getAddress(ownerAddress);

  // Standard ERC-721 ABI
  const erc721ABI = [
    'function balanceOf(address owner) view returns (uint256)',
    'function tokenOfOwnerByIndex(address owner, uint256 index) view returns (uint256)',
    'function tokenURI(uint256 tokenId) view returns (string)',
    'function ownerOf(uint256 tokenId) view returns (address)',
  ];

  // Step 1: Batch all balanceOf calls in parallel
  console.log(`[Batch Fetch] Step 1: Fetching balances for ${collections.length} collections in parallel...`);
  const balancePromises = collections.map(async (collection) => {
    try {
      const contract = new ethers.Contract(collection.address, erc721ABI, provider);
      const balance = await contract.balanceOf(ownerAddress);
      return {
        collection,
        balance: Number(balance),
        contract,
      };
    } catch (error) {
      console.error(`[Batch Fetch] Error fetching balance for ${collection.name}:`, error.message);
      return {
        collection,
        balance: 0,
        contract: null,
      };
    }
  });

  const balanceResults = await Promise.all(balancePromises);
  console.log(`[Batch Fetch] Step 1 complete: Got balances for ${balanceResults.length} collections`);

  // Step 2: For collections with balance > 0, fetch token IDs in parallel
  const collectionsWithBalance = balanceResults.filter(r => r.balance > 0 && r.contract);
  console.log(`[Batch Fetch] Step 2: Fetching token IDs for ${collectionsWithBalance.length} collections with NFTs...`);

  const tokenIdPromises = collectionsWithBalance.map(async ({ collection, balance, contract }) => {
    try {
      // Fetch all token IDs for this collection in parallel
      const tokenIdPromises = [];
      for (let i = 0; i < balance; i++) {
        tokenIdPromises.push(
          contract.tokenOfOwnerByIndex(ownerAddress, i)
            .catch(error => {
              // If enumerable not supported, return null
              if (error.message.includes('execution reverted') || error.message.includes('not supported')) {
                return null;
              }
              throw error;
            })
        );
      }

      const tokenIds = await Promise.all(tokenIdPromises);
      const validTokenIds = tokenIds.filter(id => id !== null).map(id => Number(id));

      // Fetch token URIs in parallel
      const tokenUriPromises = validTokenIds.map(async (tokenId) => {
        try {
          const tokenUri = await contract.tokenURI(tokenId);
          return {
            tokenId,
            tokenUri,
          };
        } catch (e) {
          return {
            tokenId,
            tokenUri: null,
          };
        }
      });

      const tokensWithUris = await Promise.all(tokenUriPromises);

      return {
        collection,
        nfts: tokensWithUris.map(t => ({
          tokenId: t.tokenId,
          collection: collection.address,
          owner: ownerAddress,
          tokenUri: t.tokenUri,
          collectionName: collection.name,
        })),
      };
    } catch (error) {
      console.error(`[Batch Fetch] Error fetching tokens for ${collection.name}:`, error.message);
      return {
        collection,
        nfts: [],
      };
    }
  });

  const tokenResults = await Promise.all(tokenIdPromises);

  // Step 3: Combine all results and ensure they belong to requested collections
  const allNFTs = [];
  const collectionAddresses = new Set(collections.map(c => c.address.toLowerCase()));
  
  for (const result of tokenResults) {
    // Filter NFTs to ensure they belong to this collection
    const filteredNFTs = result.nfts.filter(nft => {
      const nftCollection = (nft.collection || nft.collectionAddress || '').toLowerCase();
      const matches = nftCollection === result.collection.address.toLowerCase();
      if (!matches) {
        console.warn(`[Batch Fetch] Filtering out NFT ${nft.tokenId} - collection mismatch: ${nftCollection} vs ${result.collection.address}`);
      }
      return matches;
    });
    
    allNFTs.push(...filteredNFTs);
  }

  console.log(`[Batch Fetch] Complete: Found ${allNFTs.length} NFTs across ${collectionsWithBalance.length} collections (filtered)`);
  
  return allNFTs;
}

/**
 * OPTIMIZED: Fetch NFTs from a single collection using parallel calls
 */
export async function optimizedFetchNFTsViaContract(collectionAddress, ownerAddress, provider) {
  try {
    console.log(`[Optimized Contract] Fetching NFTs for collection: ${collectionAddress}, owner: ${ownerAddress}`);
    
    // Standard ERC-721 ABI
    const erc721ABI = [
      'function balanceOf(address owner) view returns (uint256)',
      'function tokenOfOwnerByIndex(address owner, uint256 index) view returns (uint256)',
      'function tokenURI(uint256 tokenId) view returns (string)',
      'function ownerOf(uint256 tokenId) view returns (address)',
    ];

    const contract = new ethers.Contract(collectionAddress, erc721ABI, provider);

    // Get balance
    const balance = await contract.balanceOf(ownerAddress);
    const balanceNum = Number(balance);
    
    if (balanceNum === 0) {
      console.log(`[Optimized Contract] No NFTs owned - returning empty array`);
      return [];
    }

    console.log(`[Optimized Contract] Balance: ${balanceNum}, fetching token IDs in parallel...`);

    // Fetch all token IDs in parallel
    const tokenIdPromises = [];
    for (let i = 0; i < balanceNum; i++) {
      tokenIdPromises.push(
        contract.tokenOfOwnerByIndex(ownerAddress, i)
          .catch(error => {
            // If enumerable not supported, try alternative method
            console.log(`[Optimized Contract] tokenOfOwnerByIndex not supported, will use alternative method`);
            return null;
          })
      );
    }

    const tokenIds = await Promise.all(tokenIdPromises);
    const validTokenIds = tokenIds.filter(id => id !== null).map(id => Number(id));

    if (validTokenIds.length === 0) {
      // Fallback: Try using events or brute force (same as before)
      console.log(`[Optimized Contract] Enumerable not supported, using fallback method...`);
      // Return empty for now - the original method will handle fallback
      return [];
    }

    // Fetch all token URIs in parallel
    console.log(`[Optimized Contract] Fetching token URIs for ${validTokenIds.length} tokens in parallel...`);
    const tokenUriPromises = validTokenIds.map(async (tokenId) => {
      try {
        const tokenUri = await contract.tokenURI(tokenId);
        return {
          tokenId,
          tokenUri,
        };
      } catch (e) {
        return {
          tokenId,
          tokenUri: null,
        };
      }
    });

    const tokensWithUris = await Promise.all(tokenUriPromises);

    const nfts = tokensWithUris.map(t => ({
      tokenId: t.tokenId,
      collection: collectionAddress,
      owner: ownerAddress,
      tokenUri: t.tokenUri,
    }));

    console.log(`[Optimized Contract] Successfully fetched ${nfts.length} NFTs`);
    return nfts;
  } catch (error) {
    console.error('[Optimized Contract] Fetch error:', error.message);
    throw error;
  }
}

