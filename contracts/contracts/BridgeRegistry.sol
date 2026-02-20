// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title BridgeRegistry
 * @notice Manages bridging wrapped NFTs to L2 networks
 * Each L2 chain gets its own bridge collection (1:1 mapping)
 */
contract BridgeRegistry is Ownable, ReentrancyGuard {
    // Chain ID => Chain info
    struct ChainInfo {
        string name;
        bool enabled;
        uint256 color; // Color code for jar top (RGB hex)
    }
    
    mapping(uint256 => ChainInfo) public chains;
    uint256[] public supportedChainIds;
    
    // Original wrapped collection => Chain ID => Bridged collection address
    mapping(address => mapping(uint256 => address)) public bridgedCollections;
    
    // Bridged token ID tracking (on L2)
    // wrappedCollection => tokenId => chainId => bridged (on source chain)
    mapping(address => mapping(uint256 => mapping(uint256 => bool))) public isBridged;
    
    // Wrapped collection => deployed bridged collections
    mapping(address => address[]) public bridgedContractsForWrapper;

    event ChainRegistered(uint256 indexed chainId, string name, uint256 color);
    event ChainEnabled(uint256 indexed chainId, bool enabled);
    event BridgedCollectionDeployed(
        address indexed wrappedCollection,
        uint256 indexed chainId,
        address indexed bridgedCollection
    );
    event NFTBridged(
        address indexed wrappedCollection,
        uint256 indexed tokenId,
        uint256 indexed chainId,
        address bridgedCollection,
        address from
    );

    constructor() Ownable(msg.sender) {
        // Register major L2 chains with their colors
        _registerChain(10, "Optimism", 0xFF0420); // Red
        _registerChain(42161, "Arbitrum", 0x28A0F0); // Blue
        _registerChain(8453, "Base", 0x0052FF); // Blue/Teal
        _registerChain(137, "Polygon", 0x8247E5); // Purple
        _registerChain(324, "zkSync", 0x4E529A); // Blue
        _registerChain(534352, "Scroll", 0xFFE66D); // Yellow/Blue
    }

    function _registerChain(uint256 chainId, string memory name, uint256 color) internal {
        chains[chainId] = ChainInfo({
            name: name,
            enabled: true,
            color: color
        });
        supportedChainIds.push(chainId);
        emit ChainRegistered(chainId, name, color);
    }

    /**
     * @notice Register a new L2 chain
     */
    function registerChain(
        uint256 chainId,
        string memory name,
        uint256 color
    ) external onlyOwner {
        require(chains[chainId].color == 0, "Chain already registered");
        _registerChain(chainId, name, color);
    }

    /**
     * @notice Enable/disable a chain for bridging
     */
    function setChainEnabled(uint256 chainId, bool enabled) external onlyOwner {
        require(chains[chainId].color != 0, "Chain not registered");
        chains[chainId].enabled = enabled;
        emit ChainEnabled(chainId, enabled);
    }

    /**
     * @notice Record deployment of bridged collection
     */
    function recordBridgedCollection(
        address wrappedCollection,
        uint256 chainId,
        address bridgedCollection
    ) external onlyOwner {
        require(chains[chainId].enabled, "Chain not enabled");
        require(bridgedCollections[wrappedCollection][chainId] == address(0), "Collection already bridged");
        
        bridgedCollections[wrappedCollection][chainId] = bridgedCollection;
        bridgedContractsForWrapper[wrappedCollection].push(bridgedCollection);
        
        emit BridgedCollectionDeployed(wrappedCollection, chainId, bridgedCollection);
    }

    /**
     * @notice Mark an NFT as bridged (called when bridging occurs)
     */
    function markAsBridged(
        address wrappedCollection,
        uint256 tokenId,
        uint256 chainId
    ) external {
        require(chains[chainId].enabled, "Chain not enabled");
        require(
            bridgedCollections[wrappedCollection][chainId] != address(0),
            "Bridged collection not deployed"
        );
        
        isBridged[wrappedCollection][tokenId][chainId] = true;
        
        emit NFTBridged(
            wrappedCollection,
            tokenId,
            chainId,
            bridgedCollections[wrappedCollection][chainId],
            msg.sender
        );
    }

    /**
     * @notice Check if NFT is bridged to a specific chain
     */
    function checkBridged(
        address wrappedCollection,
        uint256 tokenId,
        uint256 chainId
    ) external view returns (bool) {
        return isBridged[wrappedCollection][tokenId][chainId];
    }

    /**
     * @notice Get bridged collection address for a wrapped collection and chain
     */
    function getBridgedCollection(
        address wrappedCollection,
        uint256 chainId
    ) external view returns (address) {
        return bridgedCollections[wrappedCollection][chainId];
    }

    /**
     * @notice Get chain color
     */
    function getChainColor(uint256 chainId) external view returns (uint256) {
        return chains[chainId].color;
    }

    /**
     * @notice Get all supported chain IDs
     */
    function getSupportedChainIds() external view returns (uint256[] memory) {
        return supportedChainIds;
    }
}

