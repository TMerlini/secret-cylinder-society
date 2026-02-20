import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import './Admin.css';
import { CONFIG } from '../config';
import { DEFAULT_COLLECTIONS, getCollections, saveCollections } from '../config/collections';

const SNAPSHOT_REGISTRY_ADDRESS = CONFIG.snapshotRegistry;
const WRAPPER_FACTORY_ADDRESS = CONFIG.wrapperFactory;

function Admin() {
  const [account, setAccount] = useState(null);
  const [provider, setProvider] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // Collections management
  const [snapshotCollectionAddress, setSnapshotCollectionAddress] = useState('');
  const [wrapperCollectionAddress, setWrapperCollectionAddress] = useState('');
  const [tokenIds, setTokenIds] = useState('');
  const [snapshots, setSnapshots] = useState([]);
  
  // Available collections list
  const [collections, setCollections] = useState([]);
  const [newCollectionAddress, setNewCollectionAddress] = useState('');
  const [newCollectionName, setNewCollectionName] = useState('');

  useEffect(() => {
    checkWalletConnection();
    checkAdminStatus();
    loadCollections();
  }, [account]);

  const loadCollections = () => {
    const loaded = getCollections();
    setCollections(loaded);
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

  const checkAdminStatus = async () => {
    if (!provider || !account) {
      // Allow preview mode when wallet not connected
      setIsAdmin(true);
      return;
    }

    // Check if contracts are deployed
    if (!SNAPSHOT_REGISTRY_ADDRESS || SNAPSHOT_REGISTRY_ADDRESS === '0x...') {
      // Contracts not deployed - allow preview mode
      setIsAdmin(true);
      return;
    }

    try {
      const snapshotRegistry = new ethers.Contract(
        SNAPSHOT_REGISTRY_ADDRESS,
        ['function owner() view returns (address)'],
        provider
      );
      
      const owner = await snapshotRegistry.owner();
      setIsAdmin(owner.toLowerCase() === account.toLowerCase());
    } catch (error) {
      console.error('Error checking admin status:', error);
      // If contract doesn't exist, allow preview mode
      setIsAdmin(true);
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
      await checkAdminStatus();
    } catch (error) {
      console.error('Error connecting wallet:', error);
      alert('Failed to connect wallet');
    }
  };

  const loadSnapshots = async () => {
    if (!provider) return;

    setLoading(true);
    try {
      const snapshotRegistry = new ethers.Contract(
        SNAPSHOT_REGISTRY_ADDRESS,
        [
          'function getCollectionCount() view returns (uint256)',
          'function collections(uint256) view returns (address)',
          'function latestSnapshotId(address) view returns (uint256)'
        ],
        provider
      );

      const count = await snapshotRegistry.getCollectionCount();
      const collections = [];
      
      for (let i = 0; i < count; i++) {
        const addr = await snapshotRegistry.collections(i);
        const snapshotId = await snapshotRegistry.latestSnapshotId(addr);
        collections.push({
          address: addr,
          snapshotId: snapshotId.toString(),
        });
      }
      
      setSnapshots(collections);
    } catch (error) {
      console.error('Error loading snapshots:', error);
      alert('Failed to load snapshots');
    } finally {
      setLoading(false);
    }
  };

  const createSnapshot = async () => {
    if (!provider || !snapshotCollectionAddress || !tokenIds) {
      alert('Please fill in collection address and token IDs');
      return;
    }

    setLoading(true);
    try {
      const signer = await provider.getSigner();
      const snapshotRegistry = new ethers.Contract(
        SNAPSHOT_REGISTRY_ADDRESS,
        ['function createSnapshot(address, uint256[] calldata)'],
        signer
      );

      // Parse token IDs from comma-separated string or ranges (e.g., "1-100, 200, 300-350")
      const tokenIdArray = [];
      const parts = tokenIds.split(',');
      
      for (const part of parts) {
        const trimmed = part.trim();
        if (!trimmed) continue;
        
        if (trimmed.includes('-')) {
          // Handle range (e.g., "1-100")
          const [start, end] = trimmed.split('-').map(s => s.trim());
          const startNum = parseInt(start);
          const endNum = parseInt(end);
          
          if (isNaN(startNum) || isNaN(endNum) || startNum > endNum) {
            alert(`Invalid range: ${trimmed}`);
            setLoading(false);
            return;
          }
          
          for (let i = startNum; i <= endNum; i++) {
            tokenIdArray.push(BigInt(i));
          }
        } else {
          // Single token ID
          const num = parseInt(trimmed);
          if (isNaN(num)) {
            alert(`Invalid token ID: ${trimmed}`);
            setLoading(false);
            return;
          }
          tokenIdArray.push(BigInt(num));
        }
      }

      if (tokenIdArray.length === 0) {
        alert('Please enter at least one token ID');
        setLoading(false);
        return;
      }

      const tx = await snapshotRegistry.createSnapshot(snapshotCollectionAddress, tokenIdArray);
      await tx.wait();

      alert('Snapshot created successfully!');
      setSnapshotCollectionAddress('');
      setTokenIds('');
      await loadSnapshots();
    } catch (error) {
      console.error('Error creating snapshot:', error);
      alert(`Failed to create snapshot: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const addCollection = () => {
    if (!newCollectionAddress || !newCollectionName) {
      alert('Please enter both address and name');
      return;
    }

    // Validate Ethereum address
    if (!ethers.isAddress(newCollectionAddress)) {
      alert('Invalid Ethereum address');
      return;
    }

    // Check if already exists
    const normalizedAddress = newCollectionAddress.toLowerCase();
    if (collections.some(c => c.address.toLowerCase() === normalizedAddress)) {
      alert('Collection already exists');
      return;
    }

    const updated = [
      ...collections,
      {
        address: newCollectionAddress,
        name: newCollectionName.trim(),
      },
    ];

    setCollections(updated);
    saveCollections(updated);
    setNewCollectionAddress('');
    setNewCollectionName('');
  };

  const removeCollection = (addressToRemove) => {
    const updated = collections.filter(c => 
      c.address.toLowerCase() !== addressToRemove.toLowerCase()
    );
    setCollections(updated);
    saveCollections(updated);
  };

  const resetToDefaults = () => {
    if (window.confirm('Reset to default collections? This will replace all current collections.')) {
      setCollections(DEFAULT_COLLECTIONS);
      saveCollections(DEFAULT_COLLECTIONS);
    }
  };

  const createWrapperCollection = async () => {
    if (!provider || !wrapperCollectionAddress) {
      alert('Please enter collection address');
      return;
    }

    setLoading(true);
    try {
      const signer = await provider.getSigner();
      const wrapperFactory = new ethers.Contract(
        WRAPPER_FACTORY_ADDRESS,
        [
          'function createWrapper(address, string, string, string) returns (address)'
        ],
        signer
      );

      // Generate wrapper name (e.g., "wMilady" from "Milady")
      const collectionName = prompt('Enter wrapper collection name (e.g., "wMilady"):');
      const collectionSymbol = prompt('Enter wrapper collection symbol (e.g., "WMILADY"):');
      const baseURI = prompt('Enter base URI for metadata (or leave empty):') || '';

      if (!collectionName || !collectionSymbol) {
        alert('Name and symbol are required');
        setLoading(false);
        return;
      }

      const tx = await wrapperFactory.createWrapper(
        wrapperCollectionAddress,
        collectionName,
        collectionSymbol,
        baseURI
      );
      const receipt = await tx.wait();

      // Extract wrapper address from event
      const event = receipt.logs.find(log => {
        try {
          return log.topics[0] === ethers.id('WrapperCreated(address,address,string,string)');
        } catch {
          return false;
        }
      });

      if (event) {
        const wrapperAddress = '0x' + event.topics[2].slice(-40);
        alert(`Wrapper collection created: ${wrapperAddress}`);
      } else {
        alert('Wrapper collection created successfully!');
      }
    } catch (error) {
      console.error('Error creating wrapper:', error);
      alert(`Failed to create wrapper: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  if (!account) {
    return (
      <div className="admin-page">
        <div className="connect-prompt">
          <h1>Admin Panel</h1>
          <p>Please connect your wallet to continue</p>
          <button onClick={connectWallet} className="btn btn-primary">
            Connect Wallet
          </button>
        </div>
      </div>
    );
  }

  // Check if contracts are deployed
  const contractsDeployed = SNAPSHOT_REGISTRY_ADDRESS && 
                            SNAPSHOT_REGISTRY_ADDRESS !== '0x...' && 
                            WRAPPER_FACTORY_ADDRESS && 
                            WRAPPER_FACTORY_ADDRESS !== '0x...';

  if (!isAdmin && contractsDeployed && account) {
    return (
      <div className="admin-page">
        <div className="connect-prompt">
          <h1>Admin Panel</h1>
          <p style={{ color: '#ff0000', fontWeight: 700 }}>Access Denied</p>
          <p>You are not authorized to access this panel. Only the contract owner can access admin functions.</p>
          <p style={{ fontSize: '12px', marginTop: '1rem' }}>
            Your address: {account}<br />
            Contract address: {SNAPSHOT_REGISTRY_ADDRESS}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <h1>Admin Panel</h1>
      <p className="admin-description">
        Manage collections eligible for wrapping and create wrapper collections
      </p>

      {!contractsDeployed && (
        <div style={{
          background: 'linear-gradient(180deg, #fff3cd 0%, #ffeaa7 100%)',
          border: '2px solid #f0ad4e',
          borderRadius: '12px',
          padding: '15px 20px',
          marginBottom: '20px',
          fontSize: '13px',
          fontWeight: 600,
          color: '#856404',
        }}>
          ⚠️ <strong>Preview Mode:</strong> Contracts are not deployed. This is a preview of the admin interface.
          Functions requiring on-chain operations will be disabled. Deploy contracts to enable full functionality.
        </div>
      )}

      <div className="admin-section">
        <h2>Create Snapshot</h2>
        <p className="section-description">
          Define which NFTs from a collection are eligible for wrapping by creating a snapshot
        </p>
        
        <div className="form-group">
          <label>Collection Address:</label>
          <input
            type="text"
            value={snapshotCollectionAddress}
            onChange={(e) => setSnapshotCollectionAddress(e.target.value)}
            placeholder="0x..."
            className="form-input"
          />
        </div>

        <div className="form-group">
          <label>Token IDs (comma-separated):</label>
          <textarea
            value={tokenIds}
            onChange={(e) => setTokenIds(e.target.value)}
            placeholder="1, 2, 3, 4, 5..."
            className="form-textarea"
            rows="4"
          />
          <small>Enter token IDs separated by commas (e.g., "1, 2, 3" or "1-100" for ranges)</small>
        </div>

        <button
          onClick={createSnapshot}
          className="btn btn-primary"
          disabled={loading || !snapshotCollectionAddress || !tokenIds || !contractsDeployed}
        >
          {!contractsDeployed ? 'Deploy Contracts First' : loading ? 'Creating...' : 'Create Snapshot'}
        </button>
      </div>

      <div className="admin-section">
        <h2>Create Wrapper Collection</h2>
        <p className="section-description">
          Deploy a new wrapper collection for an original NFT collection
        </p>
        
        <div className="form-group">
          <label>Original Collection Address:</label>
          <input
            type="text"
            value={wrapperCollectionAddress}
            onChange={(e) => setWrapperCollectionAddress(e.target.value)}
            placeholder="0x..."
            className="form-input"
          />
        </div>

        <button
          onClick={createWrapperCollection}
          className="btn btn-primary"
          disabled={loading || !wrapperCollectionAddress || !contractsDeployed}
        >
          {!contractsDeployed ? 'Deploy Contracts First' : loading ? 'Creating...' : 'Create Wrapper Collection'}
        </button>
      </div>

      <div className="admin-section">
        <h2>Manage Available Collections</h2>
        <p className="section-description">
          Add or remove collections that are available for wrapping. These will appear in the Wrap page.
        </p>

        <div className="form-group">
          <label>Add New Collection:</label>
          <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr auto', gap: '8px', marginBottom: '8px' }}>
            <input
              type="text"
              value={newCollectionAddress}
              onChange={(e) => setNewCollectionAddress(e.target.value)}
              placeholder="0x..."
              className="form-input"
              style={{ marginBottom: 0 }}
            />
            <input
              type="text"
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              placeholder="Collection name"
              className="form-input"
              style={{ marginBottom: 0 }}
            />
            <button
              onClick={addCollection}
              className="btn btn-primary"
              style={{ whiteSpace: 'nowrap' }}
            >
              Add
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <button onClick={resetToDefaults} className="btn btn-secondary">
            Reset to Defaults
          </button>
          <div style={{ flex: 1, textAlign: 'right', fontSize: '12px', color: 'var(--muted)', display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
            Total: {collections.length} collections
          </div>
        </div>

        <div className="collections-list">
          {collections.length > 0 ? (
            collections.map((collection, idx) => (
              <div key={idx} className="collection-item">
                <div className="collection-info">
                  <div style={{ fontWeight: 700, marginBottom: '4px', textTransform: 'uppercase', fontSize: '13px' }}>
                    {collection.name}
                  </div>
                  <code style={{ fontSize: '11px', wordBreak: 'break-all' }}>{collection.address}</code>
                </div>
                <button
                  onClick={() => removeCollection(collection.address)}
                  className="btn btn-secondary"
                  style={{ fontSize: '11px', padding: '4px 8px' }}
                >
                  Remove
                </button>
              </div>
            ))
          ) : (
            <p style={{ color: 'var(--muted)', fontStyle: 'italic', textAlign: 'center', padding: '2rem' }}>
              No collections configured. Add collections above or reset to defaults.
            </p>
          )}
        </div>
      </div>

      <div className="admin-section">
        <h2>Manage Snapshots</h2>
        <div style={{ display: 'flex', gap: '1rem', marginBottom: '1rem' }}>
          <button 
            onClick={loadSnapshots} 
            className="btn btn-secondary"
            disabled={!contractsDeployed}
          >
            {!contractsDeployed ? 'Deploy Contracts First' : loading ? 'Loading...' : 'Refresh Snapshots'}
          </button>
        </div>

        {snapshots.length > 0 ? (
          <div className="snapshots-list">
            {snapshots.map((snapshot, idx) => (
              <div key={idx} className="snapshot-item">
                <div className="snapshot-info">
                  <strong>Collection:</strong> 
                  <code>{snapshot.address}</code>
                </div>
                <div className="snapshot-info">
                  <strong>Latest Snapshot ID:</strong> {snapshot.snapshotId}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: 'var(--muted)', fontStyle: 'italic' }}>
            No snapshots found. Create a snapshot to get started.
          </p>
        )}
      </div>
    </div>
  );
}

export default Admin;

