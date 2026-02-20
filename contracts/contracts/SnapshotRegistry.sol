// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title SnapshotRegistry
 * @notice Manages snapshots of Remilia collections for eligibility tracking
 */
contract SnapshotRegistry is Ownable {
    struct Snapshot {
        address collectionAddress;
        uint256 blockNumber;
        bool active;
        mapping(uint256 => bool) tokenIds; // tokenId => eligible
    }

    // collection => snapshotId => Snapshot
    mapping(address => mapping(uint256 => Snapshot)) public snapshots;
    
    // collection => latest snapshot ID
    mapping(address => uint256) public latestSnapshotId;
    
    // Track all collections with snapshots
    address[] public collections;
    mapping(address => bool) public hasSnapshot;

    event SnapshotCreated(
        address indexed collection,
        uint256 indexed snapshotId,
        uint256 blockNumber,
        uint256 eligibleCount
    );
    
    event SnapshotUpdated(
        address indexed collection,
        uint256 indexed snapshotId,
        uint256[] tokenIds,
        bool eligible
    );

    constructor() Ownable(msg.sender) {}

    /**
     * @notice Create a snapshot for a collection
     * @param collectionAddress Address of the NFT collection
     * @param tokenIds Array of eligible token IDs
     */
    function createSnapshot(
        address collectionAddress,
        uint256[] calldata tokenIds
    ) external onlyOwner {
        uint256 snapshotId = latestSnapshotId[collectionAddress] + 1;
        Snapshot storage snapshot = snapshots[collectionAddress][snapshotId];
        
        snapshot.collectionAddress = collectionAddress;
        snapshot.blockNumber = block.number;
        snapshot.active = true;

        for (uint256 i = 0; i < tokenIds.length; i++) {
            snapshot.tokenIds[tokenIds[i]] = true;
        }

        latestSnapshotId[collectionAddress] = snapshotId;
        
        if (!hasSnapshot[collectionAddress]) {
            collections.push(collectionAddress);
            hasSnapshot[collectionAddress] = true;
        }

        emit SnapshotCreated(collectionAddress, snapshotId, block.number, tokenIds.length);
    }

    /**
     * @notice Update eligibility for specific tokens in a snapshot
     * @param collectionAddress Address of the NFT collection
     * @param snapshotId ID of the snapshot to update
     * @param tokenIds Array of token IDs to update
     * @param eligible New eligibility status
     */
    function updateSnapshot(
        address collectionAddress,
        uint256 snapshotId,
        uint256[] calldata tokenIds,
        bool eligible
    ) external onlyOwner {
        require(snapshotId > 0 && snapshotId <= latestSnapshotId[collectionAddress], "Invalid snapshot");
        Snapshot storage snapshot = snapshots[collectionAddress][snapshotId];
        require(snapshot.active, "Snapshot inactive");

        for (uint256 i = 0; i < tokenIds.length; i++) {
            snapshot.tokenIds[tokenIds[i]] = eligible;
        }

        emit SnapshotUpdated(collectionAddress, snapshotId, tokenIds, eligible);
    }

    /**
     * @notice Check if a token is eligible in the latest snapshot
     * @param collectionAddress Address of the NFT collection
     * @param tokenId Token ID to check
     * @return eligible True if eligible, false otherwise
     */
    function isEligible(
        address collectionAddress,
        uint256 tokenId
    ) external view returns (bool) {
        uint256 snapshotId = latestSnapshotId[collectionAddress];
        if (snapshotId == 0) return false;
        
        Snapshot storage snapshot = snapshots[collectionAddress][snapshotId];
        return snapshot.active && snapshot.tokenIds[tokenId];
    }

    /**
     * @notice Check eligibility in a specific snapshot
     * @param collectionAddress Address of the NFT collection
     * @param snapshotId Snapshot ID to check
     * @param tokenId Token ID to check
     * @return eligible True if eligible, false otherwise
     */
    function isEligibleInSnapshot(
        address collectionAddress,
        uint256 snapshotId,
        uint256 tokenId
    ) external view returns (bool) {
        require(snapshotId > 0 && snapshotId <= latestSnapshotId[collectionAddress], "Invalid snapshot");
        Snapshot storage snapshot = snapshots[collectionAddress][snapshotId];
        return snapshot.active && snapshot.tokenIds[tokenId];
    }

    /**
     * @notice Deactivate a snapshot
     * @param collectionAddress Address of the NFT collection
     * @param snapshotId Snapshot ID to deactivate
     */
    function deactivateSnapshot(
        address collectionAddress,
        uint256 snapshotId
    ) external onlyOwner {
        require(snapshotId > 0 && snapshotId <= latestSnapshotId[collectionAddress], "Invalid snapshot");
        snapshots[collectionAddress][snapshotId].active = false;
    }

    /**
     * @notice Get total number of collections with snapshots
     */
    function getCollectionCount() external view returns (uint256) {
        return collections.length;
    }
}

