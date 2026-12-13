import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Home, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import RealHeartIcon from './RealHeartIcon.jsx';
import SessionTimer from './SessionTimer.jsx';

export default function Navbar() {
  const { sessionInfo, logout } = useAuth();

  return (
    <header className="sticky-nav-wrapper">
      <nav className="sticky-nav" aria-label="Main navigation">
        <div className="nav-left">
          <Link to="/" className="nav-brand">
            <span className="brand-gem brand-gem-live" aria-hidden="true">
              <RealHeartIcon size={23} className="real-lubdub-heart" />
            </span>
            <span className="brand-text">
              <span className="brand-word-lead">The Memory </span>
              <span className="brand-word-accent">Box</span>
            </span>
            <span className="brand-camera" aria-hidden="true">
              📸
            </span>
          </Link>
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `nav-pill nav-home-btn ${isActive ? 'nav-pill-active' : ''}`
            }
          >
            <Home size={16} />
            <span>Home</span>
          </NavLink>
        </div>

        <div className="nav-right">
          <SessionTimer expiresAt={sessionInfo?.expiresAt} />
          <button
            type="button"
            onClick={logout}
            className="nav-logout-btn"
            aria-label="Log out"
          >
            <LogOut size={16} />
            <span className="logout-label">Logout</span>
          </button>
        </div>
      </nav>
    </header>
  );
}
