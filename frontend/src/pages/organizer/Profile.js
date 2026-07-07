import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import { organizerService } from '../../services/services';
import './Organizer.css';

const OrganizerProfile = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [showPasswordChange, setShowPasswordChange] = useState(false);
  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [showPasswordReset, setShowPasswordReset] = useState(false);
  const [resetRequests, setResetRequests] = useState([]);
  const [resetReason, setResetReason] = useState('');
  const [resetMessage, setResetMessage] = useState('');

  useEffect(() => {
    fetchProfile();
    fetchPasswordRequests();
  }, []);

  const fetchProfile = async () => {
    try {
      const data = await organizerService.getProfile();
      setProfile(data);
      setFormData({
        organizerName: data.organizerName || '',
        category: data.category || '',
        description: data.description || '',
        contactEmail: data.contactEmail || '',
        contactNumber: data.contactNumber || '',
        discordWebhook: data.discordWebhook || ''
      });
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchPasswordRequests = async () => {
    try {
      const data = await organizerService.getMyPasswordRequests();
      setResetRequests(Array.isArray(data) ? data : (data.data || []));
    } catch (error) {
      console.error('Error fetching password requests:', error);
    }
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');

    try {
      await organizerService.updateProfile(formData);
      setMessage('Profile updated successfully!');
      setEditing(false);
      fetchProfile();
    } catch (error) {
      setMessage('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/login');
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError('New passwords do not match');
      return;
    }

    if (passwordData.newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters long');
      return;
    }

    try {
      await organizerService.changePassword({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword
      });
      setPasswordSuccess('Password changed successfully!');
      setPasswordData({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
      setTimeout(() => {
        setShowPasswordChange(false);
        setPasswordSuccess('');
      }, 2000);
    } catch (error) {
      setPasswordError(error.response?.data?.message || 'Failed to change password');
    }
  };

  const handlePasswordInputChange = (e) => {
    setPasswordData({ ...passwordData, [e.target.name]: e.target.value });
  };

  const handlePasswordResetRequest = async (e) => {
    e.preventDefault();
    setResetMessage('');

    if (!resetReason.trim()) {
      setResetMessage('Please provide a reason for password reset');
      return;
    }

    try {
      await organizerService.requestPasswordReset(resetReason);
      setResetMessage('Password reset request submitted. Admin will review it.');
      setResetReason('');
      setShowPasswordReset(false);
      fetchPasswordRequests();
    } catch (error) {
      setResetMessage(error.response?.data?.message || 'Failed to submit request');
    }
  };

  if (loading) return <div className="loading">Loading...</div>;

  return (
    <div>
      <Navbar role="organizer" onLogout={handleLogout} />
      <div className="profile-container">
        <h1>Organizer Profile</h1>

        {message && <div className="message">{message}</div>}

        {/* Quick Edit toggle at top */}
        {!editing && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '10px' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => setEditing(true)}
            >
              ✏️ Edit Profile
            </button>
          </div>
        )}

        <form onSubmit={handleUpdate} className="profile-form">
          <div className="form-group">
            <label>Login Email</label>
            <input type="email" value={profile?.loginEmail} disabled />
          </div>

          <div className="form-group">
            <label>Organizer Name</label>
            <input
              type="text"
              name="organizerName"
              value={formData.organizerName}
              onChange={handleInputChange}
              disabled={!editing}
            />
          </div>

          <div className="form-group">
            <label>Category</label>
            <input
              type="text"
              name="category"
              value={formData.category}
              onChange={handleInputChange}
              disabled={!editing}
            />
          </div>

          <div className="form-group">
            <label>Description</label>
            <textarea
              name="description"
              value={formData.description}
              onChange={handleInputChange}
              disabled={!editing}
            />
          </div>

          <div className="form-group">
            <label>Contact Email</label>
            <input
              type="email"
              name="contactEmail"
              value={formData.contactEmail}
              onChange={handleInputChange}
              disabled={!editing}
            />
          </div>

          <div className="form-group">
            <label>Contact Number</label>
            <input
              type="text"
              name="contactNumber"
              value={formData.contactNumber}
              onChange={handleInputChange}
              disabled={!editing}
            />
          </div>

          <div className="form-group">
            <label>Discord Webhook URL</label>
            <input
              type="url"
              name="discordWebhook"
              value={formData.discordWebhook}
              onChange={handleInputChange}
              disabled={!editing}
              placeholder="https://discord.com/api/webhooks/..."
            />
          </div>

          <div className="button-group">
            {editing ? (
              <>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : '💾 Save Changes'}
                </button>
                <button type="button" className="btn-secondary" onClick={() => setEditing(false)}>
                  Cancel
                </button>
              </>
            ) : (
              <button type="button" className="btn-primary" onClick={() => setEditing(true)}>
                ✏️ Edit Profile
              </button>
            )}
          </div>
        </form>

        {/* Password Change Section */}
        <div className="password-change-section" style={{ marginTop: '40px' }}>
          <button
            type="button"
            onClick={() => setShowPasswordChange(!showPasswordChange)}
            className="toggle-password-btn"
          >
            {showPasswordChange ? '🔒 Hide Password Change' : '🔐 Change Password'}
          </button>

          {showPasswordChange && (
            <div className="password-change-form">
              <h3>Change Your Password</h3>
              {passwordError && <div className="error-message">{passwordError}</div>}
              {passwordSuccess && <div className="success-message">{passwordSuccess}</div>}

              <form onSubmit={handlePasswordChange}>
                <div className="form-group">
                  <label>Current Password</label>
                  <input
                    type="password"
                    name="currentPassword"
                    value={passwordData.currentPassword}
                    onChange={handlePasswordInputChange}
                    required
                    placeholder="Enter your current password"
                  />
                </div>

                <div className="form-group">
                  <label>New Password</label>
                  <input
                    type="password"
                    name="newPassword"
                    value={passwordData.newPassword}
                    onChange={handlePasswordInputChange}
                    required
                    placeholder="Enter new password (min 6 characters)"
                  />
                </div>

                <div className="form-group">
                  <label>Confirm New Password</label>
                  <input
                    type="password"
                    name="confirmPassword"
                    value={passwordData.confirmPassword}
                    onChange={handlePasswordInputChange}
                    required
                    placeholder="Re-enter new password"
                  />
                </div>

                <button type="submit" className="change-password-btn">
                  Update Password
                </button>
              </form>
            </div>
          )}
        </div>

          {/* Password Reset Request Section */}
        <div className="password-reset-section" style={{ marginTop: '30px' }}>
          <h3>Forgot Password? Request Reset</h3>
          <p style={{ color: '#aaa', fontSize: '14px', marginBottom: '16px' }}>
            If you've forgotten your password, submit a request to admin for approval.
          </p>

          {resetMessage && <div className="message">{resetMessage}</div>}

          <button
            type="button"
            onClick={() => setShowPasswordReset(!showPasswordReset)}
            className="toggle-password-btn"
            style={{ marginBottom: '16px' }}
          >
            {showPasswordReset ? '❌ Cancel Request' : '📧 Request Password Reset'}
          </button>

          {showPasswordReset && (
            <form onSubmit={handlePasswordResetRequest} className="reset-request-form">
              <div className="form-group">
                <label>Reason for Reset</label>
                <textarea
                  value={resetReason}
                  onChange={(e) => setResetReason(e.target.value)}
                  placeholder="e.g., Forgot password, Account locked"
                  required
                  rows={3}
                />
              </div>
              <button type="submit" className="btn-primary">
                Submit Request
              </button>
            </form>
          )}

          {/* Show previous requests */}
          {resetRequests.length > 0 && (
            <div className="reset-requests-list" style={{ marginTop: '24px' }}>
              <h4>Your Password Reset Requests</h4>
              {resetRequests.map((req) => (
                <div key={req._id} className="reset-request-item" style={{
                  padding: '12px',
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border)',
                  borderRadius: '8px',
                  marginBottom: '10px'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <p><strong>Reason:</strong> {req.reason}</p>
                      <p style={{ fontSize: '0.85rem', color: '#aaa' }}>
                        Requested:{' '}
                        {req.createdAt
                          ? new Date(req.createdAt).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit'
                            })
                          : 'N/A'}
                      </p>
                    </div>
                    <span className={`status-badge status-${req.status?.toLowerCase()}`}>
                      {req.status === 'Pending' && '⏳ Pending'}
                      {req.status === 'Approved' && '✅ Approved'}
                      {req.status === 'Rejected' && '❌ Rejected'}
                    </span>
                  </div>
                  {req.adminComments && (
                    <p style={{ marginTop: '8px', fontSize: '0.85rem', color: '#aaa' }}>
                      <strong>Admin Response:</strong> {req.adminComments}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default OrganizerProfile;
