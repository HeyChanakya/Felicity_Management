import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { participantService, organizerService } from '../../services/services';
import './Participant.css';

const Onboarding = () => {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [organizers, setOrganizers] = useState([]);
  const [preferences, setPreferences] = useState({
    areasOfInterest: [],
    followedClubs: []
  });

  const interestOptions = [
    'Technology',
    'Cultural',
    'Sports',
    'Music',
    'Dance',
    'Art & Design',
    'Photography',
    'Gaming',
    'Literature',
    'Debating',
    'Robotics',
    'Programming',
    'Entrepreneurship',
    'Social Service',
    'Environment',
    'Fashion'
  ];

  useEffect(() => {
    fetchOrganizers();
  }, []);

  const fetchOrganizers = async () => {
    try {
      const data = await organizerService.getAllOrganizers();
      setOrganizers(data);
    } catch (error) {
      console.error('Error fetching organizers:', error);
    }
  };

  const toggleInterest = (interest) => {
    setPreferences(prev => ({
      ...prev,
      areasOfInterest: prev.areasOfInterest.includes(interest)
        ? prev.areasOfInterest.filter(i => i !== interest)
        : [...prev.areasOfInterest, interest]
    }));
  };

  const toggleClub = (clubId) => {
    setPreferences(prev => ({
      ...prev,
      followedClubs: prev.followedClubs.includes(clubId)
        ? prev.followedClubs.filter(id => id !== clubId)
        : [...prev.followedClubs, clubId]
    }));
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      await participantService.updateProfile(preferences);
      
      // Follow each selected club
      for (const clubId of preferences.followedClubs) {
        try {
          await participantService.followOrganizer(clubId);
        } catch (error) {
          console.error('Error following club:', error);
        }
      }
      
      navigate('/participant/dashboard');
    } catch (error) {
      console.error('Error saving preferences:', error);
      alert('Failed to save preferences');
    } finally {
      setLoading(false);
    }
  };

  const handleSkip = () => {
    // If on interests step, move to clubs; if on clubs step, go to dashboard
    if (step === 1) {
      setStep(2);
    } else {
      navigate('/participant/dashboard');
    }
  };

  const getCategoryIcon = (category) => {
    const icons = {
      'Technical': '💻',
      'Cultural': '🎭',
      'Affinity Group': '👥'
    };
    return icons[category] || '🏛️';
  };

  return (
    <div className="onboarding-container">
      <div className="onboarding-card">
        <div className="onboarding-header">
          <h1>🎉 Welcome to Felicity!</h1>
          <p>Let's personalize your experience</p>
          <div className="progress-bar">
            <div className="progress-step">
              <div className={`step-circle ${step >= 1 ? 'active' : ''}`}>1</div>
              <span>Interests</span>
            </div>
            <div className="progress-line"></div>
            <div className="progress-step">
              <div className={`step-circle ${step >= 2 ? 'active' : ''}`}>2</div>
              <span>Follow Clubs</span>
            </div>
          </div>
        </div>

        {step === 1 && (
          <div className="onboarding-content">
            <h2>Select Your Areas of Interest</h2>
            <p className="subtitle">Choose what you're passionate about (select multiple)</p>
            
            <div className="interests-grid">
              {interestOptions.map((interest) => (
                <button
                  key={interest}
                  type="button"
                  className={`interest-chip ${preferences.areasOfInterest.includes(interest) ? 'selected' : ''}`}
                  onClick={() => toggleInterest(interest)}
                >
                  {preferences.areasOfInterest.includes(interest) && '✓ '}
                  {interest}
                </button>
              ))}
            </div>

            <div className="onboarding-actions">
              <button className="btn-skip" onClick={handleSkip}>
                Skip for now
              </button>
              <button 
                className="btn-next" 
                onClick={() => setStep(2)}
                disabled={preferences.areasOfInterest.length === 0}
              >
                Next: Follow Clubs →
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="onboarding-content">
            <h2>Follow Clubs & Societies</h2>
            <p className="subtitle">Stay updated with your favorite clubs</p>
            
            <div className="clubs-grid">
              {organizers.map((org) => (
                <div
                  key={org._id}
                  className={`club-card-mini ${preferences.followedClubs.includes(org._id) ? 'selected' : ''}`}
                  onClick={() => toggleClub(org._id)}
                >
                  <div className="club-icon">{getCategoryIcon(org.category)}</div>
                  <h3>{org.organizerName}</h3>
                  <span className="category-badge">{org.category}</span>
                  <p className="description">{org.description?.substring(0, 80)}...</p>
                  {preferences.followedClubs.includes(org._id) && (
                    <div className="selected-badge">✓ Following</div>
                  )}
                </div>
              ))}
            </div>

            <div className="onboarding-actions">
              <button className="btn-back" onClick={() => setStep(1)}>
                ← Back
              </button>
              <button className="btn-skip" onClick={handleSkip}>
                Skip for now
              </button>
              <button 
                className="btn-finish" 
                onClick={handleSave}
                disabled={loading}
              >
                {loading ? 'Saving...' : 'Finish & Explore'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Onboarding;
