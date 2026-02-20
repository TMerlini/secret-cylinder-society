import { useState, useEffect } from 'react';
import './NFTGrid.css';

function NFTGrid({ nfts, selectedNFTs, onNFTToggle, isEligible }) {
  const [eligibilityMap, setEligibilityMap] = useState({});

  useEffect(() => {
    // Check eligibility for all NFTs
    const checkEligibility = async () => {
      const map = {};
      for (const nft of nfts) {
        if (isEligible) {
          map[nft.tokenId] = await isEligible(nft.tokenId);
        } else {
          map[nft.tokenId] = true; // Default to eligible if no check function
        }
      }
      setEligibilityMap(map);
    };
    
    if (nfts.length > 0) {
      checkEligibility();
    }
  }, [nfts, isEligible]);

  if (nfts.length === 0) {
    return (
      <div className="nft-grid-empty">
        <p>No NFTs found</p>
      </div>
    );
  }

  return (
    <div className="nft-grid">
      {nfts.map((nft) => {
        const eligible = eligibilityMap[nft.tokenId] !== false;
        const tokenIdStr = nft.tokenId.toString();
        const selected = selectedNFTs.has(tokenIdStr);
        
        return (
          <div
            key={nft.tokenId}
            className={`nft-card ${selected ? 'selected' : ''} ${!eligible ? 'not-eligible' : ''}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              console.log(`[NFTGrid] Clicked on NFT:`, nft.tokenId, `Eligible:`, eligible);
              if (eligible && onNFTToggle) {
                onNFTToggle(tokenIdStr);
              } else {
                console.log(`[NFTGrid] Not calling onNFTToggle - eligible:`, eligible, `onNFTToggle exists:`, !!onNFTToggle);
              }
            }}
            style={{ cursor: eligible ? 'pointer' : 'not-allowed' }}
          >
            <div className="nft-image">
              {nft.image ? (
                <img 
                  src={nft.image} 
                  alt={nft.name || `NFT #${nft.tokenId}`}
                  onError={(e) => {
                    console.error(`[NFTGrid] Failed to load image for token ${nft.tokenId}`);
                    console.error(`[NFTGrid] Image URL:`, nft.image);
                    console.error(`[NFTGrid] Full NFT data:`, nft);
                    // Hide broken image and show placeholder
                    if (e.target && e.target.parentElement) {
                      e.target.style.display = 'none';
                      const placeholder = e.target.parentElement.querySelector('.nft-placeholder');
                      if (placeholder) {
                        placeholder.style.display = 'flex';
                      }
                    }
                  }}
                  onLoad={() => {
                    console.log(`[NFTGrid] Successfully loaded image for token ${nft.tokenId}:`, nft.image);
                  }}
                />
              ) : (
                <div className="nft-placeholder">🖼️</div>
              )}
              {!nft.image && (
                <div className="nft-placeholder" style={{ display: nft.image ? 'none' : 'flex' }}>🖼️</div>
              )}
              {!eligible && (
                <div className="nft-badge not-eligible-badge">Not Eligible</div>
              )}
              {selected && (
                <div className="nft-badge selected-badge">Selected</div>
              )}
            </div>
            <div className="nft-info">
              <div className="nft-name">{nft.name || `#${nft.tokenId}`}</div>
              {nft.collectionName && (
                <div className="nft-collection" style={{ fontSize: '0.75rem', color: 'var(--muted)', marginBottom: '0.25rem', fontStyle: 'italic' }}>
                  {nft.collectionName}
                </div>
              )}
              <div className="nft-id">Token ID: {nft.tokenId}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default NFTGrid;

