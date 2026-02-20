import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import axios from 'axios';
import './Wrap.css';
import { CONFIG, CHAINS, CHAIN_ORDER } from '../config';
import { getCollections } from '../config/collections';
import NFTGrid from '../components/NFTGrid';

const SNAPSHOT_REGISTRY_ADDRESS = CONFIG.snapshotRegistry;
const WRAPPER_FACTORY_ADDRESS = CONFIG.wrapperFactory;

function Wrap() {
  const [account, setAccount] = useState(null);
  const [provider, setProvider] = useState(null);
  const [nfts, setNfts] = useState([]); // Original/unwrapped NFTs
  const [wrappedNFTs, setWrappedNFTs] = useState([]); // Wrapped NFTs
  const [selectedNFTs, setSelectedNFTs] = useState(new Set());
  const [selectedNFT, setSelectedNFT] = useState(null);
  const [wrappedPreview, setWrappedPreview] = useState(null); // Wrapped preview image for main selected { baseImage, chainId }
  const [wrappedPreviews, setWrappedPreviews] = useState(new Map()); // Map of tokenId -> wrapped preview for all selected { baseImage, chainId }
  const [selectedChains, setSelectedChains] = useState(new Map()); // Map of tokenId -> chainId for selected chain per NFT
  const [baseWrappedImages, setBaseWrappedImages] = useState(new Map()); // Map of tokenId -> base wrapped image (without overlay)
  const [loading, setLoading] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [previewModalImage, setPreviewModalImage] = useState(null);
  const [previewModalTokenId, setPreviewModalTokenId] = useState(null); // Track which NFT's preview is shown
  const [originalCollection, setOriginalCollection] = useState('');
  const [wrapperContract, setWrapperContract] = useState(null);
  const [availableCollections, setAvailableCollections] = useState([]);

  useEffect(() => {
    checkWalletConnection();
    loadAvailableCollections();
  }, []);

  // Reset preview states and NFTs when collection changes
  useEffect(() => {
    // Reset all preview-related state and NFTs when collection changes
    setSelectedNFT(null);
    setSelectedNFTs(new Set());
    setWrappedPreview(null);
    setWrappedPreviews(new Map());
    setBaseWrappedImages(new Map());
    setPreviewModalImage(null);
    setPreviewModalTokenId(null);
    setShowPreviewModal(false);
    setNfts([]); // Clear NFTs immediately when collection changes
    setWrappedNFTs([]); // Clear wrapped NFTs as well
    console.log('[Collection Change] Reset all preview states and NFTs');
  }, [originalCollection]);

  const loadAvailableCollections = () => {
    const collections = getCollections();
    setAvailableCollections(collections);
  };

  const checkWalletConnection = async () => {
    if (window.ethereum) {
      const accounts = await window.ethereum.request({ method: 'eth_accounts' });
      if (accounts.length > 0) {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const signer = await provider.getSigner();
        setProvider(provider);
        setAccount(await signer.getAddress());
      }
    }
  };

  const connectWallet = async () => {
    if (!window.ethereum) {
      alert('Please install MetaMask!');
      return;
    }

    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      await provider.send('eth_requestAccounts', []);
      const signer = await provider.getSigner();
      setAccount(await signer.getAddress());
      setProvider(provider);
    } catch (error) {
      console.error('Error connecting wallet:', error);
      alert('Failed to connect wallet');
    }
  };

  const loadNFTs = async () => {
    if (!account) {
      console.log('Cannot load NFTs: missing account', { account });
      return;
    }

    // Handle "All" collection selection
    const isAllCollections = originalCollection === 'ALL';
    
    if (!originalCollection || (!isAllCollections && !ethers.isAddress(originalCollection))) {
      console.log('Cannot load NFTs: missing or invalid collection selection');
      return;
    }

    console.log('Loading NFTs for:', { collection: originalCollection, account, isAllCollections });
    // Clear previous NFTs immediately to prevent showing old data
    setNfts([]);
    setWrappedNFTs([]);
    setLoading(true);
    
    try {
      let allFetchedNFTs = [];
      
      if (isAllCollections) {
        // OPTIMIZED: Use batch API endpoint for faster direct blockchain queries
        console.log(`Loading NFTs from ALL ${availableCollections.length} collections using optimized batch fetch...`);
        
        try {
          // Use new batch endpoint that queries blockchain directly in parallel
          const batchResponse = await axios.post(
            `${CONFIG.backendUrl}/api/nfts/batch`,
            {
              collections: availableCollections,
              ownerAddress: account,
              network: 'mainnet'
            },
            {
              timeout: 120000, // 2 minutes for all collections
              headers: {
                'Content-Type': 'application/json'
              }
            }
          );
          
          const batchNFTs = batchResponse.data || [];
          console.log(`✓ Batch fetch complete: Found ${batchNFTs.length} NFTs across all collections`);
          
          // Filter NFTs to ensure they belong to our collection list
          const collectionAddresses = new Set(availableCollections.map(c => c.address.toLowerCase()));
          const filteredNFTs = batchNFTs.filter(nft => {
            const nftCollection = (nft.collection || nft.collectionAddress || '').toLowerCase();
            const belongs = collectionAddresses.has(nftCollection);
            if (!belongs) {
              console.warn(`[Frontend] Filtering out NFT ${nft.tokenId} - collection ${nftCollection} not in list`);
            }
            return belongs;
          });
          
          console.log(`✓ Filtered to ${filteredNFTs.length} NFTs from our collections (removed ${batchNFTs.length - filteredNFTs.length} that don't belong)`);
          
          // Check eligibility for all NFTs
          const nftsWithEligibility = await Promise.all(
            filteredNFTs.map(async (nft) => {
              let eligible = true; // Default to eligible if no registry
              if (provider && SNAPSHOT_REGISTRY_ADDRESS && SNAPSHOT_REGISTRY_ADDRESS !== '0x...') {
                try {
                  eligible = await isEligible(nft.tokenId);
                } catch (error) {
                  console.error(`Error checking eligibility for token ${nft.tokenId}:`, error);
                  eligible = true; // Default to eligible on error
                }
              }
              return {
                ...nft,
                eligible: eligible,
              };
            })
          );
          
          allFetchedNFTs = nftsWithEligibility;
          console.log(`✓ Loaded NFTs from all collections: ${allFetchedNFTs.length} total NFTs`);
          // Set NFTs immediately for batch fetch and return early
          setNfts(allFetchedNFTs);
          setLoading(false);
          
          // Load wrapped NFTs (if needed)
          setWrappedNFTs([]);
          setWrapperContract(null);
          
          return; // Exit early - don't process further
        } catch (error) {
          console.error('Batch fetch failed, falling back to individual requests:', error.message);
          
          // Fallback to individual requests if batch fails
          const BATCH_SIZE = 5; // Larger batch size for fallback
          const BATCH_DELAY = 500; // Shorter delay
          
          allFetchedNFTs = [];
          
          for (let i = 0; i < availableCollections.length; i += BATCH_SIZE) {
            const batch = availableCollections.slice(i, i + BATCH_SIZE);
            const batchNumber = Math.floor(i / BATCH_SIZE) + 1;
            const totalBatches = Math.ceil(availableCollections.length / BATCH_SIZE);
            console.log(`Processing batch ${batchNumber} of ${totalBatches} (${batch.length} collections)...`);
            
            const batchPromises = batch.map(async (collection) => {
              try {
                const apiUrl = `${CONFIG.backendUrl}/api/nfts/${collection.address}/${account}?network=mainnet`;
                const response = await axios.get(apiUrl, { timeout: 60000 });
                const nfts = response.data || [];
                
                // Filter to ensure NFTs belong to this collection
                const filteredNFTs = nfts.filter(nft => {
                  const nftCollection = (nft.collection || nft.collectionAddress || collection.address || '').toLowerCase();
                  const matches = nftCollection === collection.address.toLowerCase();
                  if (!matches) {
                    console.warn(`[Fallback] Filtering out NFT ${nft.tokenId} - collection mismatch`);
                  }
                  return matches;
                });
                
                return filteredNFTs.map(nft => ({
                  ...nft,
                  collectionName: collection.name,
                  collectionAddress: collection.address,
                }));
              } catch (error) {
                console.error(`✗ Error fetching from ${collection.name}:`, error.message);
                return [];
              }
            });
            
            const batchResults = await Promise.all(batchPromises);
            const batchNFTs = batchResults.flat();
            
            // Check eligibility
            const batchNFTsWithEligibility = await Promise.all(
              batchNFTs.map(async (nft) => {
                let eligible = true;
                if (provider && SNAPSHOT_REGISTRY_ADDRESS && SNAPSHOT_REGISTRY_ADDRESS !== '0x...') {
                  try {
                    eligible = await isEligible(nft.tokenId);
                  } catch (error) {
                    eligible = true;
                  }
                }
                return { ...nft, eligible };
              })
            );
            
            allFetchedNFTs = allFetchedNFTs.concat(batchNFTsWithEligibility);
            setNfts([...allFetchedNFTs]);
            console.log(`📊 Progress: ${allFetchedNFTs.length} NFTs loaded so far`);
            
            if (i + BATCH_SIZE < availableCollections.length) {
              await new Promise(resolve => setTimeout(resolve, BATCH_DELAY));
            }
          }
          // Set final NFTs for fallback "All Collections" - this should already be done progressively
          // but ensure it's set here as well
          if (allFetchedNFTs.length > 0) {
            setNfts(allFetchedNFTs);
            console.log(`✓ Fallback complete: ${allFetchedNFTs.length} NFTs loaded from all collections`);
          }
          setLoading(false);
        }
      } else {
        // Fetch NFTs from single collection
        const apiUrl = `${CONFIG.backendUrl}/api/nfts/${originalCollection}/${account}?network=mainnet`;
        console.log('Fetching from:', apiUrl);
        
        const response = await axios.get(apiUrl, { 
          timeout: 60000, // Increased timeout to 60 seconds
          headers: {
            'Content-Type': 'application/json'
          }
        });
        console.log('NFT fetch response:', response.data);
        
        allFetchedNFTs = response.data || [];
        
        // Log image URLs for debugging
        allFetchedNFTs.forEach(nft => {
          console.log(`[Load] NFT ${nft.tokenId}:`, {
            name: nft.name,
            image: nft.image,
            hasImage: !!nft.image,
            imageType: nft.image ? (nft.image.startsWith('data:') ? 'data-uri' : 'url') : 'none',
            collectionName: nft.collectionName,
          });
        });
        
        // Add collection name if found
        const collectionInfo = availableCollections.find(
          c => c.address.toLowerCase() === originalCollection.toLowerCase()
        );
        if (collectionInfo) {
          allFetchedNFTs = allFetchedNFTs.map(nft => ({
            ...nft,
            collectionName: collectionInfo.name,
            collectionAddress: originalCollection,
          }));
        }
        
        console.log(`Found ${allFetchedNFTs.length} NFTs from single collection`);
      }
      
      if (allFetchedNFTs.length === 0) {
        console.warn('No NFTs found');
        setNfts([]);
        setLoading(false);
        if (isAllCollections) {
          alert('No NFTs found from any collection in the list.\n\nMake sure you own NFTs from at least one of the available collections.');
        } else {
          alert('No NFTs found for this collection and wallet address.\n\nMake sure:\n1. You own NFTs from this collection\n2. The collection address is correct\n3. API keys are configured in the backend');
        }
        return;
      }
      
      // Check eligibility for each NFT (if snapshot registry is available)
      // Only do this for single collection (not "All Collections" which is already handled above)
      if (!isAllCollections && allFetchedNFTs.length > 0) {
        console.log(`[Load] Checking eligibility for ${allFetchedNFTs.length} NFTs from single collection...`);
        const nftsWithEligibility = await Promise.all(
          allFetchedNFTs.map(async (nft) => {
            let eligible = true; // Default to eligible if no registry
            if (provider && SNAPSHOT_REGISTRY_ADDRESS && SNAPSHOT_REGISTRY_ADDRESS !== '0x...') {
              try {
                eligible = await isEligible(nft.tokenId);
              } catch (error) {
                console.error(`Error checking eligibility for token ${nft.tokenId}:`, error);
                eligible = true; // Default to eligible on error
              }
            }
            
            return {
              ...nft,
              eligible: eligible !== false, // Ensure boolean
            };
          })
        );
        
        console.log(`[Load] Loaded ${nftsWithEligibility.length} NFTs with eligibility status`);
        console.log(`[Load] NFTs with eligibility:`, nftsWithEligibility.map(n => ({ tokenId: n.tokenId, eligible: n.eligible })));
        setNfts(nftsWithEligibility);
        setLoading(false);
      } else if (!isAllCollections && allFetchedNFTs.length === 0) {
        // No NFTs found for single collection
        setNfts([]);
        setLoading(false);
      }
      // For "All Collections", NFTs are already set in the batch fetch or fallback code above
      
      // Load wrapped NFTs for all collections (if wrapper contracts exist)
      // For "All Collections", we'd need to check each collection's wrapper contract
      // For now, only load wrapped NFTs for single collection mode
      if (!isAllCollections) {
        checkWrapperContract();
      } else {
        // For "All Collections", we could load wrapped NFTs from all wrapper contracts
        // But for now, just clear wrapped NFTs
        setWrappedNFTs([]);
      }
    } catch (error) {
      console.error('Error loading NFTs:', error);
      console.error('Error details:', {
        message: error.message,
        response: error.response?.data,
        status: error.response?.status,
        url: error.config?.url,
      });
      
      // Show user-friendly error
      if (error.response?.status === 400) {
        alert('Invalid collection or wallet address');
      } else if (error.response?.status === 500) {
        alert('Error fetching NFTs. Make sure API keys are configured in backend.');
      } else {
        alert(`Failed to load NFTs: ${error.message}\n\nNote: Configure API keys (Alchemy or Etherscan) in backend/.env to enable NFT fetching.`);
      }
      
      // For demo/fallback, create placeholder NFTs
      const placeholders = Array.from({ length: 24 }, (_, i) => ({
        tokenId: i + 1,
        name: `NFT #${i + 1}`,
        image: null,
        eligible: false,
      }));
      setNfts(placeholders);
    } finally {
      setLoading(false);
    }
  };

  const checkWrapperContract = async () => {
    if (!provider || !originalCollection || originalCollection === 'ALL') return;
    
    // Check if contracts are deployed
    if (!WRAPPER_FACTORY_ADDRESS || WRAPPER_FACTORY_ADDRESS === '0x...') {
      return;
    }
    
    try {
      const factory = new ethers.Contract(
        WRAPPER_FACTORY_ADDRESS,
        ['function getWrapper(address) view returns (address)'],
        provider
      );
      const wrapperAddress = await factory.getWrapper(originalCollection);
      if (wrapperAddress && wrapperAddress !== ethers.ZeroAddress) {
        setWrapperContract(wrapperAddress);
        // Load wrapped NFTs for this wrapper contract
        loadWrappedNFTs(wrapperAddress);
      } else {
        setWrappedNFTs([]);
      }
    } catch (error) {
      console.error('Error checking wrapper contract:', error);
      setWrappedNFTs([]);
    }
  };

  const loadWrappedNFTs = async (wrapperAddress = null) => {
    if (!account || !provider) {
      setWrappedNFTs([]);
      return;
    }
    
    const wrapperToUse = wrapperAddress || wrapperContract;
    if (!wrapperToUse || wrapperToUse === '0x...' || originalCollection === 'ALL') {
      setWrappedNFTs([]);
      return;
    }

    try {
      console.log(`[Wrapped NFTs] Loading wrapped NFTs from contract: ${wrapperToUse}`);
      
      // ERC-721 ABI for wrapper contract
      const erc721ABI = [
        'function balanceOf(address owner) view returns (uint256)',
        'function tokenOfOwnerByIndex(address owner, uint256 index) view returns (uint256)',
        'function tokenURI(uint256 tokenId) view returns (string)',
      ];

      const contract = new ethers.Contract(wrapperToUse, erc721ABI, provider);
      const balance = await contract.balanceOf(account);
      const balanceNum = Number(balance);

      if (balanceNum === 0) {
        console.log(`[Wrapped NFTs] No wrapped NFTs found`);
        setWrappedNFTs([]);
        return;
      }

      // Fetch all wrapped token IDs in parallel
      const tokenIdPromises = [];
      for (let i = 0; i < balanceNum; i++) {
        tokenIdPromises.push(
          contract.tokenOfOwnerByIndex(account, i)
            .catch(() => null)
        );
      }

      const tokenIds = await Promise.all(tokenIdPromises);
      const validTokenIds = tokenIds.filter(id => id !== null).map(id => Number(id));

      // Fetch metadata for wrapped NFTs
      const wrappedNFTsList = await Promise.all(
        validTokenIds.map(async (tokenId) => {
          try {
            const tokenUri = await contract.tokenURI(tokenId);
            let metadata = null;
            let image = null;

            if (tokenUri) {
              try {
                // Fetch metadata from token URI
                const uri = tokenUri.startsWith('ipfs://') 
                  ? tokenUri.replace('ipfs://', 'https://ipfs.io/ipfs/')
                  : tokenUri;
                const response = await axios.get(uri, { timeout: 10000 });
                metadata = response.data;
                image = metadata.image || metadata.image_url;
                if (image?.startsWith('ipfs://')) {
                  image = image.replace('ipfs://', 'https://ipfs.io/ipfs/');
                }
              } catch (e) {
                console.error(`[Wrapped NFTs] Error fetching metadata for token ${tokenId}:`, e.message);
              }
            }

            return {
              tokenId,
              collection: wrapperToUse,
              owner: account,
              tokenUri,
              name: metadata?.name || `#${tokenId} (wrapped)`,
              image: image,
              metadata,
              wrapped: true,
              collectionName: `Wrapped ${originalCollection ? availableCollections.find(c => c.address.toLowerCase() === originalCollection.toLowerCase())?.name || '' : ''}`,
            };
          } catch (error) {
            console.error(`[Wrapped NFTs] Error processing token ${tokenId}:`, error.message);
            return null;
          }
        })
      );

      const validWrappedNFTs = wrappedNFTsList.filter(nft => nft !== null);
      console.log(`[Wrapped NFTs] Loaded ${validWrappedNFTs.length} wrapped NFTs`);
      setWrappedNFTs(validWrappedNFTs);
    } catch (error) {
      console.error('[Wrapped NFTs] Error loading wrapped NFTs:', error);
      setWrappedNFTs([]);
    }
  };

  const isEligible = async (tokenId) => {
    // If no snapshot registry is deployed, default to eligible (allow all NFTs)
    if (!provider || !originalCollection || originalCollection === 'ALL' || !SNAPSHOT_REGISTRY_ADDRESS || SNAPSHOT_REGISTRY_ADDRESS === '0x...') {
      return true; // Default to eligible when contracts aren't deployed
    }

    try {
      const snapshotRegistry = new ethers.Contract(
        SNAPSHOT_REGISTRY_ADDRESS,
        ['function isEligible(address, uint256) view returns (bool)'],
        provider
      );
      
      const eligible = await snapshotRegistry.isEligible(originalCollection, tokenId);
      console.log(`[Eligibility] Token ${tokenId} from ${originalCollection}: ${eligible ? 'eligible' : 'not eligible'}`);
      return eligible;
    } catch (error) {
      console.error('Error checking eligibility:', error);
      // Default to eligible on error (don't block users if contract check fails)
      return true;
    }
  };

  const handleNFTToggle = (tokenId) => {
    console.log(`[Toggle] handleNFTToggle called with tokenId:`, tokenId, typeof tokenId);
    console.log(`[Toggle] Available NFTs:`, nfts.map(n => ({ tokenId: n.tokenId, type: typeof n.tokenId, eligible: n.eligible })));
    
    // Convert tokenId to string for comparison
    const tokenIdStr = tokenId.toString();
    
    // Find NFT by matching tokenId (handle both string and number)
    const nft = nfts.find(n => {
      const nftTokenId = n.tokenId.toString();
      return nftTokenId === tokenIdStr;
    });
    
    console.log(`[Toggle] Found NFT:`, nft);
    
    if (!nft) {
      console.warn(`[Toggle] NFT not found for tokenId:`, tokenId);
      return;
    }
    
    if (!nft.eligible) {
      console.log(`[Toggle] NFT is not eligible:`, nft);
      alert('This NFT is not eligible for wrapping');
      return;
    }

    const newSelected = new Set(selectedNFTs);
    
    // If clicking on already selected NFT, deselect it
    if (newSelected.has(tokenIdStr)) {
      console.log(`[Toggle] Deselecting NFT:`, tokenIdStr);
      newSelected.delete(tokenIdStr);
      if (selectedNFT && selectedNFT.tokenId.toString() === tokenIdStr) {
        setSelectedNFT(null);
      }
    } else {
      // Add to selection and set as the main selected NFT (shown in preview)
      console.log(`[Toggle] Selecting NFT:`, tokenIdStr, nft);
      newSelected.add(tokenIdStr);
      setSelectedNFT(nft); // Show this NFT in the preview panel
      console.log(`[Toggle] Set selectedNFT to:`, nft);
    }
    
    setSelectedNFTs(newSelected);
    
    // Store the newly selected NFT and previous main NFT for use in setTimeout
    const isNewSelection = newSelected.has(tokenIdStr) && !selectedNFTs.has(tokenIdStr);
    const mainSelectedNFT = isNewSelection ? nft : (selectedNFT && newSelected.has(selectedNFT.tokenId.toString()) ? selectedNFT : null);
    const previousMainNFT = selectedNFT && selectedNFT.tokenId.toString() !== tokenIdStr && isNewSelection ? selectedNFT : null;
    
    // Generate base previews for all selected NFTs (including newly selected ones)
    // Use setTimeout to ensure state is updated first
    setTimeout(() => {
      // First, move the old main's preview if needed (do this synchronously in state update)
      if (previousMainNFT && previousMainNFT.tokenId) {
        const prevMainTokenId = previousMainNFT.tokenId.toString();
        setBaseWrappedImages(prev => {
          if (prev.has('main') && !prev.has(prevMainTokenId)) {
            console.log(`[Toggle] Moving previous main NFT preview from 'main' to tokenId ${prevMainTokenId}`);
            const prevMainBaseImage = prev.get('main');
            const newBase = new Map(prev);
            newBase.set(prevMainTokenId, prevMainBaseImage);
            newBase.delete('main');
            
            // Move preview state from wrappedPreview to wrappedPreviews
            if (wrappedPreview && wrappedPreview.baseImage) {
              const currentChain = selectedChains.get(prevMainTokenId) || 1;
              setWrappedPreviews(prevPreviews => {
                const newPreviews = new Map(prevPreviews);
                newPreviews.set(prevMainTokenId, {
                  baseImage: prevMainBaseImage,
                  chainId: currentChain
                });
                return newPreviews;
              });
            }
            
            return newBase;
          }
          return prev;
        });
      }
      
      // Then generate previews for all selected NFTs (after moving old main)
      setTimeout(() => {
        const allSelectedNFTs = Array.from(newSelected)
          .map(id => nfts.find(n => n.tokenId.toString() === id.toString()))
          .filter(Boolean);
        
        // Generate base previews for all selected NFTs (only if not already generated)
        allSelectedNFTs.forEach(selectedNft => {
          if (selectedNft.image) {
            const tokenIdStr = selectedNft.tokenId.toString();
            // Determine if this is the main selected NFT
            const isMainSelected = mainSelectedNFT && mainSelectedNFT.tokenId.toString() === tokenIdStr;
            const cacheKey = isMainSelected ? 'main' : tokenIdStr;
            const isNewlySelected = isNewSelection && tokenIdStr === (nft.tokenId.toString());
            
            // Check if preview exists using functional state update
            setBaseWrappedImages(currentBaseImages => {
              // Always generate for newly selected NFTs, or if cache doesn't exist
              const needsGeneration = isNewlySelected || !currentBaseImages.has(cacheKey);
              
              if (needsGeneration) {
                console.log(`[Toggle] Generating base preview for token ${tokenIdStr} (key: ${cacheKey}, isMain: ${isMainSelected}, isNew: ${isNewlySelected})`);
                if (isMainSelected) {
                  // Generate as main preview
                  generateBaseWrappedPreview(selectedNft.image, null);
                } else {
                  // Generate as additional NFT preview
                  generateBaseWrappedPreview(selectedNft.image, tokenIdStr);
                }
              } else {
                console.log(`[Toggle] Base preview already exists for token ${tokenIdStr} (key: ${cacheKey})`);
                // Update with current chain overlay
                const baseImage = currentBaseImages.get(cacheKey);
                const currentChain = selectedChains.get(tokenIdStr) || 1;
                if (isMainSelected) {
                  updatePreviewWithChain(baseImage, null, currentChain);
                } else {
                  updatePreviewWithChain(baseImage, tokenIdStr, currentChain);
                }
              }
              
              return currentBaseImages; // Return unchanged
            });
          }
        });
      }, 50); // Small delay to ensure state update completes
    }, 100);
    
    console.log(`[Toggle] Final state - Selected NFTs:`, Array.from(newSelected), `Main selected:`, selectedNFT?.tokenId);
  };

  // Update preview with chain overlay (no regeneration, just overlay swap)
  const updatePreviewWithChain = (baseImage, tokenId, chainId) => {
    if (tokenId) {
      setWrappedPreviews(prevPreviews => {
        const newPreviews = new Map(prevPreviews);
        newPreviews.set(tokenId.toString(), {
          baseImage: baseImage,
          chainId: chainId
        });
        return newPreviews;
      });
    } else {
      setWrappedPreview({
        baseImage: baseImage,
        chainId: chainId
      });
    }
  };

  // Generate base wrapped preview (without overlay) - only once per NFT
  const generateBaseWrappedPreview = async (imageUrl, tokenId = null) => {
    if (!imageUrl) {
      if (tokenId) {
        const newPreviews = new Map(wrappedPreviews);
        newPreviews.delete(tokenId.toString());
        setWrappedPreviews(newPreviews);
        const newBase = new Map(baseWrappedImages);
        newBase.delete(tokenId.toString());
        setBaseWrappedImages(newBase);
      } else {
        setWrappedPreview(null);
        setBaseWrappedImages(prev => {
          const newBase = new Map(prev);
          newBase.delete('main');
          return newBase;
        });
      }
      return;
    }

    const cacheKey = tokenId ? tokenId.toString() : 'main';
    
    // Check if base image already exists (using functional update to get current state)
    let foundInCache = false;
    setBaseWrappedImages(currentBaseImages => {
      if (currentBaseImages.has(cacheKey)) {
        console.log(`[Preview] Base image already exists for ${cacheKey}, using cached version`);
        const baseImage = currentBaseImages.get(cacheKey);
        const currentChain = tokenId ? (selectedChains.get(tokenId.toString()) || 1) : (selectedChains.get('main') || 1);
        // Use setTimeout to avoid state update conflicts
        setTimeout(() => {
          updatePreviewWithChain(baseImage, tokenId, currentChain);
        }, 0);
        foundInCache = true;
        return currentBaseImages; // Return unchanged
      }
      // Continue with generation below
      foundInCache = false;
      return currentBaseImages;
    });
    
    // If cache exists, don't generate
    if (foundInCache) {
      return;
    }

    if (tokenId) {
      // Generate base preview for a specific NFT (part of multiple selection)
      try {
        console.log(`[Preview] Generating BASE wrapped preview for token ${tokenId}...`);
        // Generate base image with chainId 1 (Ethereum) - no overlay
        const response = await axios.post(
          `${CONFIG.backendUrl}/api/preview`,
          {
            imageUrl: imageUrl,
            chainId: 1 // Always generate base with Ethereum (default)
          },
          { timeout: 120000 }
        );
        
        if (response.data && response.data.image) {
          // Store base image
          setBaseWrappedImages(prev => {
            const newBase = new Map(prev);
            newBase.set(tokenId.toString(), response.data.image);
            return newBase;
          });
          
          // Update preview with current chain
          const currentChain = selectedChains.get(tokenId.toString()) || 1;
          updatePreviewWithChain(response.data.image, tokenId, currentChain);
          console.log(`[Preview] Generated base wrapped preview for token ${tokenId} successfully`);
        }
      } catch (error) {
        console.error(`[Preview] Error generating base wrapped preview for token ${tokenId}:`, error);
        setWrappedPreviews(prevPreviews => {
          const newPreviews = new Map(prevPreviews);
          newPreviews.delete(tokenId.toString());
          return newPreviews;
        });
      }
    } else {
      // Generate base preview for the main selected NFT (single preview mode)
      setLoadingPreview(true);
      try {
        console.log(`[Preview] Generating BASE main preview...`);
        const response = await axios.post(
          `${CONFIG.backendUrl}/api/preview`,
          {
            imageUrl: imageUrl,
            chainId: 1 // Always generate base with Ethereum (default)
          },
          { timeout: 120000 }
        );
        
        if (response.data && response.data.image) {
          // Store base image
          setBaseWrappedImages(prev => {
            const newBase = new Map(prev);
            newBase.set('main', response.data.image);
            return newBase;
          });
          
          // Update preview with current chain
          const currentChain = selectedChains.get('main') || 1;
          updatePreviewWithChain(response.data.image, null, currentChain);
          console.log('[Preview] Generated base wrapped preview successfully');
        }
      } catch (error) {
        console.error('[Preview] Error generating base wrapped preview:', error);
        setWrappedPreview(null);
      } finally {
        setLoadingPreview(false);
      }
    }
  };
  
  // Handle chain selection for an NFT - just swap overlay, no regeneration
  const handleChainSelect = (tokenId, chainId) => {
    console.log(`[Chain Select] Token ${tokenId} -> Chain ${chainId} (just swapping overlay)`);
    
    // Update selected chain
    setSelectedChains(prev => {
      const newChains = new Map(prev);
      newChains.set(tokenId.toString(), chainId);
      return newChains;
    });
    
    // Just update the chain ID in the preview - no regeneration needed
    const tokenIdStr = tokenId.toString();
    const cacheKey = selectedNFT && selectedNFT.tokenId.toString() === tokenIdStr ? 'main' : tokenIdStr;
    const baseImage = baseWrappedImages.get(cacheKey);
    
    if (baseImage) {
      // Update preview with new chain (overlay will be applied via inline styles)
      if (selectedNFT && selectedNFT.tokenId.toString() === tokenIdStr) {
        updatePreviewWithChain(baseImage, null, chainId);
      } else {
        updatePreviewWithChain(baseImage, tokenIdStr, chainId);
      }
    } else {
      console.warn(`[Chain Select] No base image found for ${cacheKey}, cannot update overlay`);
    }
  };

  // Navigate chains with arrows
  const navigateChain = (tokenId, direction) => {
    const currentChainId = selectedChains.get(tokenId.toString()) || 1;
    const currentIndex = CHAIN_ORDER.indexOf(currentChainId);
    let newIndex = currentIndex + (direction === 'next' ? 1 : -1);
    
    if (newIndex < 0) newIndex = CHAIN_ORDER.length - 1;
    if (newIndex >= CHAIN_ORDER.length) newIndex = 0;
    
    const newChainId = CHAIN_ORDER[newIndex];
    handleChainSelect(tokenId, newChainId);
  };

  const handleWrap = async () => {
    if (!account || !wrapperContract || selectedNFTs.size === 0) {
      alert('Please connect wallet, select NFTs, and ensure wrapper contract exists');
      return;
    }

    if (!provider) {
      await connectWallet();
      return;
    }

    // Check if selected NFTs are eligible
    const selectedNFTsList = Array.from(selectedNFTs).map(id => {
      return nfts.find(n => n.tokenId.toString() === id.toString());
    }).filter(nft => nft && nft.eligible);

    if (selectedNFTsList.length === 0) {
      alert('No eligible NFTs selected for wrapping');
      return;
    }

    setLoading(true);
    try {
      const signer = await provider.getSigner();
      const wrapper = new ethers.Contract(
        wrapperContract,
        ['function batchWrapNFT(uint256[] calldata) payable', 'function wrapNFT(uint256) payable'],
        signer
      );

      const tokenIds = selectedNFTsList.map(nft => parseInt(nft.tokenId));
      const tx = tokenIds.length === 1
        ? await wrapper.wrapNFT(tokenIds[0], { value: ethers.parseEther('0.01') })
        : await wrapper.batchWrapNFT(tokenIds, { value: ethers.parseEther('0.01') });

      await tx.wait();
      alert(`Successfully wrapped ${tokenIds.length} NFT${tokenIds.length > 1 ? 's' : ''}!`);
      setSelectedNFTs(new Set());
      setSelectedNFT(null);
      setWrappedPreview(null);
      // Reload both original NFTs and wrapped NFTs
      await loadNFTs();
      await loadWrappedNFTs();
    } catch (error) {
      console.error('Error wrapping NFTs:', error);
      alert(`Failed to wrap NFTs: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  if (!account) {
    return (
      <div className="wrap-page">
        <div className="connect-prompt">
          <h1>Wrap NFT</h1>
          <p>Please connect your wallet to continue</p>
          <button onClick={connectWallet} className="btn btn-primary">
            Connect Wallet
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="wrap-page">
      <h1>Wrap NFT</h1>
      
      <div className="preview-panel">
        {/* Main Preview (First Selected NFT) */}
        {selectedNFT && (
          <div className="preview-item">
            <div className="sprite-frame preview-split">
              {/* Original NFT Preview (Left) */}
              <div className="nft-preview-container">
                <div className="preview-label">Original</div>
                <div className="nft-preview">
                  {selectedNFT.image ? (
                    <img src={selectedNFT.image} alt={selectedNFT.name} />
                  ) : (
                    <span>🫙</span>
                  )}
                </div>
              </div>
              
              {/* Arrow or separator */}
              <div className="preview-arrow">→</div>
              
              {/* Wrapped NFT Preview (Right) */}
              <div className="nft-preview-container wrapped-preview-container">
                <div className="preview-label">Wrapped</div>
                {loadingPreview && selectedNFT.tokenId.toString() === selectedNFT?.tokenId?.toString() ? (
                  <div className="nft-preview empty-preview wrapped-preview">
                    <div style={{ fontSize: '10px', opacity: 0.6 }}>Generating...</div>
                  </div>
                ) : wrappedPreview && wrappedPreview.baseImage ? (
                  <div 
                    className="nft-preview wrapped-preview clickable-preview"
                    data-chain-id={wrappedPreview.chainId || 1}
                    onClick={() => {
                      setPreviewModalImage(wrappedPreview.baseImage);
                      setPreviewModalTokenId(selectedNFT.tokenId.toString());
                      setShowPreviewModal(true);
                    }}
                    style={{ cursor: 'pointer' }}
                    title="Click to view larger preview"
                  >
                    <img src={wrappedPreview.baseImage} alt={`${selectedNFT.name} (wrapped)`} style={{ position: 'relative', zIndex: 1 }} />
                    {(() => {
                      const chainId = wrappedPreview.chainId || 1;
                      const chain = CHAINS[chainId] || CHAINS[1];
                      return (
                        <>
                          {/* Base overlay (always shown) */}
                          <div style={{
                            position: 'absolute',
                            top: 0,
                            left: 0,
                            right: 0,
                            bottom: 0,
                            width: '100%',
                            height: '100%',
                            backgroundImage: 'url(/containerOverlay.png)',
                            backgroundSize: 'cover',
                            backgroundPosition: 'center',
                            backgroundRepeat: 'no-repeat',
                            pointerEvents: 'none',
                            zIndex: 10
                          }}></div>
                          {/* Chain-specific cap overlay (only for non-Ethereum chains) */}
                          {chain.overlayCap && (
                            <div style={{
                              position: 'absolute',
                              top: 0,
                              left: 0,
                              right: 0,
                              bottom: 0,
                              width: '100%',
                              height: '100%',
                              backgroundImage: `url(${chain.overlayCap})`,
                              backgroundSize: 'cover',
                              backgroundPosition: 'center',
                              backgroundRepeat: 'no-repeat',
                              pointerEvents: 'none',
                              zIndex: 11
                            }}></div>
                          )}
                        </>
                      );
                    })()}
                  </div>
                ) : (
                  <div className="nft-preview empty-preview wrapped-preview">
                    <span style={{ fontSize: '32px', opacity: 0.5 }}>🫙</span>
                    <div style={{ fontSize: '10px', marginTop: '8px', opacity: 0.6 }}>Preview</div>
                  </div>
                )}
              </div>
            </div>
            <div className="meta">
              <div className="name">
                <span>{selectedNFT.name || `#${selectedNFT.tokenId}`}</span>
                {selectedNFT.eligible ? (
                  <span className="badge">Eligible</span>
                ) : (
                  <span className="badge" style={{ background: 'rgba(255, 0, 0, 0.1)', color: 'rgba(255, 0, 0, 0.8)' }}>Not Eligible</span>
                )}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                Token ID: {selectedNFT.tokenId}
              </div>
              {selectedNFT.collectionName && (
                <div style={{ fontSize: '10px', color: 'var(--muted)', fontStyle: 'italic', marginTop: '4px' }}>
                  {selectedNFT.collectionName}
                </div>
              )}
            </div>
            
            {/* Chain Selector */}
            {selectedNFT && (() => {
              const tokenIdStr = selectedNFT.tokenId.toString();
              const selectedChainId = selectedChains.get(tokenIdStr) || 1;
              const selectedChain = CHAINS[selectedChainId] || CHAINS[1];
              const chainColor = selectedChain.color ? `#${selectedChain.color.toString(16).padStart(6, '0')}` : '#627EEA';
              
              return (
                <div className="chain-selector-container">
                  <div className="chain-selector-label">Mint Chain:</div>
                  <div className="chain-selector-carousel">
                    <button 
                      className="chain-nav-btn chain-nav-left"
                      onClick={() => navigateChain(tokenIdStr, 'prev')}
                      aria-label="Previous chain"
                    >
                      ←
                    </button>
                    <div className="chain-selector-display">
                      <div 
                        className="chain-color-dot" 
                        style={{ backgroundColor: chainColor }}
                      />
                      <span className="chain-name-display">{selectedChain.name}</span>
                    </div>
                    <button 
                      className="chain-nav-btn chain-nav-right"
                      onClick={() => navigateChain(tokenIdStr, 'next')}
                      aria-label="Next chain"
                    >
                      →
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
        
        {/* Additional Selected NFTs (if multiple selected) */}
        {selectedNFTs.size > 1 && Array.from(selectedNFTs)
          .filter(tokenId => selectedNFT && tokenId !== selectedNFT.tokenId.toString())
          .map(tokenId => {
            const nft = nfts.find(n => n.tokenId.toString() === tokenId.toString());
            if (!nft) return null;
            const preview = wrappedPreviews.get(tokenId);
            return (
              <div key={tokenId} className="preview-item">
                <div className="sprite-frame preview-split">
                  {/* Original NFT Preview (Left) */}
                  <div className="nft-preview-container">
                    <div className="preview-label">Original</div>
                    <div className="nft-preview">
                      {nft.image ? (
                        <img src={nft.image} alt={nft.name} />
                      ) : (
                        <span>🫙</span>
                      )}
                    </div>
                  </div>
                  
                  {/* Arrow or separator */}
                  <div className="preview-arrow">→</div>
                  
                  {/* Wrapped NFT Preview (Right) */}
                  <div className="nft-preview-container wrapped-preview-container">
                    <div className="preview-label">Wrapped</div>
                    {preview && preview.baseImage ? (
                      <div 
                        className="nft-preview wrapped-preview clickable-preview"
                        data-chain-id={preview.chainId || 1}
                        onClick={() => {
                          setPreviewModalImage(preview.baseImage);
                          setPreviewModalTokenId(tokenId);
                          setShowPreviewModal(true);
                        }}
                        style={{ cursor: 'pointer' }}
                        title="Click to view larger preview"
                      >
                        <img src={preview.baseImage} alt={`${nft.name} (wrapped)`} style={{ position: 'relative', zIndex: 1 }} />
                        {(() => {
                          const chainId = preview.chainId || 1;
                          const chain = CHAINS[chainId] || CHAINS[1];
                          return (
                            <>
                              {/* Base overlay (always shown) */}
                              <div style={{
                                position: 'absolute',
                                top: 0,
                                left: 0,
                                right: 0,
                                bottom: 0,
                                width: '100%',
                                height: '100%',
                                backgroundImage: 'url(/containerOverlay.png)',
                                backgroundSize: 'cover',
                                backgroundPosition: 'center',
                                backgroundRepeat: 'no-repeat',
                                pointerEvents: 'none',
                                zIndex: 10
                              }}></div>
                              {/* Chain-specific cap overlay (only for non-Ethereum chains) */}
                              {chain.overlayCap && (
                                <div style={{
                                  position: 'absolute',
                                  top: 0,
                                  left: 0,
                                  right: 0,
                                  bottom: 0,
                                  width: '100%',
                                  height: '100%',
                                  backgroundImage: `url(${chain.overlayCap})`,
                                  backgroundSize: 'cover',
                                  backgroundPosition: 'center',
                                  backgroundRepeat: 'no-repeat',
                                  pointerEvents: 'none',
                                  zIndex: 11
                                }}></div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    ) : (
                      <div className="nft-preview empty-preview wrapped-preview">
                        <span style={{ fontSize: '32px', opacity: 0.5 }}>🫙</span>
                        <div style={{ fontSize: '10px', marginTop: '8px', opacity: 0.6 }}>Preview</div>
                      </div>
                    )}
                  </div>
                </div>
                <div className="meta">
                  <div className="name">
                    <span>{nft.name || `#${nft.tokenId}`}</span>
                    {nft.eligible ? (
                      <span className="badge">Eligible</span>
                    ) : (
                      <span className="badge" style={{ background: 'rgba(255, 0, 0, 0.1)', color: 'rgba(255, 0, 0, 0.8)' }}>Not Eligible</span>
                    )}
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                    Token ID: {nft.tokenId}
                  </div>
                  {nft.collectionName && (
                    <div style={{ fontSize: '10px', color: 'var(--muted)', fontStyle: 'italic', marginTop: '4px' }}>
                      {nft.collectionName}
                    </div>
                  )}
                </div>
                
                {/* Chain Selector */}
                {(() => {
                  const selectedChainId = selectedChains.get(tokenId) || 1;
                  const selectedChain = CHAINS[selectedChainId] || CHAINS[1];
                  const chainColor = selectedChain.color ? `#${selectedChain.color.toString(16).padStart(6, '0')}` : '#627EEA';
                  
                  return (
                    <div className="chain-selector-container">
                      <div className="chain-selector-label">Mint Chain:</div>
                      <div className="chain-selector-carousel">
                        <button 
                          className="chain-nav-btn chain-nav-left"
                          onClick={() => navigateChain(tokenId, 'prev')}
                          aria-label="Previous chain"
                        >
                          ←
                        </button>
                        <div className="chain-selector-display">
                          <div 
                            className="chain-color-dot" 
                            style={{ backgroundColor: chainColor }}
                          />
                          <span className="chain-name-display">{selectedChain.name}</span>
                        </div>
                        <button 
                          className="chain-nav-btn chain-nav-right"
                          onClick={() => navigateChain(tokenId, 'next')}
                          aria-label="Next chain"
                        >
                          →
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        
        {!selectedNFT && (
          <div className="preview-item">
            <div className="sprite-frame preview-split">
              <div className="nft-preview-container">
                <div className="preview-label">Original</div>
                <div className="nft-preview empty-preview">?</div>
              </div>
              <div className="preview-arrow">→</div>
              <div className="nft-preview-container wrapped-preview-container">
                <div className="preview-label">Wrapped</div>
                <div className="nft-preview empty-preview wrapped-preview">?</div>
              </div>
            </div>
            <div className="meta">
              <div className="name">
                <span>No NFT selected</span>
              </div>
            </div>
          </div>
        )}
        <div className="meta">
          <div className="name">
            {selectedNFT ? (
              <>
                <span>{selectedNFT.name || `#${selectedNFT.tokenId}`}</span>
                {selectedNFT.eligible ? (
                  <span className="badge">Eligible</span>
                ) : (
                  <span className="badge" style={{ background: 'rgba(255, 0, 0, 0.1)', color: 'rgba(255, 0, 0, 0.8)' }}>Not Eligible</span>
                )}
              </>
            ) : (
              <span>No NFT selected</span>
            )}
          </div>
          {selectedNFT && (
            <>
              <div style={{ fontSize: '11px', color: 'var(--muted)' }}>
                Token ID: {selectedNFT.tokenId}
              </div>
              {selectedNFT.collectionName && (
                <div style={{ fontSize: '10px', color: 'var(--muted)', fontStyle: 'italic', marginTop: '4px' }}>
                  {selectedNFT.collectionName}
                </div>
              )}
            </>
          )}
        </div>
        
        {/* Wrap Button */}
        {selectedNFTs.size > 0 && wrapperContract && (
          <button 
            onClick={handleWrap} 
            className="btn btn-primary" 
            disabled={loading || originalCollection === 'ALL'}
            style={{ width: '100%', marginTop: '12px' }}
          >
            {loading ? 'Wrapping...' : `Wrap ${selectedNFTs.size} NFT${selectedNFTs.size > 1 ? 's' : ''}`}
          </button>
        )}
        {selectedNFTs.size > 0 && !wrapperContract && (
          <div style={{ 
            marginTop: '12px', 
            padding: '8px', 
            background: 'rgba(255, 0, 0, 0.1)', 
            borderRadius: '6px', 
            fontSize: '11px', 
            color: 'rgba(255, 0, 0, 0.8)',
            textAlign: 'center'
          }}>
            Wrapper contract not found
          </div>
        )}
      </div>

      <div className="right-area">
        <div className="collection-input">
          <label>Select Collection:</label>
          {availableCollections.length > 0 ? (
            <select
              value={originalCollection}
              onChange={(e) => {
                setOriginalCollection(e.target.value);
                // Auto-load NFTs when collection is selected (if wallet is connected)
                if (e.target.value && account) {
                  setTimeout(() => loadNFTs(), 100);
                } else {
                  setNfts([]);
                }
              }}
              className="collection-address"
              style={{ marginBottom: '8px' }}
            >
              <option value="">-- Select a collection --</option>
              <option value="ALL">🌟 All Collections (Show all NFTs)</option>
              {availableCollections.map((collection, idx) => (
                <option key={idx} value={collection.address}>
                  {collection.name} ({collection.address.slice(0, 6)}...{collection.address.slice(-4)})
                </option>
              ))}
            </select>
          ) : null}
          <label style={{ marginTop: '8px', marginBottom: '4px' }}>Or Enter Address Manually:</label>
          <input
            type="text"
            value={originalCollection}
            onChange={(e) => {
              setOriginalCollection(e.target.value);
              // Auto-load NFTs when collection is manually entered (if wallet is connected)
              if (e.target.value && account && ethers.isAddress(e.target.value)) {
                setTimeout(() => loadNFTs(), 100);
              } else if (!e.target.value) {
                setNfts([]);
              }
            }}
            placeholder="0x..."
            className="collection-address"
          />
          <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
            <button onClick={loadNFTs} className="btn btn-primary" disabled={loading || !originalCollection || originalCollection === ''}>
              {loading ? 'Loading...' : originalCollection === 'ALL' ? 'Load All NFTs' : 'Load NFTs'}
            </button>
            {originalCollection && originalCollection !== 'ALL' && availableCollections.find(c => c.address.toLowerCase() === originalCollection.toLowerCase()) && (
              <div style={{ display: 'flex', alignItems: 'center', fontSize: '11px', color: 'var(--muted)', fontStyle: 'italic' }}>
                {availableCollections.find(c => c.address.toLowerCase() === originalCollection.toLowerCase())?.name}
              </div>
            )}
            {originalCollection === 'ALL' && loading && (
              <div style={{ display: 'flex', alignItems: 'center', fontSize: '11px', color: 'var(--accent)', fontStyle: 'italic' }}>
                🌟 Loading from all {availableCollections.length} collections (this may take a minute)...
              </div>
            )}
          </div>
        </div>

        {wrapperContract && (
          <div className="wrapper-info">
            Wrapper: <code>{wrapperContract.slice(0, 10)}...</code>
          </div>
        )}

        {/* Multiple selection wrap button (if multiple NFTs selected) */}
        {selectedNFTs.size > 1 && (
          <div style={{ marginBottom: '12px' }}>
            <button onClick={handleWrap} className="btn btn-primary" disabled={loading || !wrapperContract || originalCollection === 'ALL'} style={{ width: '100%' }}>
              {loading ? 'Wrapping...' : `Wrap ${selectedNFTs.size} NFTs`}
            </button>
          </div>
        )}

        {/* Horizontal layout: Collection NFTs (left) and Wrapped NFTs Stash (right) */}
        <div className="sections-container">
          {/* Collection NFTs Section (Left) */}
          <div className="section-container">
            <div className="box-header">
              <div className="box-controls">
                <button className="arrow-btn">◀</button>
                <div className="box-title">collection nfts</div>
                <button className="arrow-btn">▶</button>
              </div>
            </div>

            {loading ? (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--muted)' }}>
                <p>Loading NFTs...</p>
              </div>
            ) : nfts.length > 0 ? (
              <div className="wallpaper">
                <NFTGrid
                  nfts={nfts}
                  selectedNFTs={selectedNFTs}
                  onNFTToggle={handleNFTToggle}
                  isEligible={isEligible}
                />
              </div>
            ) : !loading ? (
              <div className="empty-state" style={{ textAlign: 'center', padding: '2rem', color: 'var(--muted)', fontSize: '12px' }}>
                {originalCollection && account ? (
                  <div>
                    <p style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>No NFTs found</p>
                    <p style={{ fontSize: '0.85rem' }}>
                      This wallet doesn't own any NFTs from this collection.
                    </p>
                  </div>
                ) : (
                  <p>Select a collection to load NFTs</p>
                )}
              </div>
            ) : null}
          </div>

          {/* Wrapped NFTs Stash Section (Right) */}
          <div className="section-container">
            <div className="box-header">
              <div className="box-controls">
                <button className="arrow-btn">◀</button>
                <div className="box-title">wrapped nfts stash</div>
                <button className="arrow-btn">▶</button>
              </div>
              {wrapperContract && (
                <button onClick={() => loadWrappedNFTs()} className="btn" disabled={loading} style={{ fontSize: '10px', padding: '4px 8px' }}>
                  Refresh
                </button>
              )}
            </div>

            <div className="wallpaper">
              {wrappedNFTs.length === 0 ? (
                <div className="nft-grid-empty" style={{ padding: '2rem 1rem', fontSize: '12px' }}>
                  <p>{wrapperContract ? 'No wrapped NFTs found' : 'Select a collection to see wrapped NFTs'}</p>
                </div>
              ) : (
                <NFTGrid
                  nfts={wrappedNFTs}
                  selectedNFTs={new Set()} // Wrapped NFTs are not selectable here
                  onNFTToggle={() => {}} // No action for wrapped NFTs in this view
                  isEligible={() => true}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Preview Modal */}
      {showPreviewModal && previewModalImage && (
        <div className="preview-modal-overlay" onClick={() => {
          setShowPreviewModal(false);
          setPreviewModalImage(null);
        }}>
          <div className="preview-modal-content" onClick={(e) => e.stopPropagation()}>
            <button 
              className="preview-modal-close"
              onClick={() => {
                setShowPreviewModal(false);
                setPreviewModalImage(null);
              }}
              aria-label="Close preview"
            >
              ×
            </button>
            <div className="preview-modal-header">
              <h2>Wrapped Preview</h2>
            </div>
            <div 
              className="preview-modal-image-container wrapped-preview" 
              style={{ position: 'relative' }}
            >
              <img 
                src={previewModalImage} 
                alt="Wrapped NFT preview"
                className="preview-modal-image"
                style={{ position: 'relative', zIndex: 1 }}
              />
              {(() => {
                // Get the current chain ID for the NFT shown in the modal (dynamically updates when chain changes)
                const chainId = previewModalTokenId 
                  ? (selectedChains.get(previewModalTokenId) || 1)
                  : (wrappedPreview?.chainId || selectedChains.get(selectedNFT?.tokenId?.toString()) || 1);
                const chain = CHAINS[chainId] || CHAINS[1];
                return (
                  <>
                    {/* Base overlay (always shown) */}
                    <div style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      width: '100%',
                      height: '100%',
                      backgroundImage: 'url(/containerOverlay.png)',
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                      backgroundRepeat: 'no-repeat',
                      pointerEvents: 'none',
                      zIndex: 10
                    }}></div>
                    {/* Chain-specific cap overlay (only for non-Ethereum chains) */}
                    {chain.overlayCap && (
                      <div style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        backgroundImage: `url(${chain.overlayCap})`,
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        backgroundRepeat: 'no-repeat',
                        pointerEvents: 'none',
                        zIndex: 11
                      }}></div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Wrap;
