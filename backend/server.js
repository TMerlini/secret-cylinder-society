import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { spawn } from 'child_process';
import fs from 'fs/promises';
import sharp from 'sharp';
import axios from 'axios';
import { ethers } from 'ethers';
import { deployContracts, getDeploymentAddresses, compileContracts } from './deploy-contracts.js';
import { fetchNFTs, fetchNFTMetadata } from './nft-fetcher.js';
import { batchFetchNFTs, optimizedFetchNFTsViaContract } from './nft-fetcher-optimized.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Chain colors (RGB hex values)
const CHAIN_COLORS = {
  10: { name: 'Optimism', color: 0xFF0420 }, // Red
  42161: { name: 'Arbitrum', color: 0x28A0F0 }, // Blue
  8453: { name: 'Base', color: 0x0052FF }, // Blue/Teal
  137: { name: 'Polygon', color: 0x8247E5 }, // Purple
  324: { name: 'zkSync', color: 0x4E529A }, // Blue
  534352: { name: 'Scroll', color: 0xFFE66D }, // Yellow/Blue
  1: { name: 'Ethereum', color: 0x627EEA } // Blue (mainnet wrapper)
};

// Temporary storage for processing
const upload = multer({ dest: 'tmp/' });

/**
 * Wrap NFT image in jar using Python script with chain-specific color
 */
async function wrapNFTImage(inputImagePath, outputPath, chainId) {
  return new Promise((resolve, reject) => {
    const jarScript = join(__dirname, '..', 'jar.py');
    const colorHex = CHAIN_COLORS[chainId]?.color || CHAIN_COLORS[1].color;
    
    // Create Python command to wrap image with chain color
    const pythonCode = `
import sys
import os
sys.path.insert(0, os.path.dirname('${jarScript.replace(/\\/g, '/')}'))
from jar import save_cylinder_textured_image
import cv2

img = cv2.imread('${inputImagePath.replace(/\\/g, '/')}')
if img is None:
    raise ValueError("Could not load image")

color_hex = ${colorHex}
save_cylinder_textured_image(
    img, 
    '${outputPath.replace(/\\/g, '/')}', 
    overlay_path=None, 
    color_hex=color_hex
)
print("Image wrapped successfully")
    `;
    
    // Use 'py' on Windows, 'python3' on Unix, fallback to 'python'
    const pythonCommand = process.platform === 'win32' ? 'py' : 'python3';
    console.log(`[Wrap NFT Image] Using Python command: ${pythonCommand}`);
    const proc = spawn(pythonCommand, ['-c', pythonCode]);
    
    let stderr = '';
    let stdout = '';
    
    proc.stdout.on('data', (data) => {
      stdout += data.toString();
    });
    
    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });
    
    proc.on('close', (code) => {
      console.log(`[Wrap NFT Image] Python process exited with code ${code}`);
      if (code === 0) {
        console.log(`[Wrap NFT Image] Python stdout: ${stdout}`);
        resolve();
      } else {
        console.error(`[Wrap NFT Image] Python stderr: ${stderr}`);
        console.error(`[Wrap NFT Image] Python stdout: ${stdout}`);
        reject(new Error(`Python script failed: ${stderr || stdout || 'Unknown error'}`));
      }
    });
    
    proc.on('error', (error) => {
      console.error('[Wrap NFT Image] Failed to start Python process:', error);
      reject(new Error(`Failed to start Python: ${error.message}`));
    });
  });
}

/**
 * Fetch NFT image from IPFS/HTTP
 */
async function fetchNFTImage(imageURI) {
  console.log(`[Fetch Image] Original URL: ${imageURI}`);
  
  // Convert nftstorage.link URLs to standard IPFS format first - THIS MUST HAPPEN FIRST
  let convertedUrl = imageURI;
  if (imageURI && imageURI.includes('.ipfs.nftstorage.link')) {
    console.log(`[Fetch Image] 🔍 Detected nftstorage.link URL, attempting conversion...`);
    // Match: https://HASH.ipfs.nftstorage.link/PATH
    // The hash can be very long, so we use a more flexible pattern
    const match = imageURI.match(/https?:\/\/([a-zA-Z0-9]+)\.ipfs\.nftstorage\.link\/(.+)$/);
    if (match && match.length >= 3) {
      const ipfsHash = match[1];
      const path = match[2];
      convertedUrl = `https://ipfs.io/ipfs/${ipfsHash}/${path}`;
      console.log(`[Fetch Image] ✓ Converted nftstorage.link URL`);
      console.log(`[Fetch Image]   From: ${imageURI}`);
      console.log(`[Fetch Image]   To: ${convertedUrl}`);
      console.log(`[Fetch Image]   Hash: ${ipfsHash}, Path: ${path}`);
    } else {
      console.log(`[Fetch Image] ⚠ nftstorage.link URL detected but regex didn't match`);
      console.log(`[Fetch Image]   URL: ${imageURI}`);
      console.log(`[Fetch Image]   Match result:`, match);
    }
  } else {
    console.log(`[Fetch Image] Not a nftstorage.link URL, using as-is`);
  }
  
  // Extract IPFS path/hash from various formats
  let ipfsPath = null;
  if (convertedUrl.startsWith('ipfs://')) {
    ipfsPath = convertedUrl.replace('ipfs://', '');
    console.log(`[Fetch Image] Detected ipfs:// protocol, path: ${ipfsPath}`);
  } else {
    // Try to extract from gateway URLs (e.g., https://ipfs.io/ipfs/HASH/PATH)
    const gatewayPattern = /https?:\/\/([^/]+\/)?ipfs\/(.+)/;
    const match = convertedUrl.match(gatewayPattern);
    if (match) {
      ipfsPath = match[2]; // Get the path after /ipfs/
      console.log(`[Fetch Image] Detected IPFS gateway URL, path: ${ipfsPath}`);
    }
  }
  
  // Try multiple IPFS gateways for better reliability
  const ipfsGateways = [
    'https://ipfs.io/ipfs/',
    'https://gateway.pinata.cloud/ipfs/',
    'https://cloudflare-ipfs.com/ipfs/',
    'https://dweb.link/ipfs/',
    'https://ipfs.filebase.io/ipfs/'
  ];
  
  // If we have an IPFS path, try multiple gateways
  if (ipfsPath) {
    console.log(`[Fetch Image] Trying IPFS gateways with path: ${ipfsPath}`);
    
    for (const gateway of ipfsGateways) {
      const gatewayUrl = gateway + ipfsPath;
      try {
        console.log(`[Fetch Image] Trying gateway: ${gatewayUrl}`);
        const response = await axios.get(gatewayUrl, { 
          responseType: 'arraybuffer', 
          timeout: 45000, // Increased timeout for IPFS
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
            'Accept': 'image/*,*/*'
          },
          maxRedirects: 5
        });
        console.log(`[Fetch Image] ✓ Successfully fetched from ${gateway}, size: ${response.data.length} bytes`);
        return Buffer.from(response.data);
      } catch (error) {
        console.warn(`[Fetch Image] ✗ Failed with ${gateway}:`, error.message);
        if (error.response) {
          console.warn(`[Fetch Image] Response status: ${error.response.status}`);
        }
        continue;
      }
    }
    console.log(`[Fetch Image] ⚠ All IPFS gateways failed, trying converted URL as fallback`);
  }
  
  // If not IPFS or all gateways failed, try the converted URL (never try original nftstorage.link)
  // Only try fallback if it's NOT a nftstorage.link URL
  if (!convertedUrl.includes('.ipfs.nftstorage.link')) {
    try {
      console.log(`[Fetch Image] Trying final fallback URL: ${convertedUrl}`);
      const response = await axios.get(convertedUrl, { 
        responseType: 'arraybuffer', 
        timeout: 45000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'image/*,*/*'
        },
        maxRedirects: 5
      });
      console.log(`[Fetch Image] ✓ Successfully fetched from fallback URL, size: ${response.data.length} bytes`);
      return Buffer.from(response.data);
    } catch (error) {
      console.error('[Fetch Image] ✗ Error fetching image from fallback:', error.message);
      if (error.response) {
        console.error('[Fetch Image] Response status:', error.response.status);
        console.error('[Fetch Image] Response headers:', error.response.headers);
      }
      if (error.code) {
        console.error('[Fetch Image] Error code:', error.code);
      }
      throw new Error(`Failed to fetch NFT image from ${convertedUrl}: ${error.message}`);
    }
  } else {
    // If conversion failed and we still have nftstorage.link URL, throw error
    console.error('[Fetch Image] ✗ Conversion failed or URL still contains nftstorage.link');
    throw new Error(`Failed to convert nftstorage.link URL: ${imageURI}`);
  }
}

/**
 * Modify metadata to add "(wrapped)" to title
 */
function modifyMetadata(originalMetadata, chainId = 1) {
  const wrapped = {
    ...originalMetadata,
    name: originalMetadata.name ? `${originalMetadata.name} (wrapped)` : 'Wrapped NFT',
    description: originalMetadata.description 
      ? `${originalMetadata.description}\n\nWrapped on ${CHAIN_COLORS[chainId]?.name || 'Ethereum'}.`
      : `Wrapped NFT on ${CHAIN_COLORS[chainId]?.name || 'Ethereum'}.`,
    attributes: [
      ...(originalMetadata.attributes || []),
      {
        trait_type: 'Wrapped',
        value: true
      },
      {
        trait_type: 'Chain',
        value: CHAIN_COLORS[chainId]?.name || 'Ethereum'
      }
    ]
  };
  
  return wrapped;
}

// API Routes

/**
 * Process wrapped NFT metadata and image
 * POST /api/wrap
 * Body: { tokenURI: string, chainId: number, tokenId: number }
 */
app.post('/api/wrap', async (req, res) => {
  try {
    const { tokenURI, chainId = 1, tokenId } = req.body;
    
    if (!tokenURI) {
      return res.status(400).json({ error: 'tokenURI is required' });
    }

    // Fetch original metadata
    const originalMetadata = await fetchNFTMetadata(tokenURI);
    
    // Fetch original image
    const imageURI = originalMetadata.image || originalMetadata.image_url;
    if (!imageURI) {
      return res.status(400).json({ error: 'No image found in metadata' });
    }

    const imageBuffer = await fetchNFTImage(imageURI);
    
    // Create temporary files
    const tmpDir = join(__dirname, 'tmp', `wrap_${Date.now()}`);
    await fs.mkdir(tmpDir, { recursive: true });
    
    const inputImagePath = join(tmpDir, 'input.png');
    const outputImagePath = join(tmpDir, 'wrapped.png');
    
    // Save input image
    await sharp(imageBuffer).png().toFile(inputImagePath);
    
    // Wrap image using Python script with chain color
    await wrapNFTImage(inputImagePath, outputImagePath, chainId);
    
    // Read wrapped image
    const wrappedImageBuffer = await fs.readFile(outputImagePath);
    
    // Modify metadata
    const wrappedMetadata = modifyMetadata(originalMetadata, chainId);
    
    // Update image URI in metadata (would be uploaded to IPFS in production)
    wrappedMetadata.image = `data:image/png;base64,${wrappedImageBuffer.toString('base64')}`;
    
    // Cleanup
    await fs.rm(tmpDir, { recursive: true, force: true });
    
    res.json({
      metadata: wrappedMetadata,
      image: `data:image/png;base64,${wrappedImageBuffer.toString('base64')}`
    });
    
  } catch (error) {
    console.error('Error wrapping NFT:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Generate wrapped preview image
 * POST /api/preview
 * Body: { imageUrl: string, chainId: number (default: 1) }
 * Returns: { image: string (base64 data URL) }
 */
app.post('/api/preview', async (req, res) => {
  const startTime = Date.now();
  console.log('[Preview API] Received preview request:', req.body);
  
  try {
    const { imageUrl, chainId = 1 } = req.body;
    
    if (!imageUrl) {
      return res.status(400).json({ error: 'imageUrl is required' });
    }

    console.log('[Preview API] Fetching image from:', imageUrl);
    // Fetch original image
    let imageBuffer;
    try {
      imageBuffer = await fetchNFTImage(imageUrl);
      console.log('[Preview API] Image fetched successfully, size:', imageBuffer.length, 'bytes');
    } catch (error) {
      console.error('[Preview API] Failed to fetch image:', error.message);
      console.error('[Preview API] Error stack:', error.stack);
      console.error('[Preview API] Full error:', error);
      throw error; // Re-throw the error so it gets properly formatted
    }
    
    // Create temporary files
    const tmpDir = join(__dirname, 'tmp', `preview_${Date.now()}`);
    await fs.mkdir(tmpDir, { recursive: true });
    console.log('[Preview API] Created temp directory:', tmpDir);
    
    const inputImagePath = join(tmpDir, 'input.png');
    const outputImagePath = join(tmpDir, 'wrapped.png');
    
    // Save input image
    console.log('[Preview API] Saving input image...');
    await sharp(imageBuffer).png().toFile(inputImagePath);
    console.log('[Preview API] Input image saved');
    
    // Wrap image using Python script with chain color
    console.log('[Preview API] Starting Python wrapper script...');
    await wrapNFTImage(inputImagePath, outputImagePath, chainId);
    console.log('[Preview API] Python wrapper completed');
    
    // Read wrapped image
    console.log('[Preview API] Reading wrapped image...');
    const wrappedImageBuffer = await fs.readFile(outputImagePath);
    console.log('[Preview API] Wrapped image read, size:', wrappedImageBuffer.length, 'bytes');
    
    // Convert to base64 data URL
    const base64Image = wrappedImageBuffer.toString('base64');
    const dataUrl = `data:image/png;base64,${base64Image}`;
    
    const elapsed = Date.now() - startTime;
    console.log(`[Preview API] Preview generated successfully in ${elapsed}ms`);
    
    // Cleanup
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {
      // Ignore cleanup errors
    });
    
    res.json({
      image: dataUrl
    });
    
  } catch (error) {
    const elapsed = Date.now() - startTime;
    console.error(`[Preview API] Error after ${elapsed}ms:`, error.message);
    console.error('[Preview API] Error stack:', error.stack);
    res.status(500).json({ 
      error: error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
});

/**
 * Get chain colors
 * GET /api/chains
 */
app.get('/api/chains', (req, res) => {
  try {
    res.json(CHAIN_COLORS);
  } catch (error) {
    console.error('Error in /api/chains:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Health check
 */
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

/**
 * Deploy contracts
 * POST /api/deploy
 * Body: { network: string, contractName?: string }
 */
app.post('/api/deploy', async (req, res) => {
  try {
    const { network = 'localhost', contractName } = req.body;
    
    if (!network) {
      return res.status(400).json({ error: 'Network is required' });
    }

    // Deploy contracts
    const result = await deployContracts(network, contractName);
    
    if (result.success) {
      res.json({
        success: true,
        addresses: result.addresses,
        network: result.network,
        message: 'Contracts deployed successfully',
      });
    } else {
      res.status(500).json({
        success: false,
        error: result.error,
        output: result.output,
      });
    }
  } catch (error) {
    console.error('Error in deploy endpoint:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Get deployment addresses
 * GET /api/deployments?network=localhost
 */
app.get('/api/deployments', async (req, res) => {
  try {
    const network = req.query.network || 'localhost';
    
    const addresses = await getDeploymentAddresses(network);
    
    if (addresses && Object.keys(addresses).length > 0) {
      res.json({ success: true, addresses, network });
    } else {
      // Return empty result, not an error
      res.json({ success: false, addresses: {}, network, message: 'No deployments found for this network' });
    }
  } catch (error) {
    console.error('Error in /api/deployments:', error);
    // Return error but still as 200 with success: false
    res.json({ success: false, error: error.message, addresses: {}, network: req.query.network || 'localhost' });
  }
});

/**
 * Compile contracts
 * POST /api/compile
 */
app.post('/api/compile', async (req, res) => {
  try {
    const result = await compileContracts();
    
    if (result.success) {
      res.json({ success: true, message: 'Contracts compiled successfully' });
    } else {
      res.status(500).json({
        success: false,
        error: result.error,
        output: result.output,
      });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Check NFT balance (for debugging)
 * GET /api/balance/:collectionAddress/:ownerAddress?network=mainnet
 */
app.get('/api/balance/:collectionAddress/:ownerAddress', async (req, res) => {
  try {
    const { collectionAddress, ownerAddress } = req.params;
    const network = req.query.network || 'mainnet';

    if (!ethers.isAddress(collectionAddress) || !ethers.isAddress(ownerAddress)) {
      return res.status(400).json({ error: 'Invalid addresses' });
    }

    let provider = null;
    try {
      const rpcUrl = process.env.MAINNET_RPC_URL || process.env.ALCHEMY_RPC_URL || 'https://eth.llamarpc.com';
      provider = new ethers.JsonRpcProvider(rpcUrl);
    } catch (error) {
      return res.status(500).json({ error: 'Failed to create provider' });
    }

    const erc721ABI = ['function balanceOf(address owner) view returns (uint256)'];
    const contract = new ethers.Contract(collectionAddress, erc721ABI, provider);
    const balance = await contract.balanceOf(ownerAddress);
    
    res.json({
      collection: collectionAddress,
      owner: ownerAddress,
      balance: balance.toString(),
      balanceNumber: Number(balance),
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

/**
 * Test brute force NFT finder (for debugging)
 * GET /api/test-brute-force/:collectionAddress/:ownerAddress?network=mainnet&maxTokenId=500
 */
app.get('/api/test-brute-force/:collectionAddress/:ownerAddress', async (req, res) => {
  try {
    const { collectionAddress, ownerAddress } = req.params;
    const network = req.query.network || 'mainnet';
    const maxTokenId = parseInt(req.query.maxTokenId || '500', 10);

    if (!ethers.isAddress(collectionAddress) || !ethers.isAddress(ownerAddress)) {
      return res.status(400).json({ error: 'Invalid addresses' });
    }

    let provider = null;
    try {
      const rpcUrl = process.env.MAINNET_RPC_URL || process.env.ALCHEMY_RPC_URL || 'https://eth.llamarpc.com';
      provider = new ethers.JsonRpcProvider(rpcUrl);
    } catch (error) {
      return res.status(500).json({ error: 'Failed to create provider' });
    }

    const erc721ABI = [
      'function ownerOf(uint256 tokenId) view returns (address)',
      'function balanceOf(address owner) view returns (uint256)',
    ];
    const contract = new ethers.Contract(collectionAddress, erc721ABI, provider);
    
    // Check balance first
    const balance = await contract.balanceOf(ownerAddress);
    const balanceNum = Number(balance);
    
    console.log(`[Brute Force Test] Balance: ${balanceNum}, scanning token IDs 0-${maxTokenId}`);
    
    const foundTokens = [];
    const startTime = Date.now();
    
    // Scan in smaller batches
    for (let startId = 0; startId < maxTokenId && foundTokens.length < balanceNum; startId += 10) {
      const endId = Math.min(startId + 10, maxTokenId);
      const batch = [];
      
      for (let tokenId = startId; tokenId < endId; tokenId++) {
        batch.push(
          contract.ownerOf(tokenId)
            .then(owner => ({ tokenId, owner: owner.toLowerCase() }))
            .catch(() => ({ tokenId, owner: null }))
        );
      }
      
      const results = await Promise.all(batch);
      for (const { tokenId, owner } of results) {
        if (owner && owner === ownerAddress.toLowerCase()) {
          foundTokens.push(tokenId);
          console.log(`[Brute Force Test] ✓ Found token ${tokenId}`);
          if (foundTokens.length >= balanceNum) break;
        }
      }
      
      if (foundTokens.length >= balanceNum) break;
    }
    
    const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
    
    res.json({
      collection: collectionAddress,
      owner: ownerAddress,
      balance: balanceNum,
      scanned: maxTokenId,
      found: foundTokens,
      elapsed: `${elapsed}s`,
    });
  } catch (error) {
    console.error('[Brute Force Test] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * OPTIMIZED: Batch fetch NFTs from multiple collections
 * POST /api/nfts/batch
 * Body: { collections: [{ address, name }], ownerAddress, network }
 */
app.post('/api/nfts/batch', async (req, res) => {
  try {
    const { collections, ownerAddress, network = 'mainnet' } = req.body;

    if (!collections || !Array.isArray(collections) || collections.length === 0) {
      return res.status(400).json({ error: 'collections array is required' });
    }

    if (!ethers.isAddress(ownerAddress)) {
      return res.status(400).json({ error: 'Invalid owner address' });
    }

    // Get provider
    let provider = null;
    try {
      const rpcUrl = process.env.MAINNET_RPC_URL || process.env.ALCHEMY_RPC_URL;
      if (rpcUrl) {
        provider = new ethers.JsonRpcProvider(rpcUrl);
      } else {
        console.log('[Batch Fetch] Using public Ethereum RPC as fallback');
        provider = new ethers.JsonRpcProvider('https://eth.llamarpc.com');
      }
    } catch (error) {
      return res.status(500).json({ error: 'Failed to create provider' });
    }

    console.log(`[Batch API] Fetching NFTs for ${collections.length} collections, owner: ${ownerAddress}`);
    
    // Use optimized batch fetch
    const nfts = await Promise.race([
      batchFetchNFTs(collections, ownerAddress, provider),
      new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Batch NFT fetch timed out after 120 seconds')), 120000)
      )
    ]);

    // Optionally fetch metadata for each NFT
    const nftsWithMetadata = await Promise.all(
      nfts.map(async (nft) => {
        let metadata = null;
        let image = null;

        if (nft.tokenUri) {
          try {
            metadata = await fetchNFTMetadata(nft.tokenUri);
            if (metadata) {
              image = metadata.image || metadata.image_url || metadata.imageUrl;
              if (image?.startsWith('ipfs://')) {
                image = image.replace('ipfs://', 'https://ipfs.io/ipfs/');
              }
              // Handle nftstorage.link format
              if (image?.includes('.ipfs.nftstorage.link')) {
                const match = image.match(/https?:\/\/([a-zA-Z0-9]+)\.ipfs\.nftstorage\.link\/(.+)/);
                if (match) {
                  const [, ipfsHash, path] = match;
                  image = `https://ipfs.io/ipfs/${ipfsHash}/${path}`;
                  console.log(`[Batch API] Converted nftstorage.link URL: ${image}`);
                }
              }
            }
          } catch (error) {
            console.error(`[Batch API] Error fetching metadata for token ${nft.tokenId}:`, error.message);
          }
        }

        let finalImage = image || nft.image;
        if (finalImage?.startsWith('ipfs://')) {
          finalImage = finalImage.replace('ipfs://', 'https://ipfs.io/ipfs/');
        }
        // Handle nftstorage.link format (convert to standard IPFS gateway)
        if (finalImage?.includes('.ipfs.nftstorage.link')) {
          // Match: https://HASH.ipfs.nftstorage.link/PATH
          const match = finalImage.match(/https?:\/\/([a-zA-Z0-9]+)\.ipfs\.nftstorage\.link\/(.+)$/);
          if (match) {
            const [, ipfsHash, path] = match;
            finalImage = `https://ipfs.io/ipfs/${ipfsHash}/${path}`;
            console.log(`[Batch API] Converted nftstorage.link finalImage URL: ${finalImage}`);
          } else {
            console.warn(`[Batch API] Could not parse nftstorage.link finalImage URL: ${finalImage}`);
          }
        }
        
        return {
          ...nft,
          name: nft.name || metadata?.name || `#${nft.tokenId}`,
          description: nft.description || metadata?.description,
          image: finalImage,
          metadata: metadata || nft.metadata,
        };
      })
    );

    console.log(`[Batch API] Returning ${nftsWithMetadata.length} NFTs with metadata`);
    res.json(nftsWithMetadata);
  } catch (error) {
    console.error('[Batch API] Error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * Fetch NFTs from a collection (OPTIMIZED version with direct blockchain queries)
 * GET /api/nfts/:collectionAddress/:ownerAddress?network=mainnet
 */
app.get('/api/nfts/:collectionAddress/:ownerAddress', async (req, res) => {
  try {
    const { collectionAddress, ownerAddress } = req.params;
    const network = req.query.network || 'mainnet';

    // Validate addresses
    if (!ethers.isAddress(collectionAddress)) {
      return res.status(400).json({ error: 'Invalid collection address' });
    }

    if (!ethers.isAddress(ownerAddress)) {
      return res.status(400).json({ error: 'Invalid owner address' });
    }

    // Get provider if available (for contract calls)
    let provider = null;
    try {
      const rpcUrl = process.env.MAINNET_RPC_URL || process.env.ALCHEMY_RPC_URL;
      if (rpcUrl) {
        provider = new ethers.JsonRpcProvider(rpcUrl);
      } else {
        // Fallback to public RPC (slower but works for contract calls)
        console.log('[NFT Fetch] Using public Ethereum RPC as fallback');
        provider = new ethers.JsonRpcProvider('https://eth.llamarpc.com');
      }
    } catch (error) {
      console.error('Provider creation failed, will use API only:', error);
    }

    console.log(`[API] Fetching NFTs for collection: ${collectionAddress}, owner: ${ownerAddress}, network: ${network}`);
    
    // Try optimized contract method first if provider available
    let nfts = [];
    if (provider) {
      try {
        console.log(`[API] Trying optimized direct blockchain query...`);
        nfts = await Promise.race([
          optimizedFetchNFTsViaContract(collectionAddress, ownerAddress, provider),
          new Promise((_, reject) => 
            setTimeout(() => reject(new Error('Optimized fetch timed out')), 15000)
          )
        ]);
        console.log(`[API] Optimized method found ${nfts.length} NFTs`);
      } catch (error) {
        console.log(`[API] Optimized method failed: ${error.message}, falling back to standard method...`);
        // Fall through to standard method
      }
    }

    // Fallback to standard method if optimized didn't work or provider not available
    if (nfts.length === 0) {
      console.log(`[API] Using standard NFT fetch method...`);
      nfts = await Promise.race([
        fetchNFTs(collectionAddress, ownerAddress, network, provider),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('NFT fetch timed out after 90 seconds')), 90000)
        )
      ]);
    }
    
    console.log(`[API] Raw NFT fetch result: ${nfts.length} NFTs found`);

    // Optionally fetch metadata for each NFT
    const nftsWithMetadata = await Promise.all(
      nfts.map(async (nft) => {
        let metadata = null;
        let image = null;

        if (nft.tokenUri) {
          try {
            console.log(`[API] Fetching metadata for token ${nft.tokenId} from: ${nft.tokenUri}`);
            metadata = await fetchNFTMetadata(nft.tokenUri);
            if (metadata) {
              console.log(`[API] Metadata received for token ${nft.tokenId}:`, {
                hasImage: !!metadata.image,
                hasImageUrl: !!metadata.image_url,
                hasImageUrl2: !!metadata.imageUrl,
                metadataKeys: Object.keys(metadata)
              });
              image = metadata.image || metadata.image_url || metadata.imageUrl;
              // Handle IPFS images
              if (image?.startsWith('ipfs://')) {
                image = image.replace('ipfs://', 'https://ipfs.io/ipfs/');
              }
              // Handle nftstorage.link format (bafy...ipfs.nftstorage.link/path -> ipfs.io/ipfs/bafy.../path)
              if (image?.includes('.ipfs.nftstorage.link')) {
                // Match: https://HASH.ipfs.nftstorage.link/PATH
                const match = image.match(/https?:\/\/([a-zA-Z0-9]+)\.ipfs\.nftstorage\.link\/(.+)$/);
                if (match) {
                  const [, ipfsHash, path] = match;
                  image = `https://ipfs.io/ipfs/${ipfsHash}/${path}`;
                  console.log(`[API] Converted nftstorage.link URL: ${image}`);
                } else {
                  console.warn(`[API] Could not parse nftstorage.link URL: ${image}`);
                }
              }
              console.log(`[API] Extracted image URL for token ${nft.tokenId}: ${image || 'NONE'}`);
            } else {
              console.warn(`[API] No metadata returned for token ${nft.tokenId}`);
            }
          } catch (error) {
            console.error(`[API] Error fetching metadata for token ${nft.tokenId}:`, error.message);
            console.error(`[API] Error stack:`, error.stack);
          }
        } else {
          console.warn(`[API] No tokenUri for token ${nft.tokenId}`);
        }

        // Handle IPFS images if they come from Alchemy metadata
        let finalImage = image || nft.image;
        console.log(`[API] Processing image for token ${nft.tokenId}:`, {
          fromMetadata: !!image,
          fromNft: !!nft.image,
          imageValue: image || nft.image
        });
        if (finalImage?.startsWith('ipfs://')) {
          finalImage = finalImage.replace('ipfs://', 'https://ipfs.io/ipfs/');
        }
        // Handle nftstorage.link format (convert to standard IPFS gateway)
        if (finalImage?.includes('.ipfs.nftstorage.link')) {
          // Match: https://HASH.ipfs.nftstorage.link/PATH
          const match = finalImage.match(/https?:\/\/([a-zA-Z0-9]+)\.ipfs\.nftstorage\.link\/(.+)$/);
          if (match) {
            const [, ipfsHash, path] = match;
            finalImage = `https://ipfs.io/ipfs/${ipfsHash}/${path}`;
            console.log(`[API] Converted nftstorage.link finalImage URL: ${finalImage}`);
          } else {
            console.warn(`[API] Could not parse nftstorage.link finalImage URL: ${finalImage}`);
          }
        }
        
        // Log final image URL
        if (!finalImage) {
          console.warn(`[API] ⚠️ Token ${nft.tokenId} has NO image URL!`, {
            collection: nft.collection,
            tokenUri: nft.tokenUri,
            metadataImage: image,
            nftImage: nft.image
          });
        } else {
          console.log(`[API] ✓ Token ${nft.tokenId} final image URL: ${finalImage}`);
        }
        
        return {
          ...nft,
          name: nft.name || metadata?.name || `#${nft.tokenId}`,
          description: nft.description || metadata?.description,
          image: finalImage,
          metadata: metadata || nft.metadata,
        };
      })
    );

    console.log(`[API] Returning ${nftsWithMetadata.length} NFTs with metadata`);
    res.json(nftsWithMetadata);
  } catch (error) {
    console.error('[API] Error fetching NFTs:', error);
    console.error('[API] Error stack:', error.stack);
    res.status(500).json({ error: error.message, details: process.env.NODE_ENV === 'development' ? error.stack : undefined });
  }
});

/**
 * Check NFT eligibility
 * GET /api/check-eligibility/:collectionAddress/:tokenId?network=mainnet
 */
app.get('/api/check-eligibility/:collectionAddress/:tokenId', async (req, res) => {
  try {
    const { collectionAddress, tokenId } = req.params;
    const network = req.query.network || 'mainnet';
    const snapshotRegistryAddress = req.query.registry || process.env.SNAPSHOT_REGISTRY_ADDRESS;

    if (!snapshotRegistryAddress) {
      return res.status(400).json({ error: 'SnapshotRegistry address not configured' });
    }

    // This would require contract interaction
    // For now, return a placeholder
    res.json({
      eligible: false,
      message: 'Configure SnapshotRegistry address to check eligibility',
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`Backend server running on port ${PORT}`);
  console.log(`Etherscan API: ${process.env.ETHERSCAN_API_KEY ? '✓ Configured' : '✗ Not configured'}`);
  console.log(`Alchemy API: ${process.env.ALCHEMY_API_KEY ? '✓ Configured' : '✗ Not configured'}`);
});

