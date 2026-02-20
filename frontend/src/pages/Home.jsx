import { Link } from 'react-router-dom';
import './Home.css';

function Home() {
  return (
    <div className="home">
      <div className="hero">
        <h1 className="hero-title">
          <span className="hero-icon">🫙</span>
          Zylla
        </h1>
        <p className="hero-subtitle">
          Wrap Remilia collection NFTs into jar NFTs and bridge them across L2 networks
        </p>
        <div className="hero-actions">
          <Link to="/wrap" className="btn btn-primary">
            Wrap NFT
          </Link>
          <Link to="/bridge" className="btn btn-secondary">
            Bridge NFT
          </Link>
        </div>
      </div>

      <div className="features">
        <div className="feature-card">
          <div className="feature-icon">📸</div>
          <h3>Snapshot System</h3>
          <p>Create snapshots of Remilia collections to establish eligible NFTs for wrapping</p>
        </div>
        
        <div className="feature-card">
          <div className="feature-icon">🫙</div>
          <h3>NFT Wrapping</h3>
          <p>Wrap eligible NFTs into jar NFTs on Ethereum mainnet with modified metadata</p>
        </div>
        
        <div className="feature-card">
          <div className="feature-icon">🌉</div>
          <h3>Cross-Chain Bridging</h3>
          <p>Bridge wrapped jar NFTs to major L2 networks with chain-specific colored jar tops</p>
        </div>
        
        <div className="feature-card">
          <div className="feature-icon">1:1</div>
          <h3>1:1 Collections</h3>
          <p>Each wrapped/bridged collection maintains perfect 1:1 mapping with originals</p>
        </div>
      </div>

      <div className="chains">
        <h2>Supported L2 Chains</h2>
        <div className="chains-grid">
          <div className="chain-badge" style={{ '--chain-color': '#FF0420' }}>
            Optimism
          </div>
          <div className="chain-badge" style={{ '--chain-color': '#28A0F0' }}>
            Arbitrum
          </div>
          <div className="chain-badge" style={{ '--chain-color': '#0052FF' }}>
            Base
          </div>
          <div className="chain-badge" style={{ '--chain-color': '#8247E5' }}>
            Polygon
          </div>
          <div className="chain-badge" style={{ '--chain-color': '#4E529A' }}>
            zkSync
          </div>
          <div className="chain-badge" style={{ '--chain-color': '#FFE66D' }}>
            Scroll
          </div>
        </div>
      </div>
    </div>
  );
}

export default Home;

