// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "./WrapperNFT.sol";

/**
 * @title WrapperFactory
 * @notice Factory contract to deploy wrapper collections for each original collection
 */
contract WrapperFactory is Ownable {
    // Original collection => Wrapper contract address
    mapping(address => address) public wrapperContracts;
    
    // Track all wrapped collections
    address[] public wrappedCollections;
    
    // Snapshot registry address
    address public snapshotRegistry;
    
    event WrapperCreated(
        address indexed originalCollection,
        address indexed wrapperContract,
        string name,
        string symbol
    );

    constructor(address _snapshotRegistry) Ownable(msg.sender) {
        snapshotRegistry = _snapshotRegistry;
    }

    /**
     * @notice Create a wrapper collection for an original collection
     * @param originalCollection Address of the original NFT collection
     * @param name Name for wrapped collection (e.g., "wMilady")
     * @param symbol Symbol for wrapped collection (e.g., "WMILADY")
     * @param baseURI Base URI for metadata
     */
    function createWrapper(
        address originalCollection,
        string memory name,
        string memory symbol,
        string memory baseURI
    ) external onlyOwner returns (address) {
        require(wrapperContracts[originalCollection] == address(0), "Wrapper already exists");
        
        WrapperNFT wrapper = new WrapperNFT(
            snapshotRegistry,
            originalCollection,
            name,
            symbol,
            baseURI
        );
        
        address wrapperAddress = address(wrapper);
        wrapperContracts[originalCollection] = wrapperAddress;
        wrappedCollections.push(wrapperAddress);
        
        emit WrapperCreated(originalCollection, wrapperAddress, name, symbol);
        
        return wrapperAddress;
    }

    /**
     * @notice Get wrapper contract for an original collection
     */
    function getWrapper(address originalCollection) external view returns (address) {
        return wrapperContracts[originalCollection];
    }

    /**
     * @notice Get total number of wrapped collections
     */
    function getWrappedCollectionCount() external view returns (uint256) {
        return wrappedCollections.length;
    }
}

