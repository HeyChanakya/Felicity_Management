import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import { participantService } from '../../services/services';
import './Participant.css';

const ParticipantProfile = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [editing, setEditing] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [formData, setFormData] = useState({});
  const [selectedInterests, setSelectedInterests] = useState([]);
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');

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
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const data = await participantService.getProfile();
      setProfile(data);
      setFormData({
        firstName: data.firstName || '',
        lastName: data.lastName || '',
        contactNumber: data.contactNumber || '',
        collegeName: data.collegeName || ''
      });
      setSelectedInterests(data.areasOfInterest || []);
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');

    try {
      const updateData = {
        ...formData,
        areasOfInterest: selectedInterests
      };
      
      await participantService.updateProfile(updateData);
      setMessage('✅ Profile updated successfully!');
      setEditing(false);
      fetchProfile();
    } catch (error) {
      setMessage('❌ Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const toggleInterest = (interest) => {
    setSelectedInterests(prev =>
      prev.includes(interest)
        ? prev.filter(i => i !== interest)
        : [...prev, interest]
    );
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordMessage('❌ Passwords do not match');
      return;
    }

    if (passwordData.newPassword.length < 6) {
      setPasswordMessage('❌ Password must be at least 6 characters');
      return;
    }

    setSaving(true);
    setPasswordMessage('');

    try {
      await participantService.changePassword({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword
      });
      setPasswordMessage('✅ Password changed successfully!');
      setChangingPassword(false);
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      setPasswordMessage(error.response?.data?.message || '❌ Failed to change password');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  if (loading) return (
    <div className="loading-container">
      <div className="spinner"></div>
      <p>Loading profile...</p>
    </div>
  );

  return (
    <div>
      <Navbar role="participant" onLogout={handleLogout} />
      <div className="profile-container">
        <div className="profile-header">
          <h1>
            <span className="icon-emoji">👤</span>
            My Profile
          </h1>
          <p className="subtitle">Manage your personal information and preferences</p>
        </div>
        
        {message && (
          <div className={`alert-message ${message.includes('✅') ? 'alert-success' : 'alert-danger'}`}>
            {message}
          </div>
        )}

        {/* Profile Information */}
        <div className="profile-section">
          <div className="section-header">
            <h2>
              <span className="icon-emoji">ℹ️</span>
              Personal Information
            </h2>
            {!editing && (
              <button 
                type="button" 
                onClick={() => setEditing(true)}
                className="btn-edit"
              >
                <span className="icon">✏️</span>
                Edit Profile
              </button>
            )}
          </div>

          <form onSubmit={handleUpdate} className="profile-form">
            {/* Non-Editable Fields */}
            <div className="form-section">
              <h3 className="section-label">
                <span className="icon">🔒</span>
                Non-Editable Information
              </h3>
              <div className="form-row">
                <div className="form-group readonly">
                  <label>Email Address</label>
                  <input type="email" value={profile?.email} disabled className="input-disabled" />
                  <small className="field-hint">Email cannot be changed</small>
                </div>

                <div className="form-group readonly">
                  <label>Participant Type</label>
                  <input type="text" value={profile?.participantType} disabled className="input-disabled" />
                  <small className="field-hint">Type is set during registration</small>
                </div>
              </div>
            </div>

            {/* Editable Fields */}
            <div className="form-section">
              <h3 className="section-label">
                <span className="icon">✏️</span>
                Editable Information
              </h3>
              <div className="form-row">
                <div className="form-group">
                  <label>First Name</label>
                  <input
                    type="text"
                    value={formData.firstName}
                    onChange={(e) => setFormData({...formData, firstName: e.target.value})}
                    disabled={!editing}
                    className={editing ? 'input-editable' : 'input-readonly'}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Last Name</label>
                  <input
                    type="text"
                    value={formData.lastName}
                    onChange={(e) => setFormData({...formData, lastName: e.target.value})}
                    disabled={!editing}
                    className={editing ? 'input-editable' : 'input-readonly'}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Contact Number</label>
                  <input
                    type="text"
                    value={formData.contactNumber}
                    onChange={(e) => setFormData({...formData, contactNumber: e.target.value})}
                    disabled={!editing}
                    className={editing ? 'input-editable' : 'input-readonly'}
                    pattern="[0-9]{10}"
                    placeholder="10-digit mobile number"
                  />
                </div>

                <div className="form-group">
                  <label>College / Organization Name</label>
                  <input
                    type="text"
                    value={formData.collegeName}
                    onChange={(e) => setFormData({...formData, collegeName: e.target.value})}
                    disabled={!editing}
                    className={editing ? 'input-editable' : 'input-readonly'}
                  />
                </div>
              </div>

              <div className="form-group interests-section">
                <label>Areas of Interest</label>
                <small className="field-hint" style={{ marginBottom: '12px', display: 'block' }}>
                  Select topics you're passionate about (influences event recommendations)
                </small>
                <div className="interests-grid">
                  {interestOptions.map((interest) => (
                    <button
                      key={interest}
                      type="button"
                      className={`interest-chip ${selectedInterests.includes(interest) ? 'selected' : ''}`}
                      onClick={() => editing && toggleInterest(interest)}
                      disabled={!editing}
                    >
                      {selectedInterests.includes(interest) && '✓ '}
                      {interest}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {editing && (
              <div className="form-actions">
                <button type="button" onClick={() => {
                  setEditing(false);
                  fetchProfile(); // Reset form data
                }} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            )}
          </form>
        </div>

        {/* Followed Clubs */}
        <div className="profile-section">
          <div className="section-header">
            <h2>
              <span className="icon-emoji">🏛️</span>
              Followed Clubs
            </h2>
            <button 
              type="button" 
              onClick={() => navigate('/participant/clubs')}
              className="btn-link"
            >
              Manage →
            </button>
          </div>

          <div className="followed-clubs-grid">
            {profile?.followedClubs?.length > 0 ? (
              profile.followedClubs.map((club) => (
                <div 
                  key={club._id} 
                  className="club-chip"
                  onClick={() => navigate(`/participant/clubs/${club._id}`)}
                >
                  <span className="club-name">{club.organizerName}</span>
                  <span className="club-category">{club.category}</span>
                </div>
              ))
            ) : (
              <div className="empty-state-small">
                <p>You're not following any clubs yet</p>
                <button 
                  onClick={() => navigate('/participant/clubs')}
                  className="btn-primary btn-small"
                >
                  Explore Clubs
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Security Settings */}
        <div className="profile-section">
          <div className="section-header">
            <h2>
              <span className="icon-emoji">🔐</span>
              Security Settings
            </h2>
            {!changingPassword && (
              <button 
                type="button" 
                onClick={() => setChangingPassword(true)}
                className="btn-edit"
              >
                <span className="icon">🔑</span>
                Change Password
              </button>
            )}
          </div>

          {passwordMessage && (
            <div className={`alert-message ${passwordMessage.includes('✅') ? 'alert-success' : 'alert-danger'}`}>
              {passwordMessage}
            </div>
          )}

          {changingPassword && (
            <form onSubmit={handlePasswordChange} className="password-form">
              <div className="form-group">
                <label>Current Password</label>
                <input
                  type="password"
                  value={passwordData.currentPassword}
                  onChange={(e) => setPasswordData({...passwordData, currentPassword: e.target.value})}
                  required
                  placeholder="Enter your current password"
                />
              </div>

              <div className="form-group">
                <label>New Password</label>
                <input
                  type="password"
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData({...passwordData, newPassword: e.target.value})}
                  required
                  minLength="6"
                  placeholder="Enter new password (min 6 characters)"
                />
              </div>

              <div className="form-group">
                <label>Confirm New Password</label>
                <input
                  type="password"
                  value={passwordData.confirmPassword}
                  onChange={(e) => setPasswordData({...passwordData, confirmPassword: e.target.value})}
                  required
                  placeholder="Confirm new password"
                />
              </div>

              <div className="form-actions">
                <button type="button" onClick={() => {
                  setChangingPassword(false);
                  setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
                  setPasswordMessage('');
                }} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" disabled={saving} className="btn-primary">
                  {saving ? 'Changing...' : 'Change Password'}
                </button>
              </div>
            </form>
          )}

          {!changingPassword && (
            <p className="security-info">
              <span className="icon">ℹ️</span>
              Click "Change Password" to update your account password
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default ParticipantProfile;
