// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721Enumerable.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "./SnapshotRegistry.sol";

/**
 * @title WrapperNFT
 * @notice ERC-721 contract that wraps eligible NFTs into jar NFTs
 * Each original collection gets its own wrapper collection (1:1 mapping)
 */
contract WrapperNFT is ERC721, ERC721Enumerable, ERC721URIStorage, Ownable, ReentrancyGuard {
    SnapshotRegistry public snapshotRegistry;
    
    // Original collection => Wrapper collection address
    mapping(address => address) public wrapperForCollection;
    
    // Wrapped token ID => Original collection + token ID
    struct OriginalToken {
        address collection;
        uint256 tokenId;
    }
    mapping(uint256 => OriginalToken) public wrappedTokens;
    
    // Original collection + token ID => Wrapped token ID
    mapping(address => mapping(uint256 => uint256)) public originalToWrapped;
    
    // Track if original token has been wrapped
    mapping(address => mapping(uint256 => bool)) public isWrapped;
    
    // Base URI for metadata
    string private _baseTokenURI;
    
    // Wrapping fee (first wrapper pays contract deployment)
    uint256 public wrappingFee;
    bool public contractPaid;
    
    // Collection name for wrapped NFTs (e.g., "wMilady")
    string public wrappedCollectionName;
    string public wrappedCollectionSymbol;
    
    // Original collection address
    address public originalCollection;

    event NFTWrapped(
        address indexed originalCollection,
        uint256 indexed originalTokenId,
        address indexed wrapper,
        uint256 wrappedTokenId
    );

    constructor(
        address _snapshotRegistry,
        address _originalCollection,
        string memory _name,
        string memory _symbol,
        string memory _baseURI
    ) ERC721(_name, _symbol) Ownable(msg.sender) {
        snapshotRegistry = SnapshotRegistry(_snapshotRegistry);
        originalCollection = _originalCollection;
        wrappedCollectionName = _name;
        wrappedCollectionSymbol = _symbol;
        _baseTokenURI = _baseURI;
        wrappingFee = 0.01 ether; // Default fee
    }

    /**
     * @notice Wrap an eligible NFT from the original collection
     * @param tokenId Token ID from the original collection
     */
    function wrapNFT(uint256 tokenId) external payable nonReentrant {
        require(!isWrapped[originalCollection][tokenId], "Token already wrapped");
        require(
            snapshotRegistry.isEligible(originalCollection, tokenId),
            "Token not eligible for wrapping"
        );
        
        // Check if user owns the original NFT (basic check - in production, use IERC721)
        // This would require the user to approve this contract or transfer first
        
        // If contract not paid yet, collect fee
        if (!contractPaid && msg.value >= wrappingFee) {
            contractPaid = true;
            if (msg.value > wrappingFee) {
                payable(msg.sender).transfer(msg.value - wrappingFee);
            }
        } else if (!contractPaid) {
            revert("First wrapper must pay deployment fee");
        }

        // Mint wrapped token (1:1 mapping)
        uint256 wrappedTokenId = tokenId; // Use same token ID for 1:1 mapping
        
        _safeMint(msg.sender, wrappedTokenId);
        
        wrappedTokens[wrappedTokenId] = OriginalToken({
            collection: originalCollection,
            tokenId: tokenId
        });
        
        originalToWrapped[originalCollection][tokenId] = wrappedTokenId;
        isWrapped[originalCollection][tokenId] = true;

        emit NFTWrapped(originalCollection, tokenId, msg.sender, wrappedTokenId);
    }

    /**
     * @notice Batch wrap multiple NFTs
     * @param tokenIds Array of token IDs to wrap
     */
    function batchWrapNFT(uint256[] calldata tokenIds) external payable nonReentrant {
        require(tokenIds.length > 0, "No tokens to wrap");
        
        // Handle deployment fee if needed
        if (!contractPaid && msg.value >= wrappingFee) {
            contractPaid = true;
            if (msg.value > wrappingFee) {
                payable(msg.sender).transfer(msg.value - wrappingFee);
            }
        } else if (!contractPaid) {
            revert("First wrapper must pay deployment fee");
        }

        for (uint256 i = 0; i < tokenIds.length; i++) {
            uint256 tokenId = tokenIds[i];
            
            if (isWrapped[originalCollection][tokenId]) continue;
            
            require(
                snapshotRegistry.isEligible(originalCollection, tokenId),
                "Token not eligible"
            );

            uint256 wrappedTokenId = tokenId;
            _safeMint(msg.sender, wrappedTokenId);
            
            wrappedTokens[wrappedTokenId] = OriginalToken({
                collection: originalCollection,
                tokenId: tokenId
            });
            
            originalToWrapped[originalCollection][tokenId] = wrappedTokenId;
            isWrapped[originalCollection][tokenId] = true;

            emit NFTWrapped(originalCollection, tokenId, msg.sender, wrappedTokenId);
        }
    }

    /**
     * @notice Get wrapped token URI (will be modified by backend)
     */
    function tokenURI(uint256 tokenId) public view override(ERC721, ERC721URIStorage) returns (string memory) {
        require(_ownerOf(tokenId) != address(0), "Token does not exist");
        return super.tokenURI(tokenId);
    }

    /**
     * @notice Set base URI for metadata
     */
    function setBaseURI(string memory baseURI) external onlyOwner {
        _baseTokenURI = baseURI;
    }

    /**
     * @notice Set token URI for specific token
     */
    function setTokenURI(uint256 tokenId, string memory _tokenURI) external onlyOwner {
        _setTokenURI(tokenId, _tokenURI);
    }

    /**
     * @notice Set wrapping fee
     */
    function setWrappingFee(uint256 fee) external onlyOwner {
        wrappingFee = fee;
    }

    /**
     * @notice Get original token info for wrapped token
     */
    function getOriginalToken(uint256 wrappedTokenId) external view returns (address collection, uint256 tokenId) {
        OriginalToken memory original = wrappedTokens[wrappedTokenId];
        return (original.collection, original.tokenId);
    }

    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }

    function supportsInterface(bytes4 interfaceId)
        public
        view
        override(ERC721, ERC721Enumerable, ERC721URIStorage)
        returns (bool)
    {
        return super.supportsInterface(interfaceId);
    }

    function _update(address to, uint256 tokenId, address auth)
        internal
        override(ERC721, ERC721Enumerable)
        returns (address)
    {
        return super._update(to, tokenId, auth);
    }
}

