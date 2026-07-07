import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import { organizerService, participantService, eventService } from '../../services/services';
import './Participant.css';

const OrganizerDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [organizer, setOrganizer] = useState(null);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [pastEvents, setPastEvents] = useState([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('upcoming');

  useEffect(() => {
    fetchOrganizerDetails();
    checkFollowStatus();
  }, [id]);

  const fetchOrganizerDetails = async () => {
    try {
      const data = await organizerService.getOrganizerById(id);
      // Backend returns { organizer, upcomingEvents, pastEvents }
      setOrganizer(data.organizer || data);
      setUpcomingEvents(data.upcomingEvents || []);
      setPastEvents(data.pastEvents || []);
    } catch (error) {
      console.error('Error fetching organizer:', error);
    } finally {
      setLoading(false);
    }
  };

  const checkFollowStatus = async () => {
    try {
      const profile = await participantService.getProfile();
      const following = profile.followedClubs?.some(
        club => (club._id || club) === id
      );
      setIsFollowing(following);
    } catch (error) {
      console.error('Error checking follow status:', error);
    }
  };

  const handleFollowToggle = async () => {
    try {
      await participantService.followOrganizer(id);
      setIsFollowing(!isFollowing);
      
      // Update follower count locally
      if (organizer) {
        setOrganizer({
          ...organizer,
          followers: isFollowing 
            ? (organizer.followers || []).filter(f => f !== id)
            : [...(organizer.followers || []), id]
        });
      }
    } catch (error) {
      console.error('Error toggling follow:', error);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const getCategoryIcon = (category) => {
    const icons = {
      'Arts & Performance': '🎭',
      'Technology': '💻',
      'Arts & Media': '🎨',
      'Literature & Writing': '📚',
      'Sports & Fitness': '⚽',
      'Academic': '🎓',
      'Business & Innovation': '💼',
      'Social & Environmental': '🌱',
      'Fashion & Design': '👗',
      'Gaming': '🎮'
    };
    return icons[category] || '🏛️';
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading organizer details...</p>
      </div>
    );
  }

  if (!organizer) {
    return (
      <div className="error-container">
        <div className="error-icon">⚠️</div>
        <h2>Organizer not found</h2>
        <button onClick={() => navigate('/participant/clubs')} className="btn-primary">
          Back to Clubs
        </button>
      </div>
    );
  }

  return (
    <div>
      <Navbar role="participant" onLogout={handleLogout} />
      <div className="organizer-detail-container">
        {/* Organizer Header */}
        <div className="organizer-header">
          <div className="organizer-header-content">
            <div className="organizer-icon-large">
              {getCategoryIcon(organizer.category)}
            </div>
            <div className="organizer-info">
              <h1>{organizer.organizerName}</h1>
              <p className="organizer-category">
                <span className="icon">🏷️</span>
                {organizer.category}
              </p>
              <p className="organizer-followers">
                <span className="icon">👥</span>
                {organizer.followers?.length || 0} followers
              </p>
            </div>
          </div>
          
          <button 
            onClick={handleFollowToggle}
            className={`btn-follow ${isFollowing ? 'following' : ''}`}
          >
            {isFollowing ? (
              <>
                <span className="icon">✓</span>
                Following
              </>
            ) : (
              <>
                <span className="icon">+</span>
                Follow
              </>
            )}
          </button>
        </div>

        {/* Organizer Details */}
        <div className="organizer-details-grid">
          <section className="detail-card">
            <h2>
              <span className="icon-emoji">ℹ️</span>
              About
            </h2>
            {organizer.description ? (
              <p className="organizer-description">{organizer.description}</p>
            ) : (
              <p className="text-muted">No description available.</p>
            )}
          </section>

          <section className="detail-card">
            <h2>
              <span className="icon-emoji">📧</span>
              Contact Information
            </h2>
            <div className="contact-info">
              <p>
                <strong>Email:</strong> 
                <a href={`mailto:${organizer.contactEmail}`} className="contact-link">
                  {organizer.contactEmail}
                </a>
              </p>
              {organizer.contactNumber && (
                <p>
                  <strong>Phone:</strong> {organizer.contactNumber}
                </p>
              )}
            </div>
          </section>
        </div>

        {/* Events Section */}
        <section className="events-section">
          <div className="section-header">
            <h2>
              <span className="icon-emoji">📅</span>
              Events
            </h2>
          </div>

          <div className="tabs">
            <button 
              className={`tab-button ${activeTab === 'upcoming' ? 'active' : ''}`}
              onClick={() => setActiveTab('upcoming')}
            >
              Upcoming ({upcomingEvents.length})
            </button>
            <button 
              className={`tab-button ${activeTab === 'past' ? 'active' : ''}`}
              onClick={() => setActiveTab('past')}
            >
              Past ({pastEvents.length})
            </button>
          </div>

          <div className="events-grid">
            {activeTab === 'upcoming' && upcomingEvents.length > 0 ? (
              upcomingEvents.map(event => (
                <div 
                  key={event._id} 
                  className="event-card clickable"
                  onClick={() => navigate(`/participant/events/${event._id}`)}
                >
                  <h3>{event.eventName}</h3>
                  <p className="event-description">
                    {event.eventDescription?.substring(0, 120)}...
                  </p>
                  <div className="event-meta">
                    <span className="badge">{event.eventType}</span>
                    <span className="badge">{event.eligibility}</span>
                    {event.registrationFee > 0 ? (
                      <span className="fee">₹{event.registrationFee}</span>
                    ) : (
                      <span className="fee-free">FREE</span>
                    )}
                  </div>
                  <div className="event-stats">
                    <span className="stat">
                      <span className="icon">👥</span>
                      {event.currentRegistrations || 0}/{event.registrationLimit}
                    </span>
                    <span className="stat">
                      <span className="icon">📅</span>
                      {new Date(event.eventStartDate).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="deadline">
                    Registration Deadline: {new Date(event.registrationDeadline).toLocaleDateString()}
                  </p>
                </div>
              ))
            ) : activeTab === 'past' && pastEvents.length > 0 ? (
              pastEvents.map(event => (
                <div 
                  key={event._id} 
                  className="event-card past-event"
                  onClick={() => navigate(`/participant/events/${event._id}`)}
                >
                  <div className="past-badge">Completed</div>
                  <h3>{event.eventName}</h3>
                  <p className="event-description">
                    {event.eventDescription?.substring(0, 120)}...
                  </p>
                  <div className="event-meta">
                    <span className="badge">{event.eventType}</span>
                    <span className="stat">
                      <span className="icon">📅</span>
                      {new Date(event.eventStartDate).toLocaleDateString()}
                    </span>
                    <span className="stat">
                      <span className="icon">👥</span>
                      {event.currentRegistrations || 0} participated
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="empty-state">
                <div className="empty-icon">📭</div>
                <h3>No {activeTab} events</h3>
                <p>{organizer.organizerName} hasn't organized any {activeTab} events yet.</p>
              </div>
            )}
          </div>
        </section>

        {/* Back Button */}
        <div className="action-buttons">
          <button 
            onClick={() => navigate('/participant/clubs')}
            className="btn-secondary"
          >
            ← Back to All Clubs
          </button>
        </div>
      </div>
    </div>
  );
};

export default OrganizerDetail;
