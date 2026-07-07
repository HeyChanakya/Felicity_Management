import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import Navbar from '../../components/common/Navbar';
import { eventService, registrationService, teamService, discussionService, calendarService } from '../../services/services';
import './Participant.css';

/* ── helpers ─────────────────────────────────────────────────── */
function useCountdown(targetDate) {
  const calcRemaining = useCallback(() => {
    const diff = new Date(targetDate) - new Date();
    if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true };
    return {
      days: Math.floor(diff / 86400000),
      hours: Math.floor((diff % 86400000) / 3600000),
      minutes: Math.floor((diff % 3600000) / 60000),
      seconds: Math.floor((diff % 60000) / 1000),
      expired: false
    };
  }, [targetDate]);
  const [remaining, setRemaining] = useState(calcRemaining);
  useEffect(() => {
    const timer = setInterval(() => setRemaining(calcRemaining()), 1000);
    return () => clearInterval(timer);
  }, [calcRemaining]);
  return remaining;
}

function CountdownTimer({ deadline }) {
  const { days, hours, minutes, seconds, expired } = useCountdown(deadline);
  if (expired) return <span className="countdown-expired">Registration Closed</span>;
  return (
    <div className="countdown-timer">
      <span className="countdown-label">Registration closes in:</span>
      <div className="countdown-boxes">
        {[['d', days], ['h', hours], ['m', minutes], ['s', seconds]].map(([unit, val]) => (
          <div key={unit} className="countdown-box">
            <span className="countdown-num">{String(val).padStart(2, '0')}</span>
            <span className="countdown-unit">{unit}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function PaymentModal({ fee, onConfirm, onCancel, confirming }) {
  return (
    <div className="modal-overlay">
      <div className="modal-card">
        <h2>💳 Confirm Payment</h2>
        <p style={{ color: '#aaa', marginBottom: '20px' }}>You are registering for a paid event. Please confirm your payment.</p>
        <div className="payment-amount">₹{fee}</div>
        <p className="payment-note">🔒 This is a simulated payment. No real money will be charged.</p>
        <div className="modal-actions">
          <button className="btn-secondary" onClick={onCancel} disabled={confirming}>Cancel</button>
          <button className="btn-primary" onClick={onConfirm} disabled={confirming}>
            {confirming ? 'Processing...' : `✅ Pay ₹${fee}`}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Team Creation Modal ─────────────────────────────────────── */
function TeamCreateModal({ event, onClose, onCreated }) {
  const [teamName, setTeamName] = useState('');
  const [teamSize, setTeamSize] = useState(event.hackathonDetails?.minTeamSize || 2);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const min = event.hackathonDetails?.minTeamSize || 2;
  const max = event.hackathonDetails?.maxTeamSize || 5;

  const handleCreate = async () => {
    if (!teamName.trim()) { setError('Team name is required'); return; }
    setLoading(true); setError('');
    try {
      const data = await teamService.createTeam({ eventId: event._id, teamName: teamName.trim(), teamSize });
      onCreated(data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create team');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay">
      <div className="modal-card" style={{ maxWidth: '480px' }}>
        <h2>👥 Create Your Team</h2>
        <p style={{ color: '#aaa', marginBottom: '20px', fontSize: '14px' }}>
          Create a team for <strong>{event.eventName}</strong>. You'll be the team leader and can invite members.
        </p>
        {error && <div className="alert-message alert-danger" style={{ marginBottom: '12px' }}>⚠️ {error}</div>}
        <div className="form-group" style={{ marginBottom: '16px' }}>
          <label style={{ color: '#ccc', display: 'block', marginBottom: '6px' }}>Team Name *</label>
          <input
            type="text"
            value={teamName}
            onChange={e => setTeamName(e.target.value)}
            placeholder="e.g. Code Crushers"
            style={{ width: '100%', padding: '10px', background: '#0d0d1a', border: '1px solid #444', borderRadius: '8px', color: '#e0e0e0', boxSizing: 'border-box' }}
          />
        </div>
        <div className="form-group" style={{ marginBottom: '24px' }}>
          <label style={{ color: '#ccc', display: 'block', marginBottom: '6px' }}>Team Size (max members): {teamSize}</label>
          <input
            type="range"
            min={min} max={max}
            value={teamSize}
            onChange={e => setTeamSize(Number(e.target.value))}
            style={{ width: '100%', accentColor: '#667eea' }}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', color: '#666', fontSize: '12px' }}>
            <span>{min} (min)</span><span>{max} (max)</span>
          </div>
        </div>
        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose} disabled={loading}>Cancel</button>
          <button className="btn-primary" onClick={handleCreate} disabled={loading}>
            {loading ? 'Creating...' : '🚀 Create Team'}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ── Discussion Forum Component ──────────────────────────────── */
function DiscussionForum({ eventId, userRole }) {
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [messageType, setMessageType] = useState('message');
  const [replyTo, setReplyTo] = useState(null);
  const [replyContent, setReplyContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const socketRef = useRef(null);
  const messagesEndRef = useRef(null);
  const currentUserId = localStorage.getItem('userId');

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });

  useEffect(() => {
    fetchMessages();
    // Setup socket.io
    const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000';
    const socket = io(SOCKET_URL, { auth: { token: localStorage.getItem('token') } });
    socketRef.current = socket;
    socket.emit('join-event', eventId);

    socket.on('message-received', (msg) => {
      setMessages(prev => {
        // avoid duplicate if it's our own message that we already added optimistically
        if (prev.find(m => m._id === msg._id)) return prev;
        return [...prev, msg];
      });
    });
    socket.on('message-deleted', (msgId) => {
      setMessages(prev => prev.map(m => m._id === msgId ? { ...m, isDeleted: true } : m));
    });
    socket.on('message-pinned', ({ messageId, isPinned }) => {
      setMessages(prev => prev.map(m => m._id === messageId ? { ...m, isPinned } : m));
    });

    return () => {
      socket.emit('leave-event', eventId);
      socket.disconnect();
    };
  }, [eventId]);

  useEffect(() => { scrollToBottom(); }, [messages]);

  const fetchMessages = async () => {
    try {
      const data = await discussionService.getMessages(eventId);
      setMessages(data.data || []);
    } catch (err) {
      console.error('Failed to load messages');
    } finally {
      setLoading(false);
    }
  };

  const handlePost = async () => {
    if (!newMessage.trim() || posting) return;
    setPosting(true);
    try {
      const data = await discussionService.postMessage(eventId, newMessage.trim(), messageType);
      const msg = data.data;
      setMessages(prev => [...prev, msg]);
      // Broadcast via socket
      socketRef.current?.emit('new-message', { eventId, message: msg });
      setNewMessage('');
      setMessageType('message');
    } catch (err) {
      console.error('Failed to post:', err.response?.data?.message);
    } finally {
      setPosting(false);
    }
  };

  const handleDelete = async (messageId) => {
    try {
      await discussionService.deleteMessage(messageId);
      setMessages(prev => prev.map(m => m._id === messageId ? { ...m, isDeleted: true } : m));
      socketRef.current?.emit('delete-message', { eventId, messageId });
    } catch (err) {
      console.error('Delete failed');
    }
  };

  const handlePin = async (messageId) => {
    try {
      const data = await discussionService.pinMessage(messageId);
      const isPinned = data.data?.isPinned;
      setMessages(prev => prev.map(m => m._id === messageId ? { ...m, isPinned } : m));
      socketRef.current?.emit('pin-message', { eventId, messageId, isPinned });
    } catch (err) {
      console.error('Pin failed');
    }
  };

  const handleReact = async (messageId, emoji) => {
    try {
      const data = await discussionService.reactToMessage(messageId, emoji);
      setMessages(prev => prev.map(m => m._id === messageId ? { ...m, reactions: data.data?.reactions || m.reactions } : m));
    } catch (err) { console.error('React failed'); }
  };

  const handleReply = async (messageId) => {
    if (!replyContent.trim()) return;
    try {
      const data = await discussionService.replyToMessage(messageId, replyContent.trim());
      setMessages(prev => prev.map(m => m._id === messageId ? { ...m, replies: data.data?.replies || m.replies } : m));
      setReplyTo(null);
      setReplyContent('');
    } catch (err) { console.error('Reply failed'); }
  };

  const EMOJIS = ['👍', '❤️', '😂', '🎉', '🤔', '🔥'];

  const getReactionCount = (reactions, emoji) => reactions?.filter(r => r.emoji === emoji).length || 0;
  const hasReacted = (reactions, emoji) => reactions?.some(r => r.userId === currentUserId && r.emoji === emoji);

  if (loading) return <div style={{ padding: '20px', textAlign: 'center', color: '#aaa' }}>Loading forum...</div>;

  // Sort: pinned first, then by date
  const sorted = [...messages].sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return new Date(a.createdAt) - new Date(b.createdAt);
  });

  return (
    <div>
      {/* Message List */}
      <div style={{
        maxHeight: '500px', overflowY: 'auto', padding: '12px',
        background: '#0d0d1a', borderRadius: '10px', marginBottom: '16px',
        border: '1px solid #222'
      }}>
        {sorted.length === 0 && (
          <div style={{ textAlign: 'center', padding: '40px', color: '#555' }}>
            <div style={{ fontSize: '40px', marginBottom: '8px' }}>💬</div>
            <p>No messages yet. Be the first to post!</p>
          </div>
        )}

        {sorted.map(msg => !msg.isDeleted && (
          <div key={msg._id} style={{
            marginBottom: '16px',
            borderLeft: msg.isPinned ? '3px solid #ffa500' : msg.messageType === 'announcement' ? '3px solid #667eea' : '3px solid transparent',
            paddingLeft: '12px',
            background: msg.isPinned ? '#1a1400' : msg.messageType === 'announcement' ? '#0d0d2a' : 'transparent',
            borderRadius: '6px', padding: '10px 12px'
          }}>
            {/* Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' }}>
              <div>
                {msg.isPinned && <span style={{ color: '#ffa500', fontSize: '11px', marginRight: '6px' }}>📌 PINNED</span>}
                {msg.messageType === 'announcement' && <span style={{ color: '#667eea', fontSize: '11px', marginRight: '6px' }}>📢 ANNOUNCEMENT</span>}
                {msg.messageType === 'question' && <span style={{ color: '#00a855', fontSize: '11px', marginRight: '6px' }}>❓ QUESTION</span>}
                <span style={{ color: msg.sender.userType === 'Organizer' ? '#667eea' : '#e0e0e0', fontWeight: 'bold', fontSize: '14px' }}>
                  {msg.sender.name}
                  {msg.sender.userType === 'Organizer' && <span style={{ color: '#667eea', fontSize: '11px', marginLeft: '4px' }}>🏢</span>}
                </span>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <span style={{ color: '#555', fontSize: '11px' }}>
                  {new Date(msg.createdAt).toLocaleString()}
                </span>
                {userRole === 'organizer' && (
                  <>
                    <button onClick={() => handlePin(msg._id)} title={msg.isPinned ? 'Unpin' : 'Pin'} style={{ background: 'none', border: 'none', cursor: 'pointer', color: msg.isPinned ? '#ffa500' : '#555', fontSize: '14px' }}>📌</button>
                    <button onClick={() => handleDelete(msg._id)} title="Delete" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ff4444', fontSize: '14px' }}>🗑️</button>
                  </>
                )}
                {userRole !== 'organizer' && msg.sender.userId === currentUserId && (
                  <button onClick={() => handleDelete(msg._id)} title="Delete" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ff4444', fontSize: '14px' }}>🗑️</button>
                )}
              </div>
            </div>

            {/* Content */}
            <p style={{ color: '#d0d0d0', fontSize: '15px', lineHeight: '1.5', margin: '0 0 8px' }}>{msg.content}</p>

            {/* Reactions */}
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '8px' }}>
              {EMOJIS.map(emoji => {
                const count = getReactionCount(msg.reactions, emoji);
                const reacted = hasReacted(msg.reactions, emoji);
                return (
                  <button
                    key={emoji}
                    onClick={() => handleReact(msg._id, emoji)}
                    style={{
                      background: reacted ? '#1a2a4a' : '#1a1a2e',
                      border: reacted ? '1px solid #667eea' : '1px solid #333',
                      borderRadius: '20px', padding: '3px 8px', cursor: 'pointer',
                      fontSize: '13px', color: '#e0e0e0', display: 'flex', alignItems: 'center', gap: '3px'
                    }}
                  >
                    {emoji} {count > 0 && <span style={{ color: '#888' }}>{count}</span>}
                  </button>
                );
              })}
              <button
                onClick={() => setReplyTo(replyTo === msg._id ? null : msg._id)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#888', fontSize: '12px' }}
              >
                💬 Reply {msg.replies?.length > 0 && `(${msg.replies.length})`}
              </button>
            </div>

            {/* Replies */}
            {msg.replies?.length > 0 && (
              <div style={{ marginLeft: '16px', borderLeft: '2px solid #333', paddingLeft: '12px' }}>
                {msg.replies.map((reply, idx) => (
                  <div key={idx} style={{ marginBottom: '8px' }}>
                    <span style={{ color: '#667eea', fontWeight: 'bold', fontSize: '13px' }}>{reply.sender.name}</span>
                    <span style={{ color: '#555', fontSize: '11px', marginLeft: '8px' }}>{new Date(reply.timestamp).toLocaleTimeString()}</span>
                    <p style={{ color: '#bbb', fontSize: '13px', margin: '2px 0 0' }}>{reply.content}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Reply Input */}
            {replyTo === msg._id && (
              <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                <input
                  type="text"
                  value={replyContent}
                  onChange={e => setReplyContent(e.target.value)}
                  placeholder="Write a reply..."
                  onKeyPress={e => e.key === 'Enter' && handleReply(msg._id)}
                  style={{
                    flex: 1, padding: '8px', background: '#0d0d1a', border: '1px solid #444',
                    borderRadius: '6px', color: '#e0e0e0', fontSize: '13px'
                  }}
                />
                <button onClick={() => handleReply(msg._id)} className="btn-primary" style={{ padding: '6px 14px', fontSize: '13px' }}>↩ Reply</button>
              </div>
            )}
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      {/* Post Input */}
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        {userRole === 'organizer' && (
          <select
            value={messageType}
            onChange={e => setMessageType(e.target.value)}
            style={{ padding: '10px', background: '#1a1a2e', border: '1px solid #444', borderRadius: '8px', color: '#e0e0e0', fontSize: '14px' }}
          >
            <option value="message">💬 Message</option>
            <option value="announcement">📢 Announcement</option>
          </select>
        )}
        {userRole !== 'organizer' && (
          <select
            value={messageType}
            onChange={e => setMessageType(e.target.value)}
            style={{ padding: '10px', background: '#1a1a2e', border: '1px solid #444', borderRadius: '8px', color: '#e0e0e0', fontSize: '14px' }}
          >
            <option value="message">💬 Message</option>
            <option value="question">❓ Question</option>
          </select>
        )}
        <input
          type="text"
          value={newMessage}
          onChange={e => setNewMessage(e.target.value)}
          onKeyPress={e => e.key === 'Enter' && handlePost()}
          placeholder="Write a message... (Enter to send)"
          style={{
            flex: 1, padding: '10px 14px', background: '#1a1a2e',
            border: '1px solid #444', borderRadius: '8px', color: '#e0e0e0', fontSize: '14px'
          }}
        />
        <button className="btn-primary" onClick={handlePost} disabled={!newMessage.trim() || posting}>
          {posting ? '...' : '📨 Send'}
        </button>
      </div>
    </div>
  );
}

/* ── Main Component ─────────────────────────────────────────── */
const EventDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [formData, setFormData] = useState({});
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [purchaseQty, setPurchaseQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [alreadyRegistered, setAlreadyRegistered] = useState(false);
  const [myRegistration, setMyRegistration] = useState(null);
  const [calendarLinks, setCalendarLinks] = useState(null);
  const [loadingCalendar, setLoadingCalendar] = useState(false);
  // Hackathon team state
  const [myTeam, setMyTeam] = useState(null);
  const [showTeamCreate, setShowTeamCreate] = useState(false);
  const [manualInviteCode, setManualInviteCode] = useState('');

  useEffect(() => { fetchEventDetails(); }, [id]);

  const fetchEventDetails = async () => {
    try {
      const data = await eventService.getEventById(id);
      setEvent(data);
      if (data.customFormFields?.length > 0) {
        const init = {};
        data.customFormFields.forEach(f => { init[f.fieldName] = ''; });
        setFormData(init);
      }
      // Check if registered
      try {
        const myRegs = await registrationService.getMyRegistrations();
        if (myRegs) {
          const found = myRegs.find(r => (r.event?._id || r.event) === id);
          if (found) { setAlreadyRegistered(true); setMyRegistration(found); }
        }
      } catch (_) { }
      // Check team for hackathon
      if (data.eventType === 'Hackathon') {
        try {
          const teamsData = await teamService.getMyTeams();
          const t = (teamsData.data || []).find(t => (t.event?._id || t.event?._id?.toString() || t.event?.toString()) === id);
          if (t) setMyTeam(t);
        } catch (_) { }
      }
    } catch {
      setError('Failed to load event details');
    } finally {
      setLoading(false);
    }
  };

  const fetchCalendarLinks = async () => {
    if (calendarLinks || loadingCalendar) return;
    setLoadingCalendar(true);
    try {
      const data = await calendarService.getLinks(id);
      setCalendarLinks(data.data);
    } catch (err) {
      console.error('Calendar links failed:', err);
    } finally {
      setLoadingCalendar(false);
    }
  };

  useEffect(() => {
    if (alreadyRegistered && event) fetchCalendarLinks();
  }, [alreadyRegistered, event]);

  /* ── registration flow ──────────────────────────────────────── */
  const initiateRegistration = () => {
    setError('');
    if (event.customFormFields?.length > 0) {
      for (const f of event.customFormFields) {
        if (f.isRequired && !formData[f.fieldName]) {
          setError(`"${f.fieldName}" is required`); return;
        }
      }
    }
    if (event.eventType === 'Merchandise') {
      if (!selectedVariant && selectedVariant !== 0) { setError('Please select a variant before purchasing.'); return; }
    }
    if (event.registrationFee > 0) { setShowPayment(true); return; }
    doRegister();
  };

  const doRegister = async () => {
    setShowPayment(false);
    setRegistering(true);
    setError('');
    try {
      const payload = { eventId: id, formResponses: formData };
      if (event.eventType === 'Merchandise' && (selectedVariant !== null && selectedVariant !== undefined)) {
        payload.merchandisePurchase = {
          variant: {
            size: event.merchandiseDetails.variants[selectedVariant].size,
            color: event.merchandiseDetails.variants[selectedVariant].color
          },
          quantity: purchaseQty
        };
      }
      const result = await registrationService.registerForEvent(payload);
      setSuccess('✅ Registration successful! Check your email for the ticket.');
      setAlreadyRegistered(true);
      if (result.registration) setMyRegistration(result.registration);
      setTimeout(() => { }, 0); // allow re-render
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setRegistering(false);
    }
  };

  /* ── hackathon join by code ─────────────────────────────────── */
  const handleJoinByCode = () => {
    if (!manualInviteCode.trim()) return;
    navigate(`/join-team/${manualInviteCode.trim().toUpperCase()}`);
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try { await navigator.share({ title: event.eventName, url }); } catch (_) { }
    } else {
      await navigator.clipboard.writeText(url);
      alert('Link copied to clipboard!');
    }
  };

  const handleLogout = () => { localStorage.clear(); navigate('/login'); };

  if (loading) return (
    <div className="loading-container"><div className="spinner"></div><p>Loading event details...</p></div>
  );
  if (!event) return (
    <div className="error-container">
      <div className="error-icon">⚠️</div>
      <h2>Event not found</h2>
      <button onClick={() => navigate('/participant/browse-events')} className="btn-primary">Browse Events</button>
    </div>
  );

  const isDeadlinePassed = new Date(event.registrationDeadline) < new Date();
  const isFull = event.currentRegistrations >= event.registrationLimit;
  const isOutOfStock = event.eventType === 'Merchandise' &&
    (event.merchandiseDetails?.variants?.reduce((s, v) => s + (v.stock || 0), 0) || 0) === 0;
  const canRegister = !alreadyRegistered && !isDeadlinePassed && !isFull && !isOutOfStock && !registering;
  const isHackathon = event.eventType === 'Hackathon';

  return (
    <div>
      <Navbar role="participant" onLogout={handleLogout} />

      {showPayment && (
        <PaymentModal
          fee={event.registrationFee}
          onConfirm={doRegister}
          onCancel={() => setShowPayment(false)}
          confirming={registering}
        />
      )}
      {showTeamCreate && (
        <TeamCreateModal
          event={event}
          onClose={() => setShowTeamCreate(false)}
          onCreated={(team) => { setMyTeam(team); setShowTeamCreate(false); navigate('/participant/teams'); }}
        />
      )}

      <div className="event-details-container">
        {/* Header */}
        <div className="event-details-header">
          <div className="header-content">
            <div className="event-type-badge-large">{event.eventType}</div>
            <h1>{event.eventName}</h1>
            <p className="event-organizer">
              <span className="icon">🏢</span>
              Organized by {event.organizer?.organizerName}
            </p>
          </div>
          <button className="btn-secondary share-btn" onClick={handleShare} title="Share this event">🔗 Share</button>

          <div className="status-indicators">
            {alreadyRegistered && <div className="status-alert alert-success"><span className="icon">🎟️</span> Already Registered</div>}
            {!alreadyRegistered && isDeadlinePassed && <div className="status-alert alert-danger"><span className="icon">⏰</span> Registration Closed</div>}
            {isFull && <div className="status-alert alert-danger"><span className="icon">🚫</span> Event Full</div>}
            {isOutOfStock && <div className="status-alert alert-danger"><span className="icon">📦</span> Out of Stock</div>}
            {canRegister && !isHackathon && <div className="status-alert alert-success"><span className="icon">✅</span> Registration Open</div>}
            {isHackathon && !isDeadlinePassed && !isFull && <div className="status-alert alert-success"><span className="icon">👥</span> Team Registration Open</div>}
          </div>
        </div>

        {/* Countdown */}
        {!isDeadlinePassed && (
          <div className="countdown-section">
            <CountdownTimer deadline={event.registrationDeadline} />
          </div>
        )}

        <div className="event-info-grid">
          {/* About */}
          <section className="info-card">
            <h2><span className="icon-emoji">📝</span> About This Event</h2>
            <p className="event-description">{event.eventDescription}</p>
            {event.venue && <p style={{ marginTop: '12px' }}><strong>📍 Venue:</strong> {event.venue}</p>}
            {event.eventTags?.length > 0 && (
              <div className="tags-container">
                {event.eventTags.map((tag, i) => <span key={i} className="tag-badge">{tag}</span>)}
              </div>
            )}
          </section>

          {/* Event Details */}
          <section className="info-card">
            <h2><span className="icon-emoji">ℹ️</span> Event Details</h2>
            <div className="detail-grid">
              {[
                ['Event Type', event.eventType],
                ['Eligibility', event.eligibility],
                ['Fee', event.registrationFee > 0 ? `₹${event.registrationFee}` : 'FREE'],
                ['Spots', `${event.currentRegistrations || 0} / ${event.registrationLimit}${isFull ? ' 🔴 FULL' : ''}`],
                ['Deadline', new Date(event.registrationDeadline).toLocaleString()],
                ['Starts', new Date(event.eventStartDate).toLocaleString()],
                ['Ends', new Date(event.eventEndDate).toLocaleString()],
              ].map(([label, val]) => (
                <div key={label} className="detail-item">
                  <span className="detail-label">{label}</span>
                  <span className="detail-value">{val}</span>
                </div>
              ))}
              {isHackathon && event.hackathonDetails && (
                <>
                  <div className="detail-item">
                    <span className="detail-label">Team Size</span>
                    <span className="detail-value">{event.hackathonDetails.minTeamSize}–{event.hackathonDetails.maxTeamSize} members</span>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* Organizer */}
          <section className="info-card">
            <h2><span className="icon-emoji">🏢</span> Organizer Information</h2>
            <div className="organizer-details">
              <p><strong>Name:</strong> {event.organizer?.organizerName}</p>
              <p><strong>Category:</strong> {event.organizer?.category}</p>
              <p><strong>Contact:</strong> {event.organizer?.contactEmail}</p>
            </div>
          </section>

          {/* Merchandise */}
          {event.eventType === 'Merchandise' && event.merchandiseDetails && (
            <section className="info-card merchandise-section">
              <h2><span className="icon-emoji">🛍️</span> Merchandise Details</h2>
              <p><strong>Item:</strong> {event.merchandiseDetails.itemName}</p>
              <p style={{ color: '#aaa', fontSize: '14px' }}>Purchase limit: {event.merchandiseDetails.purchaseLimit || 1} per person</p>
              {event.merchandiseDetails.variants?.length > 0 && (
                <div style={{ marginTop: '16px' }}>
                  <h4 style={{ marginBottom: '10px' }}>Select Variant:</h4>
                  <div className="variants-grid">
                    {event.merchandiseDetails.variants.map((v, i) => {
                      const outOfStock = (v.stock || 0) === 0;
                      const selected = selectedVariant === i;
                      return (
                        <div key={i} className={`variant-card ${outOfStock ? 'out-of-stock' : ''} ${selected ? 'selected' : ''}`}
                          onClick={() => !outOfStock && setSelectedVariant(i)}
                          style={{ cursor: outOfStock ? 'not-allowed' : 'pointer' }}>
                          <div className="variant-size">{v.size}</div>
                          <div className="variant-color-dot" style={{ background: v.color, border: '1px solid #555', width: 18, height: 18, borderRadius: '50%', margin: '4px auto' }} title={v.color} />
                          <div className="variant-color-name">{v.color}</div>
                          <div className="variant-stock">{outOfStock ? '❌ OOS' : `${v.stock} left`}</div>
                          {selected && <div className="variant-selected-badge">✓ Selected</div>}
                        </div>
                      );
                    })}
                  </div>
                  {(selectedVariant !== null && selectedVariant !== undefined) && (
                    <div style={{ marginTop: '12px', display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <label><strong>Quantity:</strong></label>
                      <input type="number" min="1"
                        max={Math.min(event.merchandiseDetails.purchaseLimit || 1, event.merchandiseDetails.variants[selectedVariant]?.stock || 1)}
                        value={purchaseQty}
                        onChange={e => setPurchaseQty(Number(e.target.value))}
                        style={{ width: '70px', padding: '6px', borderRadius: '6px', background: '#1a1a2e', color: '#e0e0e0', border: '1px solid #444' }} />
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Custom Form */}
          {event.customFormFields?.length > 0 && !isHackathon && (
            <section className="info-card registration-form-section">
              <h2><span className="icon-emoji">📋</span> Registration Form</h2>
              <div className="custom-form">
                {event.customFormFields.map(field => (
                  <div key={field.fieldName} className="form-group">
                    <label>
                      {field.fieldName}
                      {field.isRequired && <span className="required">*</span>}
                    </label>
                    {field.fieldType === 'Dropdown' && field.options?.length > 0 ? (
                      <select value={formData[field.fieldName] || ''} onChange={e => setFormData({ ...formData, [field.fieldName]: e.target.value })} required={field.isRequired}>
                        <option value="">Select {field.fieldName}</option>
                        {field.options.map((opt, i) => <option key={i} value={opt}>{opt}</option>)}
                      </select>
                    ) : field.fieldType === 'Checkbox' && field.options?.length > 0 ? (
                      <div className="checkbox-group">
                        {field.options.map((opt, i) => (
                          <label key={i} className="checkbox-label">
                            <input type="checkbox"
                              checked={(formData[field.fieldName] || '').split(',').includes(opt)}
                              onChange={e => {
                                const curr = (formData[field.fieldName] || '').split(',').filter(Boolean);
                                const next = e.target.checked ? [...curr, opt] : curr.filter(x => x !== opt);
                                setFormData({ ...formData, [field.fieldName]: next.join(',') });
                              }} />
                            {opt}
                          </label>
                        ))}
                      </div>
                    ) : (
                      <input
                        type={field.fieldType === 'Text' ? 'text' : field.fieldType === 'Number' ? 'number' : field.fieldType === 'Email' ? 'email' : 'text'}
                        value={formData[field.fieldName] || ''}
                        onChange={e => setFormData({ ...formData, [field.fieldName]: e.target.value })}
                        required={field.isRequired}
                        placeholder={`Enter ${field.fieldName}`}
                      />
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Hackathon Team Section */}
          {isHackathon && (
            <section className="info-card" style={{ border: '1px solid #3a2e6e' }}>
              <h2><span className="icon-emoji">👥</span> Team Registration</h2>
              {myTeam ? (
                <div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <h3 style={{ color: '#667eea' }}>{myTeam.teamName}</h3>
                      <span style={{
                        background: myTeam.status === 'registered' ? '#00a855' : '#1a3a5e',
                        color: '#fff', padding: '3px 12px', borderRadius: '20px', fontSize: '13px'
                      }}>
                        {myTeam.status === 'registered' ? '✅ Registered' : '⏳ Forming'}
                      </span>
                    </div>
                    <p style={{ color: '#aaa', fontSize: '14px', marginBottom: '8px' }}>
                      Members: {myTeam.members?.filter(m => m.status === 'accepted').length} / {myTeam.teamSize} accepted
                    </p>
                    {myTeam.status === 'registered' && (
                      <div className="alert-message alert-success">🎟️ Your team is fully registered! Tickets sent to all members.</div>
                    )}
                    <button className="btn-primary" onClick={() => navigate('/participant/teams')} style={{ marginTop: '12px' }}>
                      🔧 Manage Team
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <p style={{ color: '#aaa', marginBottom: '16px' }}>
                    This is a team event. Team size: <strong>{event.hackathonDetails?.minTeamSize}–{event.hackathonDetails?.maxTeamSize} members</strong>.
                    Create your team or join an existing one using an invite code.
                  </p>
                  {!isDeadlinePassed && !isFull ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <button className="btn-primary" onClick={() => setShowTeamCreate(true)} style={{ fontSize: '16px' }}>
                        🚀 Create a Team (as Leader)
                      </button>
                      <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                        <input
                          type="text"
                          placeholder="Enter invite code (e.g. AB12CD34)..."
                          value={manualInviteCode}
                          onChange={e => setManualInviteCode(e.target.value.toUpperCase())}
                          style={{
                            flex: 1, padding: '10px', background: '#0d0d1a', border: '1px solid #444',
                            borderRadius: '8px', color: '#e0e0e0', fontFamily: 'monospace', fontSize: '16px', letterSpacing: '2px'
                          }}
                          onKeyPress={e => e.key === 'Enter' && handleJoinByCode()}
                        />
                        <button className="btn-secondary" onClick={handleJoinByCode} disabled={!manualInviteCode.trim()}>
                          Join
                        </button>
                      </div>
                      <p style={{ color: '#666', fontSize: '13px', textAlign: 'center' }}>
                        Or check your email for an invitation link from a team leader
                      </p>
                    </div>
                  ) : (
                    <div className="status-alert alert-danger">
                      {isDeadlinePassed ? '⏰ Registration deadline has passed' : '🚫 Event is full'}
                    </div>
                  )}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Messages */}
        {error && <div className="alert-message alert-danger"><span className="icon">⚠️</span> {error}</div>}
        {success && <div className="alert-message alert-success"><span className="icon">✅</span> {success}</div>}

        {/* Action Buttons (non-hackathon) */}
        {!isHackathon && (
          <div className="action-buttons">
            <button onClick={() => navigate('/participant/browse-events')} className="btn-secondary">
              ← Back to Events
            </button>
            {!alreadyRegistered && (
              <button
                onClick={initiateRegistration}
                disabled={!canRegister}
                className={`register-btn ${canRegister ? 'btn-primary' : 'btn-disabled'}`}
              >
                {registering ? <><span className="spinner-small"></span> Processing...</>
                  : isDeadlinePassed ? '⏰ Registration Closed'
                    : isFull ? '🚫 Event Full'
                      : isOutOfStock ? '📦 Out of Stock'
                        : event.eventType === 'Merchandise' ? `🛒 Purchase (₹${event.registrationFee > 0 ? event.registrationFee : 'Free'})`
                          : event.registrationFee > 0 ? `💳 Pay & Register (₹${event.registrationFee})`
                            : '✅ Register Now'}
              </button>
            )}
          </div>
        )}
        {isHackathon && (
          <div className="action-buttons">
            <button onClick={() => navigate('/participant/browse-events')} className="btn-secondary">
              ← Back to Events
            </button>
            {myTeam && <button className="btn-secondary" onClick={() => navigate('/participant/teams')}>👥 My Teams</button>}
          </div>
        )}

        {/* Calendar Integration (shown after registration) */}
        {alreadyRegistered && !isHackathon && (
          <section className="info-card" style={{ marginTop: '24px', border: '1px solid #2e4a2e' }}>
            <h2><span className="icon-emoji">📅</span> Add to Calendar</h2>
            <p style={{ color: '#aaa', fontSize: '14px', marginBottom: '16px' }}>
              Add this event to your calendar so you don't miss it!
            </p>
            {loadingCalendar ? (
              <div style={{ color: '#aaa' }}>Loading calendar links...</div>
            ) : calendarLinks ? (
              <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                <a href={calendarLinks.googleCalendar} target="_blank" rel="noopener noreferrer" className="btn-secondary"
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  📅 Google Calendar
                </a>
                <a href={calendarLinks.outlookCalendar} target="_blank" rel="noopener noreferrer" className="btn-secondary"
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  📅 Outlook
                </a>
                <a
                  href={`${process.env.REACT_APP_API_URL || 'http://localhost:5000/api'}/events/${id}/calendar/download`}
                  download
                  onClick={e => {
                    e.preventDefault();
                    const token = localStorage.getItem('token');
                    fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:5000/api'}/events/${id}/calendar/download`, {
                      headers: { Authorization: `Bearer ${token}` }
                    }).then(r => r.blob()).then(blob => {
                      const url = window.URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url; a.download = `${event.eventName.replace(/\s+/g, '_')}.ics`;
                      a.click(); window.URL.revokeObjectURL(url);
                    });
                  }}
                  className="btn-secondary"
                  style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                  ⬇️ Download .ics
                </a>
              </div>
            ) : (
              <button className="btn-secondary" onClick={fetchCalendarLinks}>📅 Load Calendar Links</button>
            )}
          </section>
        )}

        {/* Discussion Forum - shown only to registered participants */}
        {alreadyRegistered && (
          <section className="info-card" style={{ marginTop: '24px' }}>
            <h2><span className="icon-emoji">💬</span> Discussion Forum</h2>
            <p style={{ color: '#aaa', fontSize: '13px', marginBottom: '16px' }}>
              Real-time forum for registered participants. Ask questions and interact with other attendees.
            </p>
            <DiscussionForum eventId={id} userRole="participant" />
          </section>
        )}
        {!alreadyRegistered && !isHackathon && (
          <div style={{ textAlign: 'center', padding: '20px', color: '#555', marginTop: '16px' }}>
            <span>🔒 Register for this event to join the discussion forum</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default EventDetails;
