import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import axios from 'axios';
import NFTGrid from '../components/NFTGrid';
import ChainSelector from '../components/ChainSelector';
import './Bridge.css';

import { CONFIG } from '../config';

// Contract addresses from config
const BRIDGE_REGISTRY_ADDRESS = CONFIG.bridgeRegistry;

const CHAIN_IDS = {
  Optimism: 10,
  Arbitrum: 42161,
  Base: 8453,
  Polygon: 137,
  zkSync: 324,
  Scroll: 534352,
};

function Bridge() {
  const [account, setAccount] = useState(null);
  const [provider, setProvider] = useState(null);
  const [wrappedNFTs, setWrappedNFTs] = useState([]);
  const [selectedNFTs, setSelectedNFTs] = useState(new Set());
  const [selectedChain, setSelectedChain] = useState(null);
  const [loading, setLoading] = useState(false);
  const [wrapperCollection, setWrapperCollection] = useState('');
  const [supportedChains, setSupportedChains] = useState([]);

  useEffect(() => {
    checkWalletConnection();
    loadSupportedChains();
  }, []);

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

  const loadSupportedChains = async () => {
    try {
      const response = await axios.get('/api/chains');
      setSupportedChains(Object.keys(response.data).map(chainId => ({
        chainId: parseInt(chainId),
        ...response.data[chainId],
      })));
    } catch (error) {
      console.error('Error loading chains:', error);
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

  const loadWrappedNFTs = async () => {
    if (!account || !wrapperCollection) return;

    setLoading(true);
    try {
      // In production, fetch wrapped NFTs from the wrapper contract
      const response = await axios.get(`/api/wrapped-nfts/${wrapperCollection}/${account}`);
      setWrappedNFTs(response.data);
    } catch (error) {
      console.error('Error loading wrapped NFTs:', error);
      alert('Failed to load wrapped NFTs');
    } finally {
      setLoading(false);
    }
  };

  const handleNFTToggle = (tokenId) => {
    const newSelected = new Set(selectedNFTs);
    if (newSelected.has(tokenId)) {
      newSelected.delete(tokenId);
    } else {
      newSelected.add(tokenId);
    }
    setSelectedNFTs(newSelected);
  };

  const handleBridge = async () => {
    if (!account || !selectedChain || selectedNFTs.size === 0) {
      alert('Please select NFTs and a target chain');
      return;
    }

    if (!provider) {
      await connectWallet();
      return;
    }

    setLoading(true);
    try {
      const signer = await provider.getSigner();
      const bridgeRegistry = new ethers.Contract(
        BRIDGE_REGISTRY_ADDRESS,
        [
          'function getBridgedCollection(address, uint256) view returns (address)',
          'function markAsBridged(address, uint256, uint256)'
        ],
        signer
      );

      const chainId = CHAIN_IDS[selectedChain];
      const bridgedCollection = await bridgeRegistry.getBridgedCollection(wrapperCollection, chainId);
      
      if (!bridgedCollection || bridgedCollection === ethers.ZeroAddress) {
        alert('Bridged collection not deployed on target chain yet');
        return;
      }

      // In production, use actual bridge contract to transfer
      // This is a simplified version - actual bridging would involve:
      // 1. Lock NFT on source chain
      // 2. Mint on destination chain
      // 3. Update bridge registry

      // For demo purposes, just mark as bridged
      const tokenIds = Array.from(selectedNFTs).map(id => parseInt(id));
      
      for (const tokenId of tokenIds) {
        const tx = await bridgeRegistry.markAsBridged(wrapperCollection, tokenId, chainId);
        await tx.wait();
      }

      alert(`Successfully bridged ${selectedNFTs.size} NFT(s) to ${selectedChain}!`);
      setSelectedNFTs(new Set());
      await loadWrappedNFTs();
    } catch (error) {
      console.error('Error bridging NFTs:', error);
      alert(`Failed to bridge NFTs: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bridge-page">
      <h1>Bridge NFT</h1>
      <p className="page-description">
        Select wrapped jar NFTs to bridge to L2 networks. Each chain has a unique colored jar top!
      </p>

      {!account ? (
        <div className="connect-prompt">
          <p>Please connect your wallet to continue</p>
          <button onClick={connectWallet} className="btn btn-primary">
            Connect Wallet
          </button>
        </div>
      ) : (
        <>
          <div className="collection-input">
            <label>
              Wrapped Collection Address:
              <input
                type="text"
                value={wrapperCollection}
                onChange={(e) => setWrapperCollection(e.target.value)}
                placeholder="0x..."
                className="collection-address"
              />
            </label>
            <button onClick={loadWrappedNFTs} className="btn btn-primary" disabled={loading || !wrapperCollection}>
              {loading ? 'Loading...' : 'Load Wrapped NFTs'}
            </button>
          </div>

          {wrappedNFTs.length > 0 && (
            <>
              <ChainSelector
                chains={supportedChains}
                selectedChain={selectedChain}
                onChainSelect={setSelectedChain}
              />

              <NFTGrid
                nfts={wrappedNFTs}
                selectedNFTs={selectedNFTs}
                onNFTToggle={handleNFTToggle}
                isEligible={() => true} // All wrapped NFTs are eligible for bridging
              />

              {selectedNFTs.size > 0 && selectedChain && (
                <div className="bridge-actions">
                  <p>
                    Bridging {selectedNFTs.size} NFT{selectedNFTs.size !== 1 ? 's' : ''} to {selectedChain}
                  </p>
                  <button
                    onClick={handleBridge}
                    className="btn btn-primary"
                    disabled={loading}
                  >
                    {loading ? 'Bridging...' : `Bridge to ${selectedChain}`}
                  </button>
                </div>
              )}
            </>
          )}

          {wrappedNFTs.length === 0 && wrapperCollection && !loading && (
            <div className="empty-state">
              <p>No wrapped NFTs found in this collection for your wallet</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default Bridge;

