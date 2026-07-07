import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import Navbar from '../../components/common/Navbar';
import { eventService, organizerService, discussionService } from '../../services/services';
import './Organizer.css';

const EventDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  // Discussion Forum state
  const [forumMessages, setForumMessages] = useState([]);
  const [forumLoading, setForumLoading] = useState(false);
  const [newMsg, setNewMsg] = useState('');
  const [msgType, setMsgType] = useState('announcement');
  const [postingMsg, setPostingMsg] = useState(false);
  const socketRef = useRef(null);
  const forumEndRef = useRef(null);
  const currentUserId = localStorage.getItem('userId');

  useEffect(() => {
    fetchEventDetails();
  }, [id]);

  // Initialize socket when forum tab is active
  useEffect(() => {
    if (activeTab !== 'forum') return;
    if (!event) return;
    setForumLoading(true);
    discussionService.getMessages(id)
      .then(data => { setForumMessages(data.data || []); })
      .catch(() => { })
      .finally(() => setForumLoading(false));

    const socket = io(process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000', {
      auth: { token: localStorage.getItem('token') }
    });
    socketRef.current = socket;
    socket.emit('join-event', id);
    socket.on('message-received', msg => {
      setForumMessages(prev => prev.find(m => m._id === msg._id) ? prev : [...prev, msg]);
    });
    socket.on('message-deleted', msgId => {
      setForumMessages(prev => prev.map(m => m._id === msgId ? { ...m, isDeleted: true } : m));
    });
    socket.on('message-pinned', ({ messageId, isPinned }) => {
      setForumMessages(prev => prev.map(m => m._id === messageId ? { ...m, isPinned } : m));
    });
    return () => { socket.emit('leave-event', id); socket.disconnect(); };
  }, [activeTab, id, event]);

  useEffect(() => { forumEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [forumMessages]);

  const handlePostMessage = async () => {
    if (!newMsg.trim() || postingMsg) return;
    setPostingMsg(true);
    try {
      const data = await discussionService.postMessage(id, newMsg.trim(), msgType);
      const msg = data.data;
      setForumMessages(prev => [...prev, msg]);
      socketRef.current?.emit('new-message', { eventId: id, message: msg });
      setNewMsg('');
    } catch (err) { console.error('Post failed'); }
    finally { setPostingMsg(false); }
  };

  const handleDeleteMsg = async (messageId) => {
    try {
      await discussionService.deleteMessage(messageId);
      setForumMessages(prev => prev.map(m => m._id === messageId ? { ...m, isDeleted: true } : m));
      socketRef.current?.emit('delete-message', { eventId: id, messageId });
    } catch (err) { console.error('Delete failed'); }
  };

  const handlePinMsg = async (messageId) => {
    try {
      const data = await discussionService.pinMessage(messageId);
      const isPinned = data.data?.isPinned;
      setForumMessages(prev => prev.map(m => m._id === messageId ? { ...m, isPinned } : m));
      socketRef.current?.emit('pin-message', { eventId: id, messageId, isPinned });
    } catch (err) { console.error('Pin failed'); }
  };

  const fetchEventDetails = async () => {
    try {
      const eventData = await eventService.getEventById(id);
      setEvent(eventData);

      // Fetch analytics and participants
      const analyticsData = await fetch(`/api/events/${id}/analytics`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      }).then(res => res.json());
      setAnalytics(analyticsData);

      const participantsData = await fetch(`/api/events/${id}/participants`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      }).then(res => res.json());
      setParticipants(participantsData);
    } catch (error) {
      console.error('Error fetching event details:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleExportCSV = async () => {
    try {
      const response = await fetch(`/api/events/${id}/participants/export`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${event.eventName}_participants.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (error) {
      console.error('Error exporting CSV:', error);
      alert('Failed to export CSV');
    }
  };

  const getFilteredParticipants = () => {
    return participants.filter(p => {
      const matchesSearch = p.participant.firstName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.participant.lastName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.participant.email.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesFilter = filterStatus === 'all' || p.paymentStatus === filterStatus;
      return matchesSearch && matchesFilter;
    });
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'long', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'
    });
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

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  if (loading) {
    return (
      <div className="loading-container">
        <div className="spinner"></div>
        <p>Loading event details...</p>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="page-wrapper">
        <Navbar role="organizer" onLogout={handleLogout} />
        <div className="dashboard-container">
          <h2>Event not found</h2>
        </div>
      </div>
    );
  }

  return (
    <div className="page-wrapper">
      <Navbar role="organizer" onLogout={handleLogout} />
      <div className="dashboard-container event-detail-page">
        {/* Header */}
        <div className="event-detail-header">
          <button className="btn-back" onClick={() => navigate('/organizer/dashboard')}>
            ← Back to Dashboard
          </button>
          <div className="header-title-section">
            <h1>{event.eventName}</h1>
            <span className={`status-badge ${getStatusBadgeClass(event.status)}`}>
              {event.status}
            </span>
          </div>
          <div className="header-actions">
            {(event.status === 'Draft' || event.status === 'Published') && (
              <button
                className="btn-secondary"
                onClick={() => navigate(`/organizer/events/${id}/edit`)}
              >
                ✏️ Edit Event
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="tabs-container">
          <button
            className={`tab ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            📋 Overview
          </button>
          <button
            className={`tab ${activeTab === 'analytics' ? 'active' : ''}`}
            onClick={() => setActiveTab('analytics')}
          >
            📊 Analytics
          </button>
          <button
            className={`tab ${activeTab === 'participants' ? 'active' : ''}`}
            onClick={() => setActiveTab('participants')}
          >
            👥 Participants ({participants.length})
          </button>
          <button
            className={`tab ${activeTab === 'forum' ? 'active' : ''}`}
            onClick={() => setActiveTab('forum')}
          >
            💬 Forum
          </button>
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="tab-content">
            <section className="detail-section">
              <h2>Event Information</h2>
              <div className="info-grid">
                <div className="info-item">
                  <label>Event Type</label>
                  <p>{event.eventType}</p>
                </div>
                <div className="info-item">
                  <label>Start Date</label>
                  <p>{formatDate(event.eventStartDate)}</p>
                </div>
                <div className="info-item">
                  <label>End Date</label>
                  <p>{formatDate(event.eventEndDate)}</p>
                </div>
                <div className="info-item">
                  <label>Registration Deadline</label>
                  <p>{formatDate(event.registrationDeadline)}</p>
                </div>
                <div className="info-item">
                  <label>Venue</label>
                  <p>{event.venue}</p>
                </div>
                <div className="info-item">
                  <label>Eligibility</label>
                  <p>{event.eligibility}</p>
                </div>
                <div className="info-item">
                  <label>Registration Fee</label>
                  <p>{event.registrationFee === 0 ? 'FREE' : `₹${event.registrationFee}`}</p>
                </div>
                <div className="info-item">
                  <label>Registration Limit</label>
                  <p>{event.currentRegistrations || 0} / {event.registrationLimit}</p>
                </div>
                {event.teamSize && (
                  <div className="info-item">
                    <label>Team Size</label>
                    <p>{event.teamSize.min} - {event.teamSize.max}</p>
                  </div>
                )}
              </div>
            </section>

            <section className="detail-section">
              <h2>Description</h2>
              <p className="description-text">{event.eventDescription}</p>
            </section>

            {event.eventType === 'Merchandise' && event.merchandiseDetails && (
              <section className="detail-section">
                <h2>Merchandise Details</h2>
                <div className="merchandise-info">
                  <p><strong>Price:</strong> ₹{event.merchandiseDetails.price}</p>
                  <p><strong>Category:</strong> {event.merchandiseDetails.category}</p>
                  <h3>Available Variants:</h3>
                  <div className="variants-grid">
                    {event.merchandiseDetails.variants.map((variant, idx) => (
                      <div key={idx} className="variant-card">
                        <p><strong>Size:</strong> {variant.size}</p>
                        <p><strong>Color:</strong> {variant.color}</p>
                        <p><strong>Stock:</strong> {variant.stock}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {event.customFields && event.customFields.length > 0 && (
              <section className="detail-section">
                <h2>Custom Registration Fields</h2>
                <div className="custom-fields-list">
                  {event.customFields.map((field, idx) => (
                    <div key={idx} className="custom-field-item">
                      <p><strong>{field.fieldName}</strong> ({field.fieldType})</p>
                      <p>Required: {field.isRequired ? 'Yes' : 'No'}</p>
                      {field.options && field.options.length > 0 && (
                        <p>Options: {field.options.join(', ')}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* Analytics Tab */}
        {activeTab === 'analytics' && (
          <div className="tab-content">
            <div className="analytics-overview">
              <div className="analytics-card-large">
                <div className="analytics-icon">🎫</div>
                <div className="analytics-content">
                  <h4>Total Registrations</h4>
                  <p className="analytics-value-large">{analytics?.totalRegistrations || 0}</p>
                  <span className="analytics-subtitle">
                    {event.registrationLimit
                      ? `${(((analytics?.totalRegistrations || 0) / event.registrationLimit) * 100).toFixed(1)}% of capacity`
                      : 'Registrations so far'}
                  </span>
                </div>
              </div>

              <div className="analytics-card-large">
                <div className="analytics-icon">✅</div>
                <div className="analytics-content">
                  <h4>Attendance</h4>
                  <p className="analytics-value-large">{analytics?.attendance || 0}</p>
                  <span className="analytics-subtitle">
                    {analytics?.attendanceRate || 0}% attendance rate
                  </span>
                </div>
              </div>

              {typeof analytics?.teamCompletion === 'number' && (
                <div className="analytics-card-large">
                  <div className="analytics-icon">👥</div>
                  <div className="analytics-content">
                    <h4>Team Completion</h4>
                    <p className="analytics-value-large">{analytics.teamCompletion}%</p>
                    <span className="analytics-subtitle">Teams with required members</span>
                  </div>
                </div>
              )}

              {event.eventType === 'Merchandise' && (
                <div className="analytics-card-large">
                  <div className="analytics-icon">📦</div>
                  <div className="analytics-content">
                    <h4>Total Sales</h4>
                    <p className="analytics-value-large">{analytics?.totalSales || 0}</p>
                    <span className="analytics-subtitle">Items sold</span>
                  </div>
                </div>
              )}

              <div className="analytics-card-large">
                <div className="analytics-icon">💰</div>
                <div className="analytics-content">
                  <h4>Total Revenue</h4>
                  <p className="analytics-value-large">₹{analytics?.totalRevenue || 0}</p>
                  <span className="analytics-subtitle">From registration fees</span>
                </div>
              </div>
            </div>

            {/* Registration Timeline */}
            <section className="detail-section">
              <h2>Registration Timeline</h2>
              <div className="timeline-chart">
                {analytics?.registrationTimeline && analytics.registrationTimeline.length > 0 ? (
                  <div className="timeline-bars">
                    {analytics.registrationTimeline.map((day, idx) => (
                      <div key={idx} className="timeline-day">
                        <div
                          className="timeline-bar"
                          style={{
                            height: `${(day.count / Math.max(...analytics.registrationTimeline.map(d => d.count))) * 100}%`
                          }}
                        >
                          <span className="bar-label">{day.count}</span>
                        </div>
                        <span className="day-label">{new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="no-data">No registration data available</p>
                )}
              </div>
            </section>
          </div>
        )}

        {/* Participants Tab */}
        {activeTab === 'participants' && (
          <div className="tab-content">
            <div className="participants-controls">
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="filter-select"
              >
                <option value="all">All Status</option>
                <option value="Paid">Paid</option>
                <option value="Pending">Pending</option>
              </select>
              <button className="btn-export" onClick={handleExportCSV}>
                📥 Export CSV
              </button>
            </div>

            <div className="participants-table-container">
              <table className="participants-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>College</th>
                    <th>Payment Status</th>
                    <th>Registration Date</th>
                    <th>Attendance</th>
                  </tr>
                </thead>
                <tbody>
                  {getFilteredParticipants().map((registration) => (
                    <tr key={registration._id}>
                      <td>{registration.participant.firstName} {registration.participant.lastName}</td>
                      <td>{registration.participant.email}</td>
                      <td>{registration.participant.collegeName || 'N/A'}</td>
                      <td>
                        <span className={`payment-status ${registration.paymentStatus.toLowerCase()}`}>
                          {registration.paymentStatus}
                        </span>
                      </td>
                      <td>{new Date(registration.createdAt).toLocaleDateString()}</td>
                      <td>
                        <span className={`attendance-badge ${registration.attendance?.marked ? 'present' : 'absent'}`}>
                          {registration.attendance?.marked ? '✓ Present' : '✗ Absent'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {getFilteredParticipants().length === 0 && (
                <div className="no-participants">
                  <p>No participants found</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Discussion Forum Tab */}
        {activeTab === 'forum' && (
          <div className="tab-content">
            <div style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2>💬 Event Discussion Forum</h2>
              <span style={{ color: '#aaa', fontSize: '13px' }}>Real-time · {forumMessages.filter(m => !m.isDeleted).length} messages</span>
            </div>

            {/* Messages */}
            <div style={
              {
                maxHeight: '440px', overflowY: 'auto', background: '#0d0d1a', borderRadius: '10px',
                padding: '12px', marginBottom: '16px', border: '1px solid #222'
              }
            }>
              {forumLoading && <p style={{ color: '#aaa', textAlign: 'center', padding: '20px' }}>Loading messages...</p>}
              {!forumLoading && forumMessages.filter(m => !m.isDeleted).length === 0 && (
                <div style={{ textAlign: 'center', padding: '40px', color: '#555' }}>
                  <div style={{ fontSize: '36px', marginBottom: '8px' }}>💬</div>
                  <p>No messages yet. Post the first announcement!</p>
                </div>
              )}
              {[...forumMessages]
                .sort((a, b) => (a.isPinned === b.isPinned ? 0 : a.isPinned ? -1 : 1))
                .filter(m => !m.isDeleted)
                .map(msg => (
                  <div key={msg._id} style={{
                    marginBottom: '14px', padding: '10px 14px',
                    borderLeft: msg.isPinned ? '3px solid #ffa500' : msg.messageType === 'announcement' ? '3px solid #667eea' : '3px solid #303050',
                    background: msg.isPinned ? '#1a1400' : msg.messageType === 'announcement' ? '#0d0d2a' : '#111120',
                    borderRadius: '8px'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '4px' }}>
                      <div>
                        {msg.isPinned && <span style={{ color: '#ffa500', fontSize: '11px', marginRight: '6px' }}>📌</span>}
                        {msg.messageType === 'announcement' && <span style={{ color: '#667eea', fontSize: '11px', marginRight: '6px' }}>📢</span>}
                        {msg.messageType === 'question' && <span style={{ color: '#00a855', fontSize: '11px', marginRight: '6px' }}>❓</span>}
                        <span style={{ color: msg.sender.userType === 'Organizer' ? '#667eea' : '#e0e0e0', fontWeight: 'bold', fontSize: '14px' }}>
                          {msg.sender.name}
                          {msg.sender.userType === 'Organizer' && <span style={{ fontSize: '11px', marginLeft: '4px', color: '#667eea' }}>🏢</span>}
                        </span>
                      </div>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <span style={{ color: '#555', fontSize: '11px' }}>{new Date(msg.createdAt).toLocaleTimeString()}</span>
                        <button onClick={() => handlePinMsg(msg._id)} title={msg.isPinned ? 'Unpin' : 'Pin'}
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: msg.isPinned ? '#ffa500' : '#555', fontSize: '14px', padding: '0' }}>📌</button>
                        <button onClick={() => handleDeleteMsg(msg._id)} title="Delete"
                          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ff4444', fontSize: '14px', padding: '0' }}>🗑️</button>
                      </div>
                    </div>
                    <p style={{ color: '#d0d0d0', margin: 0, fontSize: '14px', lineHeight: '1.5' }}>{msg.content}</p>
                    {/* Reactions summary */}
                    {msg.reactions?.length > 0 && (
                      <div style={{ marginTop: '6px', display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {['👍', '❤️', '😂', '🎉', '🤔', '🔥'].map(emoji => {
                          const count = msg.reactions.filter(r => r.emoji === emoji).length;
                          return count > 0 ? <span key={emoji} style={{ background: '#1a1a2e', borderRadius: '12px', padding: '2px 8px', fontSize: '12px', color: '#aaa' }}>{emoji} {count}</span> : null;
                        })}
                      </div>
                    )}
                  </div>
                ))}
              <div ref={forumEndRef} />
            </div>

            {/* Post Input */}
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <select value={msgType} onChange={e => setMsgType(e.target.value)}
                style={{ padding: '10px', background: '#1a1a2e', border: '1px solid #444', borderRadius: '8px', color: '#e0e0e0' }}>
                <option value="announcement">📢 Announcement</option>
                <option value="message">💬 Message</option>
              </select>
              <input type="text" value={newMsg} onChange={e => setNewMsg(e.target.value)}
                onKeyPress={e => e.key === 'Enter' && handlePostMessage()}
                placeholder="Post an announcement or message... (Enter to send)"
                style={{ flex: 1, padding: '10px 14px', background: '#1a1a2e', border: '1px solid #444', borderRadius: '8px', color: '#e0e0e0', fontSize: '14px' }} />
              <button className="btn-primary" onClick={handlePostMessage} disabled={!newMsg.trim() || postingMsg}>
                {postingMsg ? '...' : '📨 Post'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default EventDetail;
