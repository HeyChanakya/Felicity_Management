import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import { teamService } from '../../services/services';
import './Participant.css';

const JoinTeam = () => {
    const { inviteCode } = useParams();
    const navigate = useNavigate();
    const [team, setTeam] = useState(null);
    const [loading, setLoading] = useState(true);
    const [acting, setActing] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() => {
        fetchTeam();
    }, [inviteCode]);

    const fetchTeam = async () => {
        try {
            const data = await teamService.getTeamByInviteCode(inviteCode);
            setTeam(data.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Invalid or expired invite code');
        } finally {
            setLoading(false);
        }
    };

    const handleAction = async (action) => {
        setActing(true);
        setError('');
        setSuccess('');
        try {
            await teamService.joinTeam(inviteCode, action);
            if (action === 'accept') {
                setSuccess('✅ You have successfully joined the team! Check your email for updates.');
                setTimeout(() => navigate('/participant/teams'), 2500);
            } else {
                setSuccess('Invitation declined.');
                setTimeout(() => navigate('/participant/dashboard'), 2000);
            }
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to process request');
        } finally {
            setActing(false);
        }
    };

    const handleLogout = () => { localStorage.clear(); navigate('/login'); };

    const getStatusColor = (status) => {
        if (status === 'accepted') return '#00ff88';
        if (status === 'rejected') return '#ff4444';
        return '#ffa500';
    };

    if (loading) return (
        <div className="loading-container"><div className="spinner"></div><p>Loading invitation...</p></div>
    );

    return (
        <div className="page-wrapper">
            <Navbar role="participant" onLogout={handleLogout} />
            <div className="dashboard-container" style={{ maxWidth: '700px', margin: '40px auto', padding: '20px' }}>
                {error && !team ? (
                    <div className="error-container" style={{ textAlign: 'center', padding: '60px 20px' }}>
                        <div style={{ fontSize: '64px', marginBottom: '20px' }}>❌</div>
                        <h2>Invalid Invite Code</h2>
                        <p style={{ color: '#aaa', marginBottom: '30px' }}>{error}</p>
                        <button className="btn-primary" onClick={() => navigate('/participant/dashboard')}>
                            Go to Dashboard
                        </button>
                    </div>
                ) : team ? (
                    <>
                        <div style={{
                            background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
                            border: '1px solid #333',
                            borderRadius: '16px',
                            padding: '40px',
                            textAlign: 'center',
                            marginBottom: '24px'
                        }}>
                            <div style={{ fontSize: '64px', marginBottom: '16px' }}>👥</div>
                            <h1 style={{ color: '#667eea', marginBottom: '8px' }}>Team Invitation</h1>
                            <p style={{ color: '#aaa', fontSize: '18px' }}>You have been invited to join</p>

                            <div style={{
                                background: '#0d0d1a',
                                borderRadius: '12px',
                                padding: '24px',
                                margin: '24px 0',
                                border: '1px solid #444'
                            }}>
                                <h2 style={{ color: '#e0e0e0', marginBottom: '8px' }}>{team.teamName}</h2>
                                <p style={{ color: '#aaa', marginBottom: '16px' }}>
                                    <strong>Event:</strong> {team.event?.eventName}
                                </p>
                                <p style={{ color: '#aaa', marginBottom: '8px' }}>
                                    <strong>Team Leader:</strong> {team.teamLeader?.firstName} {team.teamLeader?.lastName}
                                </p>
                                <p style={{ color: '#aaa', marginBottom: '16px' }}>
                                    <strong>Team Size:</strong> {team.teamSize} members
                                </p>
                                <p style={{ color: '#aaa', marginBottom: '16px' }}>
                                    <strong>Status:</strong>{' '}
                                    <span style={{
                                        display: 'inline-block',
                                        background: team.status === 'registered' ? '#00a855' : '#1a3a5e',
                                        color: '#fff',
                                        padding: '2px 12px',
                                        borderRadius: '20px',
                                        fontSize: '13px'
                                    }}>
                                        {team.status?.charAt(0).toUpperCase() + team.status?.slice(1)}
                                    </span>
                                </p>

                                <div style={{ marginTop: '16px' }}>
                                    <h4 style={{ color: '#888', marginBottom: '12px', textAlign: 'left' }}>Members:</h4>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        {team.members?.map((member, idx) => (
                                            <div key={idx} style={{
                                                display: 'flex',
                                                justifyContent: 'space-between',
                                                alignItems: 'center',
                                                background: '#1a1a2e',
                                                borderRadius: '8px',
                                                padding: '10px 16px',
                                                textAlign: 'left'
                                            }}>
                                                <span style={{ color: '#e0e0e0' }}>
                                                    {member.participant?.firstName} {member.participant?.lastName}
                                                    {member.participant?._id === team.teamLeader?._id && (
                                                        <span style={{ color: '#667eea', fontSize: '12px', marginLeft: '8px' }}>👑 Leader</span>
                                                    )}
                                                </span>
                                                <span style={{ color: getStatusColor(member.status), fontSize: '13px' }}>
                                                    {member.status?.charAt(0).toUpperCase() + member.status?.slice(1)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            {error && <div className="alert-message alert-danger" style={{ marginBottom: '16px' }}>⚠️ {error}</div>}
                            {success && <div className="alert-message alert-success" style={{ marginBottom: '16px' }}>✅ {success}</div>}

                            {team.status === 'forming' && !success && (
                                <div style={{ display: 'flex', gap: '16px', justifyContent: 'center' }}>
                                    <button
                                        className="btn-primary"
                                        onClick={() => handleAction('accept')}
                                        disabled={acting}
                                        style={{ minWidth: '160px' }}
                                    >
                                        {acting ? 'Processing...' : '✅ Accept Invitation'}
                                    </button>
                                    <button
                                        className="btn-secondary"
                                        onClick={() => handleAction('reject')}
                                        disabled={acting}
                                        style={{ minWidth: '160px', border: '1px solid #ff4444', color: '#ff4444' }}
                                    >
                                        {acting ? 'Processing...' : '❌ Decline'}
                                    </button>
                                </div>
                            )}

                            {team.status === 'registered' && (
                                <div className="alert-message alert-success">
                                    ✅ This team is already fully registered! Check your email for your ticket.
                                </div>
                            )}
                        </div>

                        <button className="btn-secondary" onClick={() => navigate('/participant/dashboard')}>
                            ← Back to Dashboard
                        </button>
                    </>
                ) : null}
            </div>
        </div>
    );
};

export default JoinTeam;
