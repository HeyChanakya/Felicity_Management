import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import EventCard from '../../components/common/EventCard';
import { eventService, participantService } from '../../services/services';
import './Participant.css';

const BrowseEvents = () => {
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [trendingEvents, setTrendingEvents] = useState([]);
  const [recommendedEvents, setRecommendedEvents] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({
    eventType: '',
    eligibility: '',
    startDate: '',
    endDate: '',
    followedClubsOnly: false
  });
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState(null);
  const [sortBy, setSortBy] = useState('recommended'); // recommended, date, name

  useEffect(() => {
    fetchProfile();
    fetchTrendingEvents();
  }, []);

  useEffect(() => {
    fetchEvents();
  }, [filters, searchTerm]);

  useEffect(() => {
    if (events.length > 0 && profile) {
      organizeEvents();
    }
  }, [events, profile, sortBy]);

  const fetchProfile = async () => {
    try {
      const data = await participantService.getProfile();
      setProfile(data);
    } catch (error) {
      console.error('Error fetching profile:', error);
    }
  };

  const fetchTrendingEvents = async () => {
    try {
      const response = await fetch('http://localhost:5000/api/events/trending');
      const data = await response.json();
      setTrendingEvents(data);
    } catch (error) {
      console.error('Error fetching trending events:', error);
    }
  };

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const params = {};
      if (searchTerm) params.search = searchTerm;
      if (filters.eventType) params.eventType = filters.eventType;
      if (filters.eligibility) params.eligibility = filters.eligibility;
      // For date filters, send ISO strings so backend Date parsing is consistent
      if (filters.startDate) {
        const start = new Date(filters.startDate);
        params.startDate = start.toISOString();
      }
      if (filters.endDate) {
        const end = new Date(filters.endDate);
        params.endDate = end.toISOString();
      }
      
      // Add followed clubs filter
      if (filters.followedClubsOnly && profile?.followedClubs?.length > 0) {
        const clubIds = profile.followedClubs.map(c => c._id || c).join(',');
        params.followedClubs = clubIds;
      }

      const data = await eventService.getAllEvents(params);
      setEvents(data);
    } catch (error) {
      console.error('Error fetching events:', error);
    } finally {
      setLoading(false);
    }
  };

  const organizeEvents = () => {
    if (sortBy === 'recommended' && profile) {
      // Score events based on user preferences
      const scoredEvents = events.map(event => {
        let score = 0;
        
        // Check if organizer is followed
        const isFollowedOrganizer = profile.followedClubs?.some(
          clubId => clubId === event.organizer?._id || clubId._id === event.organizer?._id
        );
        if (isFollowedOrganizer) score += 50;

        // Check if event category matches interests
        const eventCategory = event.organizer?.category || '';
        const matchesInterest = profile.areasOfInterest?.some(interest => 
          eventCategory.toLowerCase().includes(interest.toLowerCase()) ||
          event.eventName.toLowerCase().includes(interest.toLowerCase()) ||
          event.eventDescription.toLowerCase().includes(interest.toLowerCase())
        );
        if (matchesInterest) score += 30;

        // Boost recent events
        const eventDate = new Date(event.eventStartDate);
        const daysUntilEvent = (eventDate - new Date()) / (1000 * 60 * 60 * 24);
        if (daysUntilEvent >= 0 && daysUntilEvent <= 7) score += 20;

        return { ...event, recommendationScore: score };
      });

      // Sort by score
      const sorted = scoredEvents.sort((a, b) => b.recommendationScore - a.recommendationScore);
      setRecommendedEvents(sorted);
    } else if (sortBy === 'date') {
      const sorted = [...events].sort((a, b) => 
        new Date(a.eventStartDate) - new Date(b.eventStartDate)
      );
      setRecommendedEvents(sorted);
    } else if (sortBy === 'name') {
      const sorted = [...events].sort((a, b) => 
        a.eventName.localeCompare(b.eventName)
      );
      setRecommendedEvents(sorted);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  return (
    <div className="page-wrapper">
      <Navbar role="participant" onLogout={handleLogout} />
      <div className="browse-container">
        <div className="browse-header">
          <h1>Browse Events</h1>
          {profile && profile.areasOfInterest?.length > 0 && (
            <p className="personalized-hint">
              ✨ Events personalized based on your interests: {profile.areasOfInterest.join(', ')}
            </p>
          )}
        </div>

        <div className="browse-layout">
          {/* Main column: filters + events */}
          <div className="browse-main">
            <div className="filters-panel">
              <div className="search-box">
                <span className="search-icon">🔍</span>
                <input
                  type="text"
                  placeholder="Search events or organizers (fuzzy search)..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="search-input"
                />
                {searchTerm && (
                  <button 
                    className="clear-search"
                    onClick={() => setSearchTerm('')}
                  >
                    ×
                  </button>
                )}
              </div>
              
              <div className="filter-row">
                <select 
                  value={filters.eventType}
                  onChange={(e) => setFilters({...filters, eventType: e.target.value})}
                  className="filter-select"
                >
                  <option value="">All Types</option>
                  <option value="Normal">Normal Events</option>
                  <option value="Merchandise">Merchandise</option>
                </select>

                <select 
                  value={filters.eligibility}
                  onChange={(e) => setFilters({...filters, eligibility: e.target.value})}
                  className="filter-select"
                >
                  <option value="">All Eligibility</option>
                  <option value="IIIT">IIIT Only</option>
                  <option value="Non-IIIT">Non-IIIT</option>
                  <option value="All">All Students</option>
                </select>

                <input
                  type="date"
                  placeholder="Start Date"
                  value={filters.startDate}
                  onChange={(e) => setFilters({...filters, startDate: e.target.value})}
                  className="filter-date"
                />

                <input
                  type="date"
                  placeholder="End Date"
                  value={filters.endDate}
                  onChange={(e) => setFilters({...filters, endDate: e.target.value})}
                  className="filter-date"
                />

                <label className="checkbox-filter">
                  <input
                    type="checkbox"
                    checked={filters.followedClubsOnly}
                    onChange={(e) => setFilters({...filters, followedClubsOnly: e.target.checked})}
                  />
                  <span>Followed Clubs Only</span>
                </label>

                <select 
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="sort-select"
                >
                  <option value="recommended">🌟 Recommended for You</option>
                  <option value="date">📅 Sort by Date</option>
                  <option value="name">🔤 Sort by Name</option>
                </select>

                {(searchTerm || filters.eventType || filters.eligibility || filters.startDate || filters.endDate || filters.followedClubsOnly) && (
                  <button 
                    className="btn-clear-filters"
                    onClick={() => {
                      setSearchTerm('');
                      setFilters({
                        eventType: '',
                        eligibility: '',
                        startDate: '',
                        endDate: '',
                        followedClubsOnly: false
                      });
                    }}
                  >
                    Clear All Filters
                  </button>
                )}
              </div>
            </div>

            {/* Events Grid */}
            {loading ? (
              <div className="loading-section">
                <div className="spinner"></div>
                <p>Loading events...</p>
              </div>
            ) : (
              <div className="events-grid">
                {(recommendedEvents.length > 0 ? recommendedEvents : events).length > 0 ? (
                  (recommendedEvents.length > 0 ? recommendedEvents : events).map((event) => (
                    <div 
                      key={event._id} 
                      className="event-card clickable"
                      onClick={() => navigate(`/participant/events/${event._id}`)}
                    >
                      {event.recommendationScore > 40 && (
                        <div className="recommended-badge">⭐ RECOMMENDED FOR YOU</div>
                      )}
                      <h3>{event.eventName}</h3>
                      <p className="organizer">
                        <span className="icon">🏢</span>
                        {event.organizer?.organizerName}
                      </p>
                      <p className="description">{event.eventDescription?.substring(0, 120)}...</p>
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
                ) : (
                  <div className="empty-state">
                    <div className="empty-icon">🔍</div>
                    <h3>No events found</h3>
                    <p>Try adjusting your filters or search terms</p>
                    {(searchTerm || filters.eventType || filters.eligibility || filters.followedClubsOnly) && (
                      <button 
                        className="btn-primary"
                        onClick={() => {
                          setSearchTerm('');
                          setFilters({
                            eventType: '',
                            eligibility: '',
                            startDate: '',
                            endDate: '',
                            followedClubsOnly: false
                          });
                        }}
                      >
                        Clear Filters
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sidebar: Top 5 events in last 24 hours */}
          <aside className="browse-sidebar">
            {trendingEvents.length > 0 && (
              <section className="trending-section">
                <div className="section-header">
                  <h2>
                    <span className="icon-emoji">🔥</span>
                    Top 5 (24h)
                  </h2>
                </div>
                <div className="trending-grid sidebar">
                  {trendingEvents.map((event, index) => (
                    <div 
                      key={event._id} 
                      className="trending-card"
                      onClick={() => navigate(`/participant/events/${event._id}`)}
                    >
                      <div className="trending-rank">{index + 1}</div>
                      <h4>{event.eventName}</h4>
                      <p className="trending-organizer">{event.organizer?.organizerName}</p>
                      <div className="trending-stats">
                        <span className="stat-item">
                          <span className="icon">👥</span>
                          {event.currentRegistrations || 0}
                        </span>
                        <span className="stat-item">
                          <span className="icon">🎭</span>
                          {event.eventType}
                        </span>
                      </div>
                      <p className="trending-deadline">
                        ⏰ {new Date(event.registrationDeadline).toLocaleDateString()}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};

export default BrowseEvents;
