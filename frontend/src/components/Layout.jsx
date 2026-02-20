import { Link, useLocation } from 'react-router-dom';
import { useState, useEffect } from 'react';
import WalletButton from './WalletButton';
import './Layout.css';

function Layout({ children }) {
  const location = useLocation();
  
  return (
    <div className="layout">
      <header className="header">
        <div className="header-content">
          <Link to="/" className="logo">
            <span className="logo-icon">🫙</span>
            <span className="logo-text">Zylla</span>
          </Link>
          
          <nav className="nav">
            <Link 
              to="/wrap" 
              className={`nav-link ${location.pathname === '/wrap' ? 'active' : ''}`}
            >
              Wrap NFT
            </Link>
            <Link 
              to="/bridge" 
              className={`nav-link ${location.pathname === '/bridge' ? 'active' : ''}`}
            >
              Bridge NFT
            </Link>
            <Link 
              to="/deploy" 
              className={`nav-link ${location.pathname === '/deploy' ? 'active' : ''}`}
            >
              Deploy
            </Link>
            <Link 
              to="/admin" 
              className={`nav-link ${location.pathname === '/admin' ? 'active' : ''}`}
            >
              Admin
            </Link>
          </nav>
          
          <WalletButton />
        </div>
      </header>
      
      <main className="main-content">
        {children}
      </main>
    </div>
  );
}

export default Layout;

