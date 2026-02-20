// Contract addresses - update after deployment
export const CONFIG = {
  snapshotRegistry: import.meta.env.VITE_SNAPSHOT_REGISTRY_ADDRESS || '0x...',
  wrapperFactory: import.meta.env.VITE_WRAPPER_FACTORY_ADDRESS || '0x...',
  bridgeRegistry: import.meta.env.VITE_BRIDGE_REGISTRY_ADDRESS || '0x...',
  backendUrl: import.meta.env.VITE_BACKEND_URL || 'http://localhost:3001',
};

// Supported chains
export const CHAINS = {
  1: { name: 'Ethereum', chainId: 1, color: 0x627EEA, overlayCap: null }, // Uses base overlay only
  10: { name: 'Optimism', chainId: 10, color: 0xFF0420, overlayCap: '/chain-overlay-op.png' },
  42161: { name: 'Arbitrum', chainId: 42161, color: 0x28A0F0, overlayCap: '/chain-overlay-arb.png' },
  8453: { name: 'Base', chainId: 8453, color: 0x0052FF, overlayCap: '/chain-overlay-base.png' },
  137: { name: 'Polygon', chainId: 137, color: 0x8247E5, overlayCap: null }, // No cap image yet
  324: { name: 'zkSync', chainId: 324, color: 0x4E529A, overlayCap: '/chain-overlay-zk.png' },
  534352: { name: 'Scroll', chainId: 534352, color: 0xFFE66D, overlayCap: null }, // No cap image yet
  7777777: { name: 'Zora', chainId: 7777777, color: 0x000000, overlayCap: '/chain-overlay-zora.png' },
  5000: { name: 'Mantle', chainId: 5000, color: 0x000000, overlayCap: '/chain-overlay-mantle.png' },
  80094: { name: 'Bera', chainId: 80094, color: 0x000000, overlayCap: '/chain-overlay-bera.png' },
  // Note: Monad, Abstract, and HL chain IDs may need to be verified/updated
  999999: { name: 'Monad', chainId: 999999, color: 0x000000, overlayCap: '/chain-overlay-monad.png' }, // Placeholder - update with actual chain ID
  888888: { name: 'Abstract', chainId: 888888, color: 0x000000, overlayCap: '/chain-overlay-abstract.png' }, // Placeholder - update with actual chain ID
  777777: { name: 'HL', chainId: 777777, color: 0x000000, overlayCap: '/chain-overlay-hl.png' }, // Placeholder - update with actual chain ID
};

// Chain order for display (Ethereum first, then others)
export const CHAIN_ORDER = [1, 10, 42161, 8453, 137, 324, 534352, 7777777, 5000, 80094, 999999, 888888, 777777];

