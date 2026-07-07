import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../../components/common/Navbar';
import { attendanceService, organizerService } from '../../services/services';
import './Organizer.css';

const QRScanner = () => {
    const navigate = useNavigate();
    const videoRef = useRef(null);
    const canvasRef = useRef(null);
    const streamRef = useRef(null);
    const animFrameRef = useRef(null);

    const [events, setEvents] = useState([]);
    const [selectedEventId, setSelectedEventId] = useState('');
    const [scanning, setScanning] = useState(false);
    const [manualTicketId, setManualTicketId] = useState('');
    const [scanResult, setScanResult] = useState(null);  // { success, message, data }
    const [processing, setProcessing] = useState(false);
    const [cameraError, setCameraError] = useState('');
    const [manualOverrideMode, setManualOverrideMode] = useState(false);
    const [overrideReason, setOverrideReason] = useState('');
    const [overrideTicketId, setOverrideTicketId] = useState('');
    const [overriding, setOverriding] = useState(false);
    const [tab, setTab] = useState('camera'); // 'camera' | 'manual' | 'override'

    const handleLogout = () => { localStorage.clear(); navigate('/login'); };

    useEffect(() => {
        fetchEvents();
        return () => { stopCamera(); };
    }, []);

    const fetchEvents = async () => {
        try {
            const data = await organizerService.getDashboard();
            // Show Published and Ongoing events
            const eligible = (data.events || []).filter(e => ['Published', 'Ongoing'].includes(e.status));
            setEvents(eligible);
            if (eligible.length > 0) setSelectedEventId(eligible[0]._id);
        } catch (err) {
            console.error('Failed to fetch events');
        }
    };

    const processTicketId = useCallback(async (ticketId) => {
        if (!selectedEventId || !ticketId || processing) return;
        setProcessing(true);
        setScanResult(null);
        try {
            const data = await attendanceService.scanQRCode(ticketId.trim(), selectedEventId);
            setScanResult({ success: true, message: data.message, data: data.data });
        } catch (err) {
            const msg = err.response?.data?.message || 'Scan failed';
            const prev = err.response?.data?.previousScan;
            setScanResult({ success: false, message: msg, duplicate: !!prev, previousScan: prev });
        } finally {
            setProcessing(false);
        }
    }, [selectedEventId, processing]);

    const startCamera = async () => {
        setCameraError('');
        setScanResult(null);
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
            });
            streamRef.current = stream;
            if (videoRef.current) {
                videoRef.current.srcObject = stream;
                await videoRef.current.play();
            }
            setScanning(true);
            scanFrame();
        } catch (err) {
            setCameraError('Camera access denied or not available. Use file upload or manual entry instead.');
        }
    };

    const stopCamera = () => {
        if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(t => t.stop());
            streamRef.current = null;
        }
        setScanning(false);
    };

    const scanFrame = () => {
        if (!videoRef.current || !canvasRef.current) return;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');

        if (video.readyState === video.HAVE_ENOUGH_DATA) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

            // Use jsQR to decode
            try {
                const jsQR = window.jsQR || require('jsqr');
                const code = jsQR(imageData.data, imageData.width, imageData.height);
                if (code && code.data) {
                    // Try to parse QR data - may be JSON or plain ticket ID
                    let ticketId = code.data;
                    try {
                        const parsed = JSON.parse(code.data);
                        ticketId = parsed.ticketId || code.data;
                    } catch (_) { }
                    stopCamera();
                    processTicketId(ticketId);
                    return;
                }
            } catch (_) { }
        }
        animFrameRef.current = requestAnimationFrame(scanFrame);
    };

    const handleFileUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                canvas.width = img.width;
                canvas.height = img.height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0);
                const imageData = ctx.getImageData(0, 0, img.width, img.height);
                try {
                    const jsQR = require('jsqr');
                    const code = jsQR(imageData.data, imageData.width, imageData.height);
                    if (code && code.data) {
                        let ticketId = code.data;
                        try { const parsed = JSON.parse(code.data); ticketId = parsed.ticketId || code.data; } catch (_) { }
                        processTicketId(ticketId);
                    } else {
                        setScanResult({ success: false, message: 'No QR code found in uploaded image' });
                    }
                } catch (err) {
                    setScanResult({ success: false, message: 'Failed to read QR code from image' });
                }
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
        e.target.value = '';
    };

    const handleManualScan = () => {
        if (!manualTicketId.trim()) return;
        processTicketId(manualTicketId.trim());
        setManualTicketId('');
    };

    const handleManualOverride = async () => {
        if (!selectedEventId || !overrideTicketId.trim() || !overrideReason.trim()) return;
        setOverriding(true);
        setScanResult(null);
        try {
            const data = await attendanceService.manualOverride(selectedEventId, overrideTicketId.trim(), overrideReason.trim());
            setScanResult({ success: true, message: data.message });
            setOverrideTicketId('');
            setOverrideReason('');
        } catch (err) {
            setScanResult({ success: false, message: err.response?.data?.message || 'Override failed' });
        } finally {
            setOverriding(false);
        }
    };

    return (
        <div className="page-wrapper">
            <Navbar role="organizer" onLogout={handleLogout} />
            <div className="dashboard-container">
                <div className="dashboard-header">
                    <div className="header-content">
                        <h1>📷 QR Scanner</h1>
                        <p className="subtitle">Scan tickets and mark attendance</p>
                    </div>
                    <div style={{ display: 'flex', gap: '10px' }}>
                        <button className="btn-secondary" onClick={() => navigate('/organizer/dashboard')}>
                            ← Dashboard
                        </button>
                    </div>
                </div>

                {/* Event Selector */}
                <div style={{ background: '#1a1a2e', borderRadius: '12px', padding: '20px', marginBottom: '24px', border: '1px solid #333' }}>
                    <label style={{ color: '#aaa', fontSize: '14px', display: 'block', marginBottom: '8px' }}>SELECT EVENT TO SCAN FOR</label>
                    <select
                        value={selectedEventId}
                        onChange={e => { setSelectedEventId(e.target.value); setScanResult(null); }}
                        style={{
                            width: '100%', padding: '12px 16px', background: '#0d0d1a',
                            border: '1px solid #444', borderRadius: '8px', color: '#e0e0e0', fontSize: '16px'
                        }}
                    >
                        <option value="">-- Select an event --</option>
                        {events.map(e => (
                            <option key={e._id} value={e._id}>{e.eventName} ({e.status})</option>
                        ))}
                    </select>
                </div>

                {!selectedEventId && (
                    <div className="empty-state" style={{ padding: '40px' }}>
                        <div className="empty-icon">📷</div>
                        <h3>Select an event to start scanning</h3>
                    </div>
                )}

                {selectedEventId && (
                    <>
                        {/* Tabs */}
                        <div className="tabs-container" style={{ marginBottom: '24px' }}>
                            {[['camera', '📷 Camera Scan'], ['manual', '⌨️ Manual Entry'], ['override', '🔧 Manual Override']].map(([key, label]) => (
                                <button
                                    key={key}
                                    className={`tab ${tab === key ? 'active' : ''}`}
                                    onClick={() => { setTab(key); setScanResult(null); if (scanning) stopCamera(); }}
                                >
                                    {label}
                                </button>
                            ))}
                        </div>

                        {/* Scan Result */}
                        {scanResult && (
                            <div style={{
                                padding: '20px',
                                borderRadius: '12px',
                                marginBottom: '24px',
                                border: `2px solid ${scanResult.success ? '#00a855' : scanResult.duplicate ? '#ffa500' : '#ff4444'}`,
                                background: scanResult.success ? '#0a2a0a' : scanResult.duplicate ? '#2a1a00' : '#2a0a0a'
                            }}>
                                <div style={{ fontSize: '40px', textAlign: 'center', marginBottom: '12px' }}>
                                    {scanResult.success ? '✅' : scanResult.duplicate ? '⚠️' : '❌'}
                                </div>
                                <h3 style={{ textAlign: 'center', color: scanResult.success ? '#00ff88' : scanResult.duplicate ? '#ffa500' : '#ff4444', marginBottom: '12px' }}>
                                    {scanResult.message}
                                </h3>
                                {scanResult.data && (
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginTop: '16px' }}>
                                        {[
                                            ['Ticket ID', scanResult.data.ticketId],
                                            ['Participant', scanResult.data.participantName],
                                            ['Email', scanResult.data.participantEmail],
                                            ['Event', scanResult.data.eventName],
                                            ['Scanned At', new Date(scanResult.data.attendance?.timestamp).toLocaleTimeString()]
                                        ].map(([label, val]) => val && (
                                            <div key={label} style={{ background: '#0d0d1a', borderRadius: '8px', padding: '10px 14px' }}>
                                                <div style={{ color: '#666', fontSize: '12px' }}>{label}</div>
                                                <div style={{ color: '#e0e0e0', fontWeight: 'bold' }}>{val}</div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                {scanResult.previousScan && (
                                    <div style={{ marginTop: '12px', color: '#ffa500', fontSize: '14px', textAlign: 'center' }}>
                                        Previously scanned at: {new Date(scanResult.previousScan.timestamp).toLocaleString()}
                                    </div>
                                )}
                                <div style={{ textAlign: 'center', marginTop: '16px' }}>
                                    <button className="btn-primary" onClick={() => { setScanResult(null); if (tab === 'camera') startCamera(); }}>
                                        {tab === 'camera' ? '📷 Scan Next' : '🔄 Scan Again'}
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Camera Tab */}
                        {tab === 'camera' && !scanResult && (
                            <div style={{ textAlign: 'center' }}>
                                {cameraError && (
                                    <div className="alert-message alert-danger" style={{ marginBottom: '16px' }}>⚠️ {cameraError}</div>
                                )}
                                <div style={{
                                    position: 'relative', display: 'inline-block', maxWidth: '100%',
                                    borderRadius: '12px', overflow: 'hidden', border: '2px solid #333',
                                    background: '#000', width: '100%', maxWidth: '600px'
                                }}>
                                    <video
                                        ref={videoRef}
                                        style={{ width: '100%', display: scanning ? 'block' : 'none', maxHeight: '400px', objectFit: 'cover' }}
                                        playsInline muted
                                    />
                                    <canvas ref={canvasRef} style={{ display: 'none' }} />
                                    {!scanning && (
                                        <div style={{ padding: '60px 20px', background: '#0d0d1a' }}>
                                            <div style={{ fontSize: '64px', marginBottom: '16px' }}>📷</div>
                                            <p style={{ color: '#aaa', marginBottom: '20px' }}>Camera is stopped</p>
                                        </div>
                                    )}
                                    {scanning && (
                                        <div style={{
                                            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
                                            width: '200px', height: '200px', border: '3px solid #00ff88',
                                            borderRadius: '12px', boxShadow: '0 0 0 9999px rgba(0,0,0,0.4)',
                                            pointerEvents: 'none'
                                        }} />
                                    )}
                                </div>

                                <div style={{ marginTop: '20px', display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                                    {!scanning ? (
                                        <button className="btn-primary" onClick={startCamera} style={{ minWidth: '160px' }}>
                                            📷 Start Camera
                                        </button>
                                    ) : (
                                        <button className="btn-secondary" onClick={stopCamera} style={{ minWidth: '160px' }}>
                                            ⏹ Stop Camera
                                        </button>
                                    )}
                                    <label className="btn-secondary" style={{ cursor: 'pointer', minWidth: '160px', display: 'inline-block', textAlign: 'center', padding: '10px 20px' }}>
                                        📁 Upload QR Image
                                        <input type="file" accept="image/*" onChange={handleFileUpload} style={{ display: 'none' }} />
                                    </label>
                                </div>

                                {processing && (
                                    <div style={{ marginTop: '20px', color: '#667eea' }}>
                                        <div className="spinner" style={{ margin: '0 auto 10px' }}></div>
                                        Processing scan...
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Manual Entry Tab */}
                        {tab === 'manual' && !scanResult && (
                            <div style={{ maxWidth: '500px', margin: '0 auto' }}>
                                <div style={{ background: '#1a1a2e', borderRadius: '12px', padding: '28px', border: '1px solid #333', textAlign: 'center' }}>
                                    <div style={{ fontSize: '48px', marginBottom: '16px' }}>⌨️</div>
                                    <h3 style={{ color: '#e0e0e0', marginBottom: '8px' }}>Manual Ticket Entry</h3>
                                    <p style={{ color: '#aaa', fontSize: '14px', marginBottom: '24px' }}>Type or paste the participant's Ticket ID</p>
                                    <input
                                        type="text"
                                        placeholder="e.g. FELICITY-1234567890-ABCDEF"
                                        value={manualTicketId}
                                        onChange={e => setManualTicketId(e.target.value)}
                                        onKeyPress={e => e.key === 'Enter' && handleManualScan()}
                                        style={{
                                            width: '100%', padding: '14px', background: '#0d0d1a',
                                            border: '1px solid #444', borderRadius: '8px', color: '#e0e0e0',
                                            fontSize: '16px', marginBottom: '16px', boxSizing: 'border-box',
                                            fontFamily: 'monospace'
                                        }}
                                    />
                                    <button
                                        className="btn-primary"
                                        onClick={handleManualScan}
                                        disabled={!manualTicketId.trim() || processing}
                                        style={{ width: '100%' }}
                                    >
                                        {processing ? '⏳ Scanning...' : '✅ Mark Attendance'}
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Manual Override Tab */}
                        {tab === 'override' && !scanResult && (
                            <div style={{ maxWidth: '500px', margin: '0 auto' }}>
                                <div style={{ background: '#1a1a2e', borderRadius: '12px', padding: '28px', border: '2px solid #ffa500' }}>
                                    <div style={{ fontSize: '48px', textAlign: 'center', marginBottom: '16px' }}>🔧</div>
                                    <h3 style={{ color: '#ffa500', textAlign: 'center', marginBottom: '8px' }}>Manual Override</h3>
                                    <p style={{ color: '#aaa', fontSize: '13px', textAlign: 'center', marginBottom: '24px' }}>
                                        For exceptional cases only. All overrides are logged with your name and reason.
                                    </p>
                                    <div style={{ marginBottom: '16px' }}>
                                        <label style={{ color: '#888', fontSize: '13px', display: 'block', marginBottom: '6px' }}>TICKET ID</label>
                                        <input
                                            type="text"
                                            placeholder="FELICITY-..."
                                            value={overrideTicketId}
                                            onChange={e => setOverrideTicketId(e.target.value)}
                                            style={{
                                                width: '100%', padding: '12px', background: '#0d0d1a',
                                                border: '1px solid #444', borderRadius: '8px', color: '#e0e0e0',
                                                fontFamily: 'monospace', boxSizing: 'border-box'
                                            }}
                                        />
                                    </div>
                                    <div style={{ marginBottom: '20px' }}>
                                        <label style={{ color: '#888', fontSize: '13px', display: 'block', marginBottom: '6px' }}>REASON (required, min 10 chars)</label>
                                        <textarea
                                            placeholder="e.g. Phone battery dead, verified ID manually..."
                                            value={overrideReason}
                                            onChange={e => setOverrideReason(e.target.value)}
                                            rows={3}
                                            style={{
                                                width: '100%', padding: '12px', background: '#0d0d1a',
                                                border: '1px solid #444', borderRadius: '8px', color: '#e0e0e0',
                                                resize: 'vertical', boxSizing: 'border-box'
                                            }}
                                        />
                                    </div>
                                    <button
                                        onClick={handleManualOverride}
                                        disabled={!overrideTicketId.trim() || overrideReason.trim().length < 10 || overriding}
                                        style={{
                                            width: '100%', padding: '14px', background: '#ffa500', color: '#000',
                                            border: 'none', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold',
                                            fontSize: '16px', opacity: (!overrideTicketId.trim() || overrideReason.trim().length < 10) ? 0.5 : 1
                                        }}
                                    >
                                        {overriding ? '⏳ Processing...' : '🔧 Apply Manual Override'}
                                    </button>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
};

export default QRScanner;
