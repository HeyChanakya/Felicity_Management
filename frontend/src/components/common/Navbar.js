import React from 'react';
import { Link } from 'react-router-dom';
import './Navbar.css';

const Navbar = ({ role, onLogout }) => {
  const getNavLinks = () => {
    switch (role) {
      case 'participant':
        return (
          <>
            <Link to="/participant/dashboard" className="nav-link">📊 Dashboard</Link>
            <Link to="/participant/browse-events" className="nav-link">🔍 Browse Events</Link>
            <Link to="/participant/clubs" className="nav-link">🏛️ Clubs</Link>
            <Link to="/participant/profile" className="nav-link">👤 Profile</Link>
          </>
        );
      case 'organizer':
        return (
          <>
            <Link to="/organizer/dashboard" className="nav-link">📊 Dashboard</Link>
            <Link to="/organizer/create-event" className="nav-link">➕ Create Event</Link>
            <Link to="/organizer/ongoing-events" className="nav-link">⏰ Ongoing Events</Link>
            <Link to="/organizer/qr-scanner" className="nav-link">📷 QR Scanner</Link>
            <Link to="/organizer/profile" className="nav-link">👤 Profile</Link>
          </>
        );
      case 'admin':
        return (
          <>
            <Link to="/admin/dashboard" className="nav-link">📊 Dashboard</Link>
            <Link to="/admin/organizers" className="nav-link">🏢 Manage Organizers</Link>
            <Link to="/admin/password-requests" className="nav-link">🔑 Password Requests</Link>
          </>
        );
      default:
        return null;
    }
  };

  return (
    <nav className="navbar">
      <div className="navbar-brand">🎉 Felicity</div>
      <div className="navbar-links">
        {getNavLinks()}
        <button onClick={onLogout} className="nav-logout-btn">🚪 Logout</button>
      </div>
    </nav>
  );
};

export default Navbar;
