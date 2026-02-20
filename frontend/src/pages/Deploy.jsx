import { useState, useEffect } from 'react';
import { ethers } from 'ethers';
import './Deploy.css';
import { CONFIG } from '../config';

// Contract ABIs for interaction (simplified versions for display)
const CONTRACT_ABIS = {
  SnapshotRegistry: [
    'function createSnapshot(address collectionAddress, uint256[] calldata tokenIds)',
    'function isEligible(address collectionAddress, uint256 tokenId) view returns (bool)',
    'function updateSnapshot(address collectionAddress, uint256 snapshotId, uint256[] calldata tokenIds, bool eligible)',
    'function owner() view returns (address)',
  ],
  WrapperFactory: [
    'function createWrapper(address originalCollection, string memory name, string memory symbol, string memory baseURI) returns (address)',
    'function getWrapper(address originalCollection) view returns (address)',
    'function owner() view returns (address)',
  ],
  BridgeRegistry: [
    'function registerChain(uint256 chainId, string memory name, uint256 color)',
    'function markAsBridged(address wrappedCollection, uint256 tokenId, uint256 chainId)',
    'function getBridgedCollection(address wrappedCollection, uint256 chainId) view returns (address)',
    'function getChainColor(uint256 chainId) view returns (uint256)',
    'function owner() view returns (address)',
  ],
};

const CONTRACT_NAMES = ['SnapshotRegistry', 'WrapperFactory', 'BridgeRegistry'];

function Deploy() {
  const [account, setAccount] = useState(null);
  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(false);
  const [deployStatus, setDeployStatus] = useState({});
  const [deployedAddresses, setDeployedAddresses] = useState({
    snapshotRegistry: CONFIG.snapshotRegistry,
    wrapperFactory: CONFIG.wrapperFactory,
    bridgeRegistry: CONFIG.bridgeRegistry,
  });
  const [selectedContract, setSelectedContract] = useState(null);
  const [deploymentTx, setDeploymentTx] = useState(null);

  useEffect(() => {
    checkWalletConnection();
    loadDeployedAddresses();
    loadDeploymentsFromBackend();
    
    // Update network name
    const updateNetworkName = async () => {
      if (provider) {
        const name = await getNetworkName();
        const el = document.getElementById('network-name');
        if (el) el.textContent = name;
      }
    };
    updateNetworkName();
  }, [provider]);

  const loadDeploymentsFromBackend = async () => {
    try {
      const response = await fetch(`${CONFIG.backendUrl}/api/deployments?network=localhost`);
      
      if (!response.ok) {
        console.warn(`Deployments endpoint returned ${response.status}`);
        return;
      }
      
      const data = await response.json();
      
      if (data.success && data.addresses && Object.keys(data.addresses).length > 0) {
        setDeployedAddresses(prev => ({
          ...prev,
          ...data.addresses,
        }));
      } else {
        // No deployments found - that's okay, just log it
        console.log('No deployments found on this network');
      }
    } catch (error) {
      console.error('Error loading deployments:', error);
      // Don't throw - this is not critical
    }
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

  const loadDeployedAddresses = () => {
    // Load from config
    setDeployedAddresses({
      snapshotRegistry: CONFIG.snapshotRegistry !== '0x...' ? CONFIG.snapshotRegistry : '',
      wrapperFactory: CONFIG.wrapperFactory !== '0x...' ? CONFIG.wrapperFactory : '',
      bridgeRegistry: CONFIG.bridgeRegistry !== '0x...' ? CONFIG.bridgeRegistry : '',
    });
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

  const getNetworkName = async () => {
    if (!provider) return 'Unknown';
    try {
      const network = await provider.getNetwork();
      const chainId = network.chainId;
      const chainNames = {
        1n: 'Ethereum Mainnet',
        10n: 'Optimism',
        42161n: 'Arbitrum',
        8453n: 'Base',
        137n: 'Polygon',
        1337n: 'Hardhat Local',
        11155111n: 'Sepolia',
        5n: 'Goerli',
      };
      return chainNames[chainId] || `Chain ${chainId}`;
    } catch {
      return 'Unknown';
    }
  };

  const deployContract = async (contractName) => {
    if (!provider || !account) {
      alert('Please connect your wallet first');
      return;
    }

    setLoading(true);
    setDeployStatus(prev => ({ ...prev, [contractName]: 'Preparing deployment...' }));
    setSelectedContract(contractName);

    try {
      const signer = await provider.getSigner();
      const network = await provider.getNetwork();
      const networkName = await getNetworkName();

      // Get contract bytecode and ABI
      // In a real app, you'd import these from artifacts
      // For now, we'll deploy using Hardhat's deployment script approach
      
      // For UI deployment, we need to:
      // 1. Compile contracts client-side (complex)
      // 2. Or use a backend API that handles compilation/deployment
      // 3. Or use already compiled bytecode

      // For now, let's create a simpler approach - deploy via backend API
      // But first, let's show the user what we'll deploy

      setDeployStatus(prev => ({ ...prev, [contractName]: 'Checking network...' }));
      
      // Show confirmation
      const confirm = window.confirm(
        `Deploy ${contractName} to ${networkName}?\n\n` +
        `Network: ${networkName}\n` +
        `Chain ID: ${network.chainId}\n` +
        `Your Address: ${account}\n\n` +
        `This will cost gas fees.\n\n` +
        `Note: All contracts will be deployed together.`
      );

      if (!confirm) {
        setLoading(false);
        setDeployStatus(prev => ({ ...prev, [contractName]: 'Cancelled' }));
        return;
      }

      setDeployStatus(prev => ({ ...prev, [contractName]: 'Deploying via backend...' }));

      // Determine network name from chain ID
      const chainIdNumber = Number(network.chainId);
      const networkMap = {
        1: 'mainnet',
        10: 'optimism',
        42161: 'arbitrum',
        8453: 'base',
        137: 'polygon',
        1337: 'localhost',
        11155111: 'sepolia',
        5: 'goerli',
      };
      const networkNameForDeploy = networkMap[chainIdNumber] || 'localhost';

      // Call backend deployment API
      try {
        const response = await fetch(`${CONFIG.backendUrl}/api/deploy`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            network: networkNameForDeploy,
            contractName: contractName,
          }),
        });

        const data = await response.json();

        if (data.success) {
          setDeployStatus(prev => ({ ...prev, [contractName]: 'Deployed successfully!' }));
          
          // Update addresses
          if (data.addresses) {
            setDeployedAddresses(prev => ({
              ...prev,
              ...data.addresses,
            }));
          }

          alert(
            `Deployment successful!\n\n` +
            `${contractName} deployed to ${networkName}\n\n` +
            (data.addresses ? `Addresses:\n${JSON.stringify(data.addresses, null, 2)}` : '')
          );
        } else {
          setDeployStatus(prev => ({ ...prev, [contractName]: `Error: ${data.error || 'Deployment failed'}` }));
          alert(`Deployment failed: ${data.error || data.output || 'Unknown error'}`);
        }
      } catch (error) {
        console.error('Deployment API error:', error);
        setDeployStatus(prev => ({ ...prev, [contractName]: `Error: ${error.message}` }));
        alert(`Deployment failed: ${error.message}\n\nMake sure the backend is running and Hardhat is set up.`);
      }

    } catch (error) {
      console.error(`Error deploying ${contractName}:`, error);
      setDeployStatus(prev => ({ ...prev, [contractName]: `Error: ${error.message}` }));
      setLoading(false);
    }
  };

  const checkContractExists = async (address) => {
    if (!provider || !address || address === '0x...') return false;
    try {
      const code = await provider.getCode(address);
      return code !== '0x' && code !== '0x0';
    } catch {
      return false;
    }
  };

  const verifyContract = async (contractName, address) => {
    if (!address || address === '0x...') {
      alert('No address to verify');
      return;
    }

    const exists = await checkContractExists(address);
    if (!exists) {
      alert(`Contract at ${address} does not exist or is not a contract`);
      return;
    }

    // Get contract info
    try {
      const contract = new ethers.Contract(
        address,
        CONTRACT_ABIS[contractName] || [],
        provider
      );

      // Try to call a view function
      let info = `Contract: ${contractName}\nAddress: ${address}\n\n`;
      
      if (contractName === 'SnapshotRegistry') {
        // Try owner() if available
        try {
          const owner = await contract.owner();
          info += `Owner: ${owner}\n`;
        } catch (e) {
          info += 'Cannot read owner\n';
        }
      }

      if (contractName === 'WrapperFactory') {
        try {
          const owner = await contract.owner();
          info += `Owner: ${owner}\n`;
        } catch (e) {
          info += 'Cannot read owner\n';
        }
      }

      if (contractName === 'BridgeRegistry') {
        try {
          const owner = await contract.owner();
          info += `Owner: ${owner}\n`;
        } catch (e) {
          info += 'Cannot read owner\n';
        }
      }

      info += `\nContract exists: ✓`;

      alert(info);
    } catch (error) {
      alert(`Error verifying contract: ${error.message}`);
    }
  };

  const copyAddress = (address) => {
    if (!address || address === '0x...') return;
    navigator.clipboard.writeText(address);
    alert('Address copied to clipboard!');
  };

  return (
    <div className="deploy-page">
      <h1>Contract Deployer</h1>
      <p className="deploy-description">
        Deploy contracts, check functions, and verify deployments before going live
      </p>

      {!account ? (
        <div className="connect-prompt">
          <p>Please connect your wallet to deploy contracts</p>
          <button onClick={connectWallet} className="btn btn-primary">
            Connect Wallet
          </button>
        </div>
      ) : (
        <>
          <div className="network-info">
            <strong>Connected Network:</strong> <span id="network-name">Loading...</span>
            <br />
            <strong>Your Address:</strong> <code>{account.slice(0, 6)}...{account.slice(-4)}</code>
          </div>

          {CONTRACT_NAMES.map((contractName) => (
            <div key={contractName} className="contract-card">
              <div className="contract-header">
                <h2>{contractName}</h2>
                <div className="contract-actions">
                  {(() => {
                    const addressKey = contractName === 'SnapshotRegistry' ? 'snapshotRegistry' :
                                      contractName === 'WrapperFactory' ? 'wrapperFactory' :
                                      'bridgeRegistry';
                    const address = deployedAddresses[addressKey];
                    const isDeployed = address && address !== '0x...' && address !== '';
                    
                    return isDeployed ? (
                      <>
                        <button
                          onClick={() => verifyContract(contractName, address)}
                          className="btn btn-secondary"
                        >
                          Verify
                        </button>
                        <button
                          onClick={() => copyAddress(address)}
                          className="btn btn-secondary"
                        >
                          Copy Address
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => deployContract(contractName)}
                        className="btn btn-primary"
                        disabled={loading && selectedContract === contractName}
                      >
                        {loading && selectedContract === contractName
                          ? deployStatus[contractName] || 'Deploying...'
                          : 'Deploy Contract'}
                      </button>
                    );
                  })()}
                </div>
              </div>

              <div className="contract-info">
                <div className="address-display">
                  <strong>Address:</strong>
                  <code>
                    {(() => {
                      const addressKey = contractName === 'SnapshotRegistry' ? 'snapshotRegistry' :
                                        contractName === 'WrapperFactory' ? 'wrapperFactory' :
                                        'bridgeRegistry';
                      return deployedAddresses[addressKey] || 'Not deployed';
                    })()}
                  </code>
                  {(() => {
                    const addressKey = contractName === 'SnapshotRegistry' ? 'snapshotRegistry' :
                                      contractName === 'WrapperFactory' ? 'wrapperFactory' :
                                      'bridgeRegistry';
                    const address = deployedAddresses[addressKey];
                    return address && address !== '0x...' && address !== '' && (
                      <span className="status-badge deployed">✓ Deployed</span>
                    );
                  })()}
                </div>

                {deployStatus[contractName] && (
                  <div className="deployment-status">
                    Status: {deployStatus[contractName]}
                  </div>
                )}
              </div>

              <div className="contract-functions">
                <h3>Key Functions</h3>
                <ul>
                  {CONTRACT_ABIS[contractName]?.map((func, idx) => (
                    <li key={idx}>
                      <code>{func.split('(')[0].replace('function ', '')}()</code>
                    </li>
                  ))}
                </ul>
              </div>

              {contractName === 'SnapshotRegistry' && (
                <div className="contract-description">
                  <strong>Purpose:</strong> Manages snapshots of NFT collections to track which tokens are eligible for wrapping.
                </div>
              )}

              {contractName === 'WrapperFactory' && (
                <div className="contract-description">
                  <strong>Purpose:</strong> Factory contract that deploys wrapper NFT collections. Requires SnapshotRegistry address.
                  <br />
                  <strong>Dependencies:</strong> SnapshotRegistry must be deployed first.
                </div>
              )}

              {contractName === 'BridgeRegistry' && (
                <div className="contract-description">
                  <strong>Purpose:</strong> Manages bridging of wrapped NFTs to L2 networks. Tracks bridged collections and chain colors.
                </div>
              )}
            </div>
          ))}

          <div className="deployment-order">
            <h3>Deployment Order</h3>
            <ol>
              <li><strong>SnapshotRegistry</strong> - Must be deployed first</li>
              <li><strong>WrapperFactory</strong> - Requires SnapshotRegistry address</li>
              <li><strong>BridgeRegistry</strong> - Can be deployed independently</li>
            </ol>
          </div>
        </>
      )}

    </div>
  );
}

export default Deploy;

