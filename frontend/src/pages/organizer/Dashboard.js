import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import { organizerService } from '../../services/services';
import './Organizer.css';

const OrganizerDashboard = () => {
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [carouselIndex, setCarouselIndex] = useState(0);
  const eventsPerPage = 3;

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const data = await organizerService.getDashboard();
      setDashboardData(data);
    } catch (error) {
      console.error('Error fetching dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const getStatusBadgeClass = (status) => {
    const classes = {
      'Published': 'status-published',
      'Draft': 'status-draft',
      'Ongoing': 'status-ongoing',
      'Completed': 'status-completed',
      'Closed': 'status-closed'
    };
    return classes[status] || '';
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', { 
      month: 'short', day: 'numeric', year: 'numeric'
    });
  };

  const nextSlide = () => {
    const totalSlides = Math.ceil((dashboardData?.events?.length || 0) / eventsPerPage);
    setCarouselIndex((prev) => (prev + 1) % totalSlides);
  };

  const prevSlide = () => {
    const totalSlides = Math.ceil((dashboardData?.events?.length || 0) / eventsPerPage);
    setCarouselIndex((prev) => (prev - 1 + totalSlides) % totalSlides);
  };

  const getCarouselEvents = () => {
    const events = dashboardData?.events || [];
    const start = carouselIndex * eventsPerPage;
    return events.slice(start, start + eventsPerPage);
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading your dashboard...</p>
      </div>
    );
  }

  const analytics = dashboardData?.analytics || {};
  const completedEventStats = dashboardData?.completedEventStats || {};

  return (
    <div className="page-wrapper">
      <Navbar role="organizer" onLogout={handleLogout} />
      <div className="dashboard-container organizer-dashboard">
        {/* Header */}
        <div className="dashboard-header">
          <div className="header-content">
            <h1>Organizer Dashboard</h1>
            <p className="subtitle">Manage your events and track performance</p>
          </div>
          <button 
            className="btn-primary"
            onClick={() => navigate('/organizer/create-event')}
          >
            <span className="icon">➕</span>
            Create New Event
          </button>
        </div>

        {/* Quick Stats */}
        <div className="stats-overview">
          <div className="stat-box gradient-blue">
            <div className="stat-icon">📊</div>
            <div className="stat-details">
              <h3>{analytics.totalEvents || 0}</h3>
              <p>Total Events</p>
            </div>
          </div>
          <div className="stat-box gradient-green">
            <div className="stat-icon">✅</div>
            <div className="stat-details">
              <h3>{analytics.completedEvents || 0}</h3>
              <p>Completed</p>
            </div>
          </div>
          <div className="stat-box gradient-purple">
            <div className="stat-icon">👥</div>
            <div className="stat-details">
              <h3>{analytics.totalRegistrations || 0}</h3>
              <p>Registrations</p>
            </div>
          </div>
          <div className="stat-box gradient-orange">
            <div className="stat-icon">💰</div>
            <div className="stat-details">
              <h3>₹{analytics.totalRevenue || 0}</h3>
              <p>Revenue</p>
            </div>
          </div>
        </div>

        {/* Completed Events Analytics */}
        {analytics.completedEvents > 0 && (
          <section className="dashboard-section analytics-section">
            <div className="section-header">
              <h2>
                <span className="icon-emoji">📈</span>
                Completed Events Analytics
              </h2>
            </div>
            <div className="analytics-grid">
              <div className="analytics-card">
                <div className="analytics-icon">🎟️</div>
                <div className="analytics-content">
                  <h4>Total Registrations</h4>
                  <p className="analytics-value">{completedEventStats.totalRegistrations || 0}</p>
                </div>
              </div>
              <div className="analytics-card">
                <div className="analytics-icon">💵</div>
                <div className="analytics-content">
                  <h4>Total Revenue</h4>
                  <p className="analytics-value">₹{completedEventStats.totalRevenue || 0}</p>
                </div>
              </div>
              <div className="analytics-card">
                <div className="analytics-icon">🛍️</div>
                <div className="analytics-content">
                  <h4>Merchandise Sales</h4>
                  <p className="analytics-value">{completedEventStats.totalSales || 0} items</p>
                </div>
              </div>
              <div className="analytics-card">
                <div className="analytics-icon">✔️</div>
                <div className="analytics-content">
                  <h4>Attendance Rate</h4>
                  <p className="analytics-value">{completedEventStats.attendanceRate || 0}%</p>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Events Carousel */}
        <section className="dashboard-section">
          <div className="section-header">
            <h2>
              <span className="icon-emoji">🎭</span>
              My Events
            </h2>
            <div className="carousel-controls">
              <button onClick={prevSlide} className="carousel-btn" disabled={!dashboardData?.events?.length}>
                ←
              </button>
              <span className="carousel-indicator">
                {dashboardData?.events?.length ? `${carouselIndex + 1} / ${Math.ceil(dashboardData.events.length / eventsPerPage)}` : '0 / 0'}
              </span>
              <button onClick={nextSlide} className="carousel-btn" disabled={!dashboardData?.events?.length}>
                →
              </button>
            </div>
          </div>

          {dashboardData?.events?.length > 0 ? (
            <div className="events-carousel">
              <div className="events-carousel-track">
                {getCarouselEvents().map((event) => (
                  <div key={event._id} className="event-card-carousel">
                    <div className="event-card-header">
                      <h3>{event.eventName}</h3>
                      <span className={`status-badge ${getStatusBadgeClass(event.status)}`}>
                        {event.status}
                      </span>
                    </div>
                    
                    <div className="event-card-type">
                      <span className="type-badge">{event.eventType}</span>
                    </div>

                    <p className="event-card-description">
                      {event.eventDescription?.substring(0, 80)}...
                    </p>

                    <div className="event-card-stats">
                      <div className="stat-item">
                        <span className="stat-icon">📅</span>
                        <span className="stat-text">{formatDate(event.eventStartDate)}</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-icon">👥</span>
                        <span className="stat-text">{event.currentRegistrations || 0}/{event.registrationLimit}</span>
                      </div>
                      <div className="stat-item">
                        <span className="stat-icon">💰</span>
                        <span className="stat-text">
                          {event.registrationFee === 0 ? 'FREE' : `₹${event.registrationFee}`}
                        </span>
                      </div>
                    </div>

                    <div className="event-card-actions">
                      <button 
                        className="btn-view-details"
                        onClick={() => navigate(`/organizer/events/${event._id}`)}
                      >
                        View Details →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-icon">📋</div>
              <h3>No events yet</h3>
              <p>Create your first event to get started!</p>
              <button 
                className="btn-primary"
                onClick={() => navigate('/organizer/create-event')}
              >
                <span className="icon">➕</span>
                Create Your First Event
              </button>
            </div>
          )}
        </section>

        {/* Event Analytics for Completed Events */}
        {analytics.completedEvents > 0 && (
          <section className="dashboard-section analytics-section">
            <div className="section-header">
              <h2>
                <span className="icon-emoji">📈</span>
                Event Analytics (Completed Events)
              </h2>
            </div>

            <div className="analytics-grid">
              <div className="analytics-card">
                <div className="analytics-icon">🎫</div>
                <div className="analytics-content">
                  <h4>Total Registrations</h4>
                  <p className="analytics-value">{completedEventStats.totalRegistrations || 0}</p>
                  <span className="analytics-subtitle">Across all completed events</span>
                </div>
              </div>

              <div className="analytics-card">
                <div className="analytics-icon">💵</div>
                <div className="analytics-content">
                  <h4>Total Revenue</h4>
                  <p className="analytics-value">₹{completedEventStats.totalRevenue || 0}</p>
                  <span className="analytics-subtitle">From completed events</span>
                </div>
              </div>

              <div className="analytics-card">
                <div className="analytics-icon">📊</div>
                <div className="analytics-content">
                  <h4>Total Sales</h4>
                  <p className="analytics-value">{completedEventStats.totalSales || 0}</p>
                  <span className="analytics-subtitle">Merchandise sold</span>
                </div>
              </div>

              <div className="analytics-card">
                <div className="analytics-icon">✅</div>
                <div className="analytics-content">
                  <h4>Attendance Rate</h4>
                  <p className="analytics-value">
                    {completedEventStats.attendanceRate ? `${completedEventStats.attendanceRate}%` : 'N/A'}
                  </p>
                  <span className="analytics-subtitle">Participants who attended</span>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Quick Actions */}
        <section className="dashboard-section">
          <div className="section-header">
            <h2>
              <span className="icon-emoji">⚡</span>
              Quick Actions
            </h2>
          </div>

          <div className="quick-actions-grid">
            <button 
              className="quick-action-card"
              onClick={() => navigate('/organizer/create-event')}
            >
              <div className="quick-action-icon">➕</div>
              <h4>Create Event</h4>
              <p>Start a new event</p>
            </button>

            <button 
              className="quick-action-card"
              onClick={() => navigate('/organizer/ongoing-events')}
            >
              <div className="quick-action-icon">🎯</div>
              <h4>Ongoing Events</h4>
              <p>Manage active events</p>
            </button>

            <button 
              className="quick-action-card"
              onClick={() => navigate('/organizer/profile')}
            >
              <div className="quick-action-icon">⚙️</div>
              <h4>Settings</h4>
              <p>Update your profile</p>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};

export default OrganizerDashboard;
