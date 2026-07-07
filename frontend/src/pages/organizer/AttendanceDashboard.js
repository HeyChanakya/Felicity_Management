import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import { attendanceService, eventService } from '../../services/services';
import './Organizer.css';

const AttendanceDashboard = () => {
    const { eventId } = useParams();
    const navigate = useNavigate();
    const [event, setEvent] = useState(null);
    const [dashboard, setDashboard] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [exporting, setExporting] = useState(false);
    const [autoRefresh, setAutoRefresh] = useState(true);

    const fetchDashboard = useCallback(async () => {
        try {
            const data = await attendanceService.getDashboard(eventId);
            setDashboard(data.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load attendance data');
        }
    }, [eventId]);

    useEffect(() => {
        const init = async () => {
            try {
                const eventData = await eventService.getEventById(eventId);
                setEvent(eventData);
                await fetchDashboard();
            } catch (err) {
                setError('Failed to load event');
            } finally {
                setLoading(false);
            }
        };
        init();
    }, [eventId, fetchDashboard]);

    // Auto-refresh every 10 seconds
    useEffect(() => {
        if (!autoRefresh) return;
        const interval = setInterval(fetchDashboard, 10000);
        return () => clearInterval(interval);
    }, [autoRefresh, fetchDashboard]);

    const handleExportCSV = async () => {
        setExporting(true);
        try {
            const response = await attendanceService.exportCSV(eventId);
            const blob = response.data;
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `attendance_${event?.eventName?.replace(/\s+/g, '_')}_${Date.now()}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            setError('Failed to export CSV');
        } finally {
            setExporting(false);
        }
    };

    const handleLogout = () => { localStorage.clear(); navigate('/login'); };

    if (loading) return <div className="loading-container"><div className="spinner"></div><p>Loading attendance data...</p></div>;

    const pct = dashboard?.attendancePercentage || 0;

    return (
        <div className="page-wrapper">
            <Navbar role="organizer" onLogout={handleLogout} />
            <div className="dashboard-container">
                <div className="dashboard-header">
                    <div className="header-content">
                        <h1>📊 Attendance Dashboard</h1>
                        <p className="subtitle">{event?.eventName}</p>
                    </div>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#aaa', fontSize: '14px', cursor: 'pointer' }}>
                            <input
                                type="checkbox"
                                checked={autoRefresh}
                                onChange={e => setAutoRefresh(e.target.checked)}
                                style={{ accentColor: '#667eea' }}
                            />
                            Auto-refresh (10s)
                        </label>
                        <button className="btn-secondary" onClick={fetchDashboard}>🔄 Refresh</button>
                        <button
                            className="btn-primary"
                            onClick={handleExportCSV}
                            disabled={exporting}
                            style={{ background: '#00a855' }}
                        >
                            {exporting ? '⏳ Exporting...' : '📥 Export CSV'}
                        </button>
                        <button className="btn-secondary" onClick={() => navigate(`/organizer/qr-scanner`)}>
                            📷 Scan QR
                        </button>
                        <button className="btn-secondary" onClick={() => navigate('/organizer/dashboard')}>
                            ← Dashboard
                        </button>
                    </div>
                </div>

                {error && <div className="alert-message alert-danger">⚠️ {error}</div>}

                {dashboard && (
                    <>
                        {/* Stats Cards */}
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '28px' }}>
                            {[
                                { icon: '🎫', label: 'Total Registered', value: dashboard.totalRegistered, color: '#667eea' },
                                { icon: '✅', label: 'Present', value: dashboard.present, color: '#00a855' },
                                { icon: '❌', label: 'Absent', value: dashboard.absent, color: '#ff4444' },
                                { icon: '📊', label: 'Attendance Rate', value: `${pct}%`, color: pct >= 70 ? '#00a855' : pct >= 40 ? '#ffa500' : '#ff4444' }
                            ].map(({ icon, label, value, color }) => (
                                <div key={label} style={{
                                    background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
                                    borderRadius: '14px', padding: '20px', border: `1px solid ${color}33`,
                                    textAlign: 'center'
                                }}>
                                    <div style={{ fontSize: '32px', marginBottom: '8px' }}>{icon}</div>
                                    <div style={{ fontSize: '32px', fontWeight: 'bold', color, marginBottom: '4px' }}>{value}</div>
                                    <div style={{ color: '#888', fontSize: '13px' }}>{label}</div>
                                </div>
                            ))}
                        </div>

                        {/* Progress Bar */}
                        <div style={{
                            background: '#1a1a2e', borderRadius: '12px', padding: '20px',
                            marginBottom: '28px', border: '1px solid #333'
                        }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
                                <span style={{ color: '#e0e0e0', fontWeight: 'bold' }}>Attendance Progress</span>
                                <span style={{ color: '#667eea' }}>{dashboard.present} / {dashboard.totalRegistered}</span>
                            </div>
                            <div style={{ background: '#333', borderRadius: '8px', height: '16px', overflow: 'hidden' }}>
                                <div style={{
                                    width: `${pct}%`, height: '100%', borderRadius: '8px',
                                    background: pct >= 70 ? 'linear-gradient(90deg, #00a855, #00ff88)' :
                                        pct >= 40 ? 'linear-gradient(90deg, #ffa500, #ffcc00)' :
                                            'linear-gradient(90deg, #ff4444, #ff7777)',
                                    transition: 'width 0.5s ease'
                                }} />
                            </div>
                            <div style={{ color: '#888', fontSize: '13px', marginTop: '8px', textAlign: 'right' }}>
                                {pct}% attendance rate
                            </div>
                        </div>

                        {/* Recent Scans */}
                        {dashboard.recentScans && dashboard.recentScans.length > 0 && (
                            <div style={{
                                background: '#1a1a2e', borderRadius: '12px', padding: '24px',
                                marginBottom: '28px', border: '1px solid #333'
                            }}>
                                <h3 style={{ color: '#e0e0e0', marginBottom: '16px' }}>🕐 Recent Scans (Last 10)</h3>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                    {dashboard.recentScans.map((scan, idx) => (
                                        <div key={idx} style={{
                                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                            background: '#0d0d1a', borderRadius: '8px', padding: '12px 16px',
                                            borderLeft: '3px solid #00a855'
                                        }}>
                                            <div>
                                                <div style={{ color: '#e0e0e0', fontWeight: 'bold' }}>{scan.participantName}</div>
                                                <div style={{ color: '#666', fontSize: '12px' }}>{scan.participantEmail}</div>
                                                <div style={{ color: '#888', fontSize: '12px', fontFamily: 'monospace' }}>{scan.ticketId}</div>
                                            </div>
                                            <div style={{ color: '#00a855', fontSize: '13px', textAlign: 'right' }}>
                                                ✅ {new Date(scan.timestamp).toLocaleTimeString()}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {/* Export + Go to Scanner CTA */}
                        <div style={{
                            display: 'flex', gap: '16px', justifyContent: 'center', flexWrap: 'wrap',
                            marginTop: '12px', padding: '20px', background: '#1a1a2e', borderRadius: '12px', border: '1px solid #333'
                        }}>
                            <button className="btn-primary" onClick={() => navigate('/organizer/qr-scanner')} style={{ minWidth: '180px' }}>
                                📷 Open QR Scanner
                            </button>
                            <button
                                className="btn-secondary"
                                onClick={handleExportCSV}
                                disabled={exporting}
                                style={{ minWidth: '180px' }}
                            >
                                {exporting ? '⏳...' : '📥 Download Full Report (CSV)'}
                            </button>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
};

export default AttendanceDashboard;
