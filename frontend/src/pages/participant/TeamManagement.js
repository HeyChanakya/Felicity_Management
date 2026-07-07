import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import { teamService } from '../../services/services';
import './Participant.css';

const TeamManagement = () => {
    const navigate = useNavigate();
    const [teams, setTeams] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [inviteEmail, setInviteEmail] = useState({});
    const [inviting, setInviting] = useState({});
    const [overrideInputs, setOverrideInputs] = useState({});

    const currentUserId = localStorage.getItem('userId');

    useEffect(() => { fetchTeams(); }, []);

    const fetchTeams = async () => {
        try {
            const data = await teamService.getMyTeams();
            setTeams(data.data || []);
        } catch (err) {
            setError('Failed to load teams');
        } finally {
            setLoading(false);
        }
    };

    const handleInvite = async (teamId) => {
        const email = inviteEmail[teamId];
        if (!email) return;
        setInviting({ ...inviting, [teamId]: true });
        setError(''); setSuccess('');
        try {
            await teamService.inviteMember(teamId, email);
            setSuccess(`Invitation sent to ${email}`);
            setInviteEmail({ ...inviteEmail, [teamId]: '' });
            fetchTeams();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to send invite');
        } finally {
            setInviting({ ...inviting, [teamId]: false });
        }
    };

    const handleRemoveMember = async (teamId, participantId) => {
        if (!window.confirm('Remove this member from the team?')) return;
        setError(''); setSuccess('');
        try {
            await teamService.removeMember(teamId, participantId);
            setSuccess('Member removed');
            fetchTeams();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to remove member');
        }
    };

    const handleDeleteTeam = async (teamId) => {
        if (!window.confirm('Are you sure you want to delete this team? This cannot be undone.')) return;
        setError(''); setSuccess('');
        try {
            await teamService.deleteTeam(teamId);
            setSuccess('Team deleted successfully');
            fetchTeams();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to delete team');
        }
    };

    const copyInviteLink = (inviteCode) => {
        const link = `${window.location.origin}/join-team/${inviteCode}`;
        navigator.clipboard.writeText(link);
        setSuccess('Invite link copied to clipboard!');
        setTimeout(() => setSuccess(''), 3000);
    };

    const handleLogout = () => { localStorage.clear(); navigate('/login'); };

    const getStatusColor = (status) => {
        const colors = { accepted: '#00ff88', rejected: '#ff4444', pending: '#ffa500', forming: '#667eea', complete: '#00a855', registered: '#00ff88' };
        return colors[status] || '#aaa';
    };

    if (loading) return <div className="loading-container"><div className="spinner"></div><p>Loading teams...</p></div>;

    return (
        <div className="page-wrapper">
            <Navbar role="participant" onLogout={handleLogout} />
            <div className="dashboard-container">
                <div className="dashboard-header">
                    <div className="header-content">
                        <h1>👥 My Teams</h1>
                        <p className="subtitle">Manage your hackathon team registrations</p>
                    </div>
                    <button className="btn-secondary" onClick={() => navigate('/participant/dashboard')}>
                        ← Dashboard
                    </button>
                </div>

                {error && <div className="alert-message alert-danger">⚠️ {error}</div>}
                {success && <div className="alert-message alert-success">✅ {success}</div>}

                {teams.length === 0 ? (
                    <div className="empty-state">
                        <div className="empty-icon">👥</div>
                        <h3>No Teams Yet</h3>
                        <p>You're not part of any hackathon team. Browse hackathon events to create or join a team.</p>
                        <button className="btn-primary" onClick={() => navigate('/participant/browse-events')}>
                            Browse Hackathons
                        </button>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
                        {teams.map((team) => {
                            const isLeader = team.teamLeader?._id === currentUserId ||
                                team.teamLeader?.toString() === currentUserId;
                            const acceptedCount = team.members?.filter(m => m.status === 'accepted').length || 0;
                            const pendingCount = team.members?.filter(m => m.status === 'pending').length || 0;

                            return (
                                <div key={team._id} style={{
                                    background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
                                    border: `2px solid ${team.status === 'registered' ? '#00a855' : '#333'}`,
                                    borderRadius: '16px',
                                    padding: '28px',
                                    position: 'relative'
                                }}>
                                    {/* Team Header */}
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px', flexWrap: 'wrap', gap: '12px' }}>
                                        <div>
                                            <h2 style={{ color: '#e0e0e0', marginBottom: '4px' }}>{team.teamName}</h2>
                                            <p style={{ color: '#aaa', fontSize: '14px' }}>
                                                📅 {team.event?.eventName}
                                            </p>
                                        </div>
                                        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                                            <span style={{
                                                background: team.status === 'registered' ? '#00a855' : '#1a3a5e',
                                                color: '#fff', padding: '4px 14px', borderRadius: '20px', fontSize: '13px'
                                            }}>
                                                {team.status === 'registered' ? '✅ Registered' : team.status === 'complete' ? '🎯 Complete' : '⏳ Forming'}
                                            </span>
                                            {isLeader && <span style={{ color: '#667eea', fontSize: '13px' }}>👑 Team Leader</span>}
                                        </div>
                                    </div>

                                    {/* Stats Row */}
                                    <div style={{ display: 'flex', gap: '16px', marginBottom: '20px', flexWrap: 'wrap' }}>
                                        {[
                                            ['Members', `${acceptedCount} / ${team.teamSize} accepted`],
                                            ['Pending', `${pendingCount} invites`],
                                            ['Status', team.registrationComplete ? '✅ Complete' : '⏳ Forming']
                                        ].map(([label, val]) => (
                                            <div key={label} style={{
                                                background: '#0d0d1a', borderRadius: '10px', padding: '12px 16px', flex: '1', minWidth: '120px'
                                            }}>
                                                <div style={{ color: '#888', fontSize: '12px', marginBottom: '4px' }}>{label}</div>
                                                <div style={{ color: '#e0e0e0', fontWeight: 'bold' }}>{val}</div>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Members List */}
                                    <div style={{ marginBottom: '20px' }}>
                                        <h4 style={{ color: '#888', marginBottom: '10px', fontSize: '14px' }}>TEAM MEMBERS</h4>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                            {team.members?.map((member, idx) => (
                                                <div key={idx} style={{
                                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                                    background: '#0d0d1a', borderRadius: '8px', padding: '10px 14px'
                                                }}>
                                                    <div>
                                                        <span style={{ color: '#e0e0e0' }}>
                                                            {member.participant?.firstName || 'Unknown'} {member.participant?.lastName || ''}
                                                        </span>
                                                        {member.participant?._id === (team.teamLeader?._id || team.teamLeader) && (
                                                            <span style={{ color: '#667eea', fontSize: '12px', marginLeft: '8px' }}>👑</span>
                                                        )}
                                                        <br />
                                                        <span style={{ color: '#666', fontSize: '12px' }}>{member.participant?.email}</span>
                                                    </div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                                        <span style={{ color: getStatusColor(member.status), fontSize: '13px', fontWeight: 'bold' }}>
                                                            {member.status?.charAt(0).toUpperCase() + member.status?.slice(1)}
                                                        </span>
                                                        {isLeader && member.participant?._id !== (team.teamLeader?._id || team.teamLeader) && team.status !== 'registered' && (
                                                            <button
                                                                onClick={() => handleRemoveMember(team._id, member.participant?._id)}
                                                                style={{ background: 'transparent', border: '1px solid #ff4444', color: '#ff4444', padding: '3px 10px', borderRadius: '6px', cursor: 'pointer', fontSize: '12px' }}
                                                            >
                                                                Remove
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Invite Section - only for leader */}
                                    {isLeader && team.status !== 'registered' && team.members?.length < team.teamSize && (
                                        <div style={{ marginBottom: '20px' }}>
                                            <h4 style={{ color: '#888', marginBottom: '10px', fontSize: '14px' }}>INVITE MEMBER</h4>
                                            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                                                <input
                                                    type="email"
                                                    placeholder="Enter participant email..."
                                                    value={inviteEmail[team._id] || ''}
                                                    onChange={e => setInviteEmail({ ...inviteEmail, [team._id]: e.target.value })}
                                                    style={{
                                                        flex: 1, minWidth: '220px', padding: '10px 14px',
                                                        background: '#0d0d1a', border: '1px solid #444', borderRadius: '8px',
                                                        color: '#e0e0e0', fontSize: '14px'
                                                    }}
                                                    onKeyPress={e => e.key === 'Enter' && handleInvite(team._id)}
                                                />
                                                <button
                                                    className="btn-primary"
                                                    onClick={() => handleInvite(team._id)}
                                                    disabled={inviting[team._id] || !inviteEmail[team._id]}
                                                    style={{ whiteSpace: 'nowrap' }}
                                                >
                                                    {inviting[team._id] ? 'Sending...' : '📨 Send Invite'}
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {/* Invite Link */}
                                    {isLeader && team.status !== 'registered' && (
                                        <div style={{
                                            background: '#0d0d1a', borderRadius: '10px', padding: '14px',
                                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                            gap: '12px', flexWrap: 'wrap', marginBottom: '16px'
                                        }}>
                                            <div>
                                                <div style={{ color: '#888', fontSize: '12px', marginBottom: '4px' }}>INVITE CODE</div>
                                                <code style={{ color: '#667eea', fontSize: '18px', fontWeight: 'bold', letterSpacing: '2px' }}>
                                                    {team.inviteCode}
                                                </code>
                                            </div>
                                            <button
                                                className="btn-secondary"
                                                onClick={() => copyInviteLink(team.inviteCode)}
                                                style={{ whiteSpace: 'nowrap' }}
                                            >
                                                🔗 Copy Invite Link
                                            </button>
                                        </div>
                                    )}

                                    {/* Team registered: show ticket reminder */}
                                    {team.status === 'registered' && (
                                        <div className="alert-message alert-success">
                                            🎟️ Your team is fully registered! Tickets have been sent to all members via email.
                                        </div>
                                    )}

                                    {/* Delete team */}
                                    {isLeader && !team.registrationComplete && (
                                        <div style={{ marginTop: '8px', textAlign: 'right' }}>
                                            <button
                                                onClick={() => handleDeleteTeam(team._id)}
                                                style={{
                                                    background: 'transparent', border: '1px solid #555', color: '#888',
                                                    padding: '6px 14px', borderRadius: '8px', cursor: 'pointer', fontSize: '13px'
                                                }}
                                            >
                                                🗑️ Delete Team
                                            </button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

export default TeamManagement;
