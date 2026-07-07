import React from 'react';
import { useNavigate } from 'react-router-dom';

const EventCard = ({ event }) => {
  const navigate = useNavigate();
  
  const spotsAvailable = event.registrationLimit - (event.currentRegistrations || 0);
  const spotsPercentage = ((event.currentRegistrations || 0) / event.registrationLimit) * 100;

  return (
    <div 
      className="event-card clickable" 
      onClick={() => navigate(`/participant/events/${event._id}`)}
      style={{ cursor: 'pointer' }}
    >
      <div className="event-card-header">
        <div className="event-type-badge">{event.eventType}</div>
        {event.registrationFee > 0 && (
          <div className="event-fee-badge">₹{event.registrationFee}</div>
        )}
      </div>
      
      <h3 className="event-title">{event.eventName}</h3>
      <p className="event-description">{event.eventDescription}</p>
      
      <div className="event-meta">
        <div className="meta-item">
          <span className="meta-icon">📅</span>
          <span className="meta-text">{new Date(event.eventStartDate).toLocaleDateString()}</span>
        </div>
        <div className="meta-item">
          <span className="meta-icon">👤</span>
          <span className="meta-text">{event.organizer?.organizerName}</span>
        </div>
        <div className="meta-item">
          <span className="meta-icon">⏰</span>
          <span className="meta-text">Deadline: {new Date(event.registrationDeadline).toLocaleDateString()}</span>
        </div>
      </div>
      
      <div className="event-spots">
        <div className="spots-header">
          <span className="spots-label">Availability</span>
          <span className="spots-count">{event.currentRegistrations || 0}/{event.registrationLimit}</span>
        </div>
        <div className="spots-progress-bar">
          <div 
            className="spots-progress-fill" 
            style={{ 
              width: `${spotsPercentage}%`,
              backgroundColor: spotsPercentage > 80 ? '#ef4444' : spotsPercentage > 50 ? '#f59e0b' : '#10b981'
            }}
          />
        </div>
        <span className="spots-available">{spotsAvailable} spots remaining</span>
      </div>
      
      <div className="event-card-footer">
        <button className="view-details-btn">View Details →</button>
      </div>
    </div>
  );
};

export default EventCard;
