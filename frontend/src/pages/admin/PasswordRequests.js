import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import { adminService } from '../../services/services';
import './Admin.css';

const PasswordRequests = () => {
    const navigate = useNavigate();
    const [requests, setRequests] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [processingId, setProcessingId] = useState(null);
    const [approvedData, setApprovedData] = useState(null);
    const [adminComments, setAdminComments] = useState({});

    useEffect(() => {
        fetchRequests();
    }, []);

    const fetchRequests = async () => {
        setError('');
        setLoading(true);
        try {
            const data = await adminService.getPasswordRequests();
            // Backend returns { success, data: [...] }. Fallback if direct array is ever returned.
            const list = Array.isArray(data) ? data : (Array.isArray(data.data) ? data.data : []);
            setRequests(list);
        } catch (err) {
            setError(`Failed to load password reset requests: ${err.response?.data?.message || err.message}`);
            setRequests([]); // Clear requests on error
        } finally {
            setLoading(false);
        }
    };

    const handleApprove = async (requestId) => {
        setProcessingId(requestId);
        setError('');
        setSuccess('');
        try {
            const data = await adminService.approvePasswordRequest(requestId, adminComments[requestId] || '');
            setApprovedData(data.data || data);
            setSuccess('Password reset approved! New password generated.');
            fetchRequests();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to approve request');
        } finally {
            setProcessingId(null);
        }
    };

    const handleReject = async (requestId) => {
        setProcessingId(requestId);
        setError('');
        setSuccess('');
        try {
            const data = await adminService.rejectPasswordRequest(requestId, adminComments[requestId] || '');
            setSuccess('Password reset request rejected.');
            fetchRequests();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to reject request');
        } finally {
            setProcessingId(null);
        }
    };

    const handleLogout = () => {
        localStorage.clear();
        navigate('/login');
    };

    const formatDate = (d) => d ? new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'N/A';

    const pendingRequests = requests.filter(r => r.status === 'Pending');
    const processedRequests = requests.filter(r => r.status !== 'Pending');

    if (loading) return <div className="loading-container"><div className="spinner"></div><p>Loading requests...</p></div>;

    return (
        <div className="page-wrapper">
            <Navbar role="admin" onLogout={handleLogout} />
            <div className="admin-dashboard-container">
                <div className="admin-header">
                    <div className="header-content">
                        <h1>🔐 Password Reset Requests</h1>
                        <p className="subtitle">Approve or reject organizer password reset requests</p>
                    </div>
                    <button className="btn-secondary" onClick={() => navigate('/admin/dashboard')}>
                        ← Back to Dashboard
                    </button>
                </div>

                {error && (
                    <div className="error-message" style={{ margin: '10px 0', padding: '15px', background: '#2a0a0a', border: '1px solid #ff4444', borderRadius: '8px' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span>{error}</span>
                            <button 
                                onClick={fetchRequests}
                                style={{ 
                                    background: '#ff4444', 
                                    color: 'white', 
                                    border: 'none', 
                                    padding: '8px 16px', 
                                    borderRadius: '4px', 
                                    cursor: 'pointer',
                                    marginLeft: '10px'
                                }}
                            >
                                Retry
                            </button>
                        </div>
                    </div>
                )}
                {success && <div className="success-message" style={{ margin: '10px 0' }}>{success}</div>}

                {approvedData && (
                    <div className="credentials-box" style={{ marginBottom: '20px', padding: '20px', background: '#0a2a0a', border: '1px solid #00ff88', borderRadius: '8px' }}>
                        <h3>✅ Password Reset Approved</h3>
                        <p><strong>Organizer Email:</strong> {approvedData.organizerEmail}</p>
                        <p><strong>New Password:</strong> <code style={{ background: '#1a1a1f', padding: '4px 8px', borderRadius: '4px', color: '#00ff88', fontSize: '16px', fontWeight: 'bold' }}>{approvedData.newPassword}</code></p>
                        <p className="warning">⚠️ Copy this password and send it to the organizer. It will not be shown again!</p>
                        <button onClick={() => setApprovedData(null)} style={{ marginTop: '10px' }}>Close</button>
                    </div>
                )}

                {/* Pending Requests - Only show when there's no error */}
                {!error && (
                    <section className="admin-section" style={{ marginBottom: '30px' }}>
                        <div className="section-header">
                            <h2>⏳ Pending Requests ({pendingRequests.length})</h2>
                        </div>
                        {pendingRequests.length === 0 ? (
                            <div className="empty-state-small" style={{ padding: '20px', textAlign: 'center' }}>
                                <span>✅</span>
                                <p>No pending password reset requests</p>
                            </div>
                        ) : (
                            <div className="organizers-grid">
                                {pendingRequests.map(req => (
                                    <div key={req._id} className="organizer-card" style={{ padding: '20px' }}>
                                        <h3>{req.organizerName || req.organizer?.organizerName || 'Unknown Organizer'}</h3>
                                        <p style={{ color: '#aaa', fontSize: '14px' }}>
                                            📧 {req.organizerEmail || req.organizer?.loginEmail || req.organizer?.contactEmail || 'N/A'}
                                        </p>
                                        <p style={{ marginTop: '8px' }}><strong>Reason:</strong> {req.reason || 'No reason provided'}</p>
                                        <p style={{ color: '#888', fontSize: '13px' }}>Submitted: {formatDate(req.createdAt)}</p>
                                        <div style={{ marginTop: '12px' }}>
                                            <textarea
                                                placeholder="Admin comments (optional)"
                                                value={adminComments[req._id] || ''}
                                                onChange={e => setAdminComments(prev => ({ ...prev, [req._id]: e.target.value }))}
                                                style={{ width: '100%', padding: '8px', borderRadius: '6px', background: '#1a1a1f', border: '1px solid #333', color: '#fff', resize: 'vertical', marginBottom: '10px' }}
                                                rows={2}
                                            />
                                            <div className="organizer-actions">
                                                <button
                                                    className="reset-password-btn"
                                                    onClick={() => handleApprove(req._id)}
                                                    disabled={processingId === req._id}
                                                    style={{ background: '#00a855', color: '#fff' }}
                                                >
                                                    {processingId === req._id ? 'Processing...' : '✅ Approve'}
                                                </button>
                                                <button
                                                    className="delete-btn"
                                                    onClick={() => handleReject(req._id)}
                                                    disabled={processingId === req._id}
                                                >
                                                    {processingId === req._id ? 'Processing...' : '❌ Reject'}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>
                )}

                {/* Processed Requests */}
                {processedRequests.length > 0 && (
                    <section className="admin-section">
                        <div className="section-header">
                            <h2>📋 Processed Requests ({processedRequests.length})</h2>
                        </div>
                        <div className="modern-table">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Organizer</th>
                                        <th>Reason</th>
                                        <th>Status</th>
                                        <th>Processed</th>
                                        <th>Comments</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {processedRequests.map(req => (
                                        <tr key={req._id}>
                                            <td><strong>{req.organizerName || req.organizer?.organizerName || 'N/A'}</strong></td>
                                            <td>{req.reason || 'N/A'}</td>
                                            <td>
                                                <span className={`type-badge ${req.status === 'Approved' ? 'status-completed' : 'status-closed'}`}>
                                                    {req.status}
                                                </span>
                                            </td>
                                            <td>{formatDate(req.processedAt)}</td>
                                            <td>{req.adminComments || '-'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                )}
            </div>
        </div>
    );
};

export default PasswordRequests;
