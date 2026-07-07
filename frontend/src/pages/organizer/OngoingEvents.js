import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import { eventService } from '../../services/services';
import './Organizer.css';

const OngoingEvents = () => {
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOngoingEvents();
  }, []);

  const fetchOngoingEvents = async () => {
    try {
      const response = await fetch('/api/organizers/dashboard', {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        }
      });
      const data = await response.json();
      const now = new Date();
      // Show events that are explicitly 'Ongoing' OR Published events that have started but not yet ended
      const ongoingEvents = data.events.filter(e => {
        const startDate = new Date(e.eventStartDate);
        const endDate = new Date(e.eventEndDate);
        return e.status === 'Ongoing' || (
          (e.status === 'Published' || e.status === 'Ongoing') &&
          startDate <= now &&
          endDate >= now
        );
      });
      setEvents(ongoingEvents);
    } catch (error) {
      console.error('Error fetching ongoing events:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading ongoing events...</p>
      </div>
    );
  }

  return (
    <div className="page-wrapper">
      <Navbar role="organizer" onLogout={handleLogout} />
      <div className="dashboard-container">
        <div className="dashboard-header">
          <div className="header-content">
            <h1>🎯 Ongoing Events</h1>
            <p className="subtitle">Manage your active events</p>
          </div>
          <button
            className="btn-secondary"
            onClick={() => navigate('/organizer/dashboard')}
          >
            ← Back to Dashboard
          </button>
        </div>

        {events.length > 0 ? (
          <div className="events-grid">
            {events.map((event) => (
              <div key={event._id} className="event-card-large">
                <div className="event-card-header-large">
                  <h2>{event.eventName}</h2>
                  <span className="status-badge status-ongoing">Ongoing</span>
                </div>

                <div className="event-type-badge">
                  <span className="type-badge">{event.eventType}</span>
                </div>

                <p className="event-description-large">
                  {event.eventDescription?.substring(0, 150)}...
                </p>

                <div className="event-meta-grid">
                  <div className="meta-item">
                    <span className="meta-label">Started</span>
                    <span className="meta-value">{formatDate(event.eventStartDate)}</span>
                  </div>
                  <div className="meta-item">
                    <span className="meta-label">Ends</span>
                    <span className="meta-value">{formatDate(event.eventEndDate)}</span>
                  </div>
                  <div className="meta-item">
                    <span className="meta-label">Registrations</span>
                    <span className="meta-value">{event.currentRegistrations || 0} / {event.registrationLimit}</span>
                  </div>
                  <div className="meta-item">
                    <span className="meta-label">Venue</span>
                    <span className="meta-value">{event.venue}</span>
                  </div>
                </div>

                <div className="event-actions-large">
                  <button
                    className="btn-view"
                    onClick={() => navigate(`/organizer/events/${event._id}`)}
                  >
                    📊 View Details
                  </button>
                  <button
                    className="btn-edit"
                    onClick={() => navigate(`/organizer/events/${event._id}/edit`)}
                  >
                    ⚙️ Manage Event
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-icon">📅</div>
            <h3>No Ongoing Events</h3>
            <p>You don't have any ongoing events at the moment.</p>
            <button
              className="btn-primary"
              onClick={() => navigate('/organizer/dashboard')}
            >
              Back to Dashboard
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default OngoingEvents;
