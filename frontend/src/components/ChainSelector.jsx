import './ChainSelector.css';

const CHAIN_COLORS = {
  10: '#FF0420',      // Optimism - Red
  42161: '#28A0F0',   // Arbitrum - Blue
  8453: '#0052FF',    // Base - Blue/Teal
  137: '#8247E5',     // Polygon - Purple
  324: '#4E529A',     // zkSync - Blue
  534352: '#FFE66D',  // Scroll - Yellow/Blue
};

function ChainSelector({ chains, selectedChain, onChainSelect }) {
  return (
    <div className="chain-selector">
      <h3>Select Target Chain</h3>
      <div className="chains-grid">
        {chains.map((chain) => {
          const chainName = chain.name;
          const isSelected = selectedChain === chainName;
          const color = CHAIN_COLORS[chain.chainId] || chain.color || '#627EEA';
          
          return (
            <button
              key={chain.chainId}
              className={`chain-option ${isSelected ? 'selected' : ''}`}
              onClick={() => onChainSelect(chainName)}
              style={{ '--chain-color': color }}
            >
              <div className="chain-color-indicator" style={{ background: color }}></div>
              <span className="chain-name">{chainName}</span>
              {isSelected && <span className="checkmark">✓</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default ChainSelector;

