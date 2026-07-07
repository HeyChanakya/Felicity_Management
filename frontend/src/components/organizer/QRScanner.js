// QR Scanner Component for Organizers
import React, { useState, useRef, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import '../../pages/organizer/Organizer.css';

const QRScanner = () => {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [manualTicketId, setManualTicketId] = useState('');
  const [dashboard, setDashboard] = useState(null);
  const [activeTab, setActiveTab] = useState('scanner'); // scanner, dashboard, scanned, notScanned
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchDashboard();
  }, [eventId]);

  const fetchDashboard = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/attendance/dashboard/${eventId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();
      if (response.ok) {
        setDashboard(data);
      }
    } catch (error) {
      console.error('Failed to fetch dashboard:', error);
    }
  };

  const handleScanQR = async (ticketId) => {
    setScanning(true);
    setError(null);
    setResult(null);

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/attendance/scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ ticketId, eventId })
      });

      const data = await response.json();

      if (response.ok) {
        setResult({
          success: true,
          message: data.message,
          data: data.data
        });
        // Refresh dashboard
        await fetchDashboard();
        // Play success sound (optional)
        playSuccessSound();
      } else {
        setResult({
          success: false,
          message: data.message,
          previousScan: data.previousScan
        });
        playErrorSound();
      }
    } catch (error) {
      setError('Failed to process scan: ' + error.message);
      playErrorSound();
    } finally {
      setScanning(false);
    }
  };

  const handleManualScan = () => {
    if (!manualTicketId.trim()) {
      setError('Please enter a ticket ID');
      return;
    }
    handleScanQR(manualTicketId);
    setManualTicketId('');
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // In a real implementation, you would use a QR code reader library
    // For now, we'll simulate QR extraction from image
    try {
      // This would use libraries like jsQR or html5-qrcode
      // Simulated ticket extraction for demo
      const ticketId = await extractQRFromImage(file);
      if (ticketId) {
        handleScanQR(ticketId);
      } else {
        setError('No QR code found in image');
      }
    } catch (error) {
      setError('Failed to read QR code from image');
    }
  };

  const extractQRFromImage = (file) => {
    // Placeholder - in production, implement actual QR reading
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        // Here you would use jsQR or similar library
        // For demo, just show it needs implementation
        alert('QR code extraction from image requires jsQR library. Use manual input for now.');
        resolve(null);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  const playSuccessSound = () => {
    // Optional: Play success beep
    const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIGGS57OegUhELTKXh8bllHAU2jdXyzn0vBSh+zPDdjkALEmCx6OyrWBULSKPh8rptIQU0iNLyzH4wBSh+zPDej0ALJX/M8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIGGS57OegUhELTKXh8bllHAU2jdXyzn0vBSh+zPDdjkALEmCx6OyrWBULSKPh8rptIQU0iNLyzH4wBSh+zPDej0EKMH/N8N6PQQs=');
    audio.play().catch(() => {});
  };

  const playErrorSound = () => {
    // Optional: Play error beep
  };

  const handleManualOverride = async (registrationId, action, reason) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://localhost:5000/api/attendance/manual-override', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ registrationId, action, reason })
      });

      if (response.ok) {
        alert(`Attendance ${action === 'mark' ? 'marked' : 'unmarked'} successfully`);
        await fetchDashboard();
      } else {
        const data = await response.json();
        alert('Error: ' + data.message);
      }
    } catch (error) {
      alert('Failed to perform override: ' + error.message);
    }
  };

  const exportCSV = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`http://localhost:5000/api/attendance/export/${eventId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `attendance_${eventId}_${Date.now()}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      alert('Failed to export CSV: ' + error.message);
    }
  };

  return (
    <div className="qr-scanner-container">
      <div className="scanner-header">
        <h2>QR Scanner & Attendance Tracking</h2>
        <button onClick={() => navigate(-1)} className="btn-back">← Back</button>
      </div>

      {/* Tab Navigation */}
      <div className="scanner-tabs">
        <button 
          className={activeTab === 'scanner' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('scanner')}
        >
          📷 Scanner
        </button>
        <button 
          className={activeTab === 'dashboard' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('dashboard')}
        >
          📊 Dashboard
        </button>
        <button 
          className={activeTab === 'scanned' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('scanned')}
        >
          ✅ Scanned ({dashboard?.stats?.scanned || 0})
        </button>
        <button 
          className={activeTab === 'notScanned' ? 'tab active' : 'tab'}
          onClick={() => setActiveTab('notScanned')}
        >
          ⏳ Not Scanned ({dashboard?.stats?.notScanned || 0})
        </button>
      </div>

      {/* Scanner Tab */}
      {activeTab === 'scanner' && (
        <div className="scanner-content">
          <div className="scan-result-area">
            {result && (
              <div className={`scan-result ${result.success ? 'success' : 'error'}`}>
                <h3>{result.success ? '✅ Success!' : '❌ Error'}</h3>
                <p>{result.message}</p>
                {result.data && (
                  <div className="participant-info">
                    <p><strong>Name:</strong> {result.data.participantName}</p>
                    <p><strong>Email:</strong> {result.data.participantEmail}</p>
                    <p><strong>Ticket:</strong> {result.data.ticketId}</p>
                    <p><strong>Time:</strong> {new Date(result.data.timestamp).toLocaleString()}</p>
                  </div>
                )}
                {result.previousScan && (
                  <div className="duplicate-info">
                    <p><strong>Previously scanned at:</strong></p>
                    <p>{new Date(result.previousScan.timestamp).toLocaleString()}</p>
                  </div>
                )}
              </div>
            )}
            {error && (
              <div className="scan-result error">
                <h3>❌ Error</h3>
                <p>{error}</p>
              </div>
            )}
          </div>

          <div className="scan-methods">
            {/* Manual Input */}
            <div className="scan-method">
              <h3>Manual Ticket Entry</h3>
              <div className="manual-input">
                <input
                  type="text"
                  placeholder="Enter Ticket ID"
                  value={manualTicketId}
                  onChange={(e) => setManualTicketId(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleManualScan()}
                />
                <button 
                  onClick={handleManualScan} 
                  disabled={scanning}
                  className="btn-primary"
                >
                  {scanning ? 'Processing...' : 'Scan'}
                </button>
              </div>
            </div>

            {/* File Upload */}
            <div className="scan-method">
              <h3>Upload QR Code Image</h3>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept="image/*"
                style={{ display: 'none' }}
              />
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="btn-secondary"
                disabled={scanning}
              >
                📁 Choose QR Image
              </button>
              <p className="hint">Note: Image QR scanning requires jsQR library (use manual input for now)</p>
            </div>

            {/* Camera Scanner - Placeholder */}
            <div className="scan-method">
              <h3>Camera Scanner</h3>
              <button className="btn-secondary" disabled>
                📷 Open Camera Scanner
              </button>
              <p className="hint">Camera scanning requires html5-qrcode library (use manual input for now)</p>
            </div>
          </div>
        </div>
      )}

      {/* Dashboard Tab */}
      {activeTab === 'dashboard' && dashboard && (
        <div className="dashboard-content">
          <div className="stats-cards">
            <div className="stat-card">
              <h3>{dashboard.stats.total}</h3>
              <p>Total Registrations</p>
            </div>
            <div className="stat-card success">
              <h3>{dashboard.stats.scanned}</h3>
              <p>Scanned</p>
            </div>
            <div className="stat-card pending">
              <h3>{dashboard.stats.notScanned}</h3>
              <p>Not Scanned</p>
            </div>
            <div className="stat-card">
              <h3>{dashboard.stats.percentage}%</h3>
              <p>Attendance Rate</p>
            </div>
          </div>

          <div className="dashboard-actions">
            <button onClick={exportCSV} className="btn-primary">
              📥 Export Attendance CSV
            </button>
            <button onClick={fetchDashboard} className="btn-secondary">
              🔄 Refresh
            </button>
          </div>
        </div>
      )}

      {/* Scanned Tab */}
      {activeTab === 'scanned' && dashboard && (
        <div className="list-content">
          <h3>Scanned Participants ({dashboard.scanned.length})</h3>
          <div className="participants-list">
            {dashboard.scanned.map((item) => (
              <div key={item.id} className="participant-card scanned">
                <div className="participant-info">
                  <h4>{item.participantName}</h4>
                  <p>📧 {item.participantEmail}</p>
                  <p>🎫 {item.ticketId}</p>
                  {item.rollNumber && <p>🎓 {item.rollNumber}</p>}
                  <p className="timestamp">
                    ✅ Scanned: {new Date(item.timestamp).toLocaleString()}
                  </p>
                  <p className="method">Method: {item.method}</p>
                </div>
                <div className="participant-actions">
                  <button
                    onClick={() => {
                      const reason = prompt('Enter reason for unmarking attendance:');
                      if (reason) handleManualOverride(item.id, 'unmark', reason);
                    }}
                    className="btn-danger-small"
                  >
                    Unmark
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Not Scanned Tab */}
      {activeTab === 'notScanned' && dashboard && (
        <div className="list-content">
          <h3>Not Scanned Participants ({dashboard.notScanned.length})</h3>
          <div className="participants-list">
            {dashboard.notScanned.map((item) => (
              <div key={item.id} className="participant-card not-scanned">
                <div className="participant-info">
                  <h4>{item.participantName}</h4>
                  <p>📧 {item.participantEmail}</p>
                  <p>🎫 {item.ticketId}</p>
                  {item.rollNumber && <p>🎓 {item.rollNumber}</p>}
                </div>
                <div className="participant-actions">
                  <button
                    onClick={() => {
                      const reason = prompt('Enter reason for manual attendance marking:');
                      if (reason) handleManualOverride(item.id, 'mark', reason);
                    }}
                    className="btn-success-small"
                  >
                    Mark Manually
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <style jsx>{`
        .qr-scanner-container {
          max-width: 1200px;
          margin: 0 auto;
          padding: 20px;
        }

        .scanner-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 30px;
        }

        .scanner-tabs {
          display: flex;
          gap: 10px;
          margin-bottom: 30px;
          border-bottom: 2px solid #e0e0e0;
        }

        .tab {
          padding: 12px 24px;
          background: none;
          border: none;
          border-bottom: 3px solid transparent;
          cursor: pointer;
          font-size: 16px;
          transition: all 0.3s;
        }

        .tab.active {
          border-bottom-color: #4a90e2;
          color: #4a90e2;
          font-weight: 600;
        }

        .scan-result-area {
          min-height: 200px;
          margin-bottom: 30px;
        }

        .scan-result {
          padding: 20px;
          border-radius: 8px;
          margin-bottom: 20px;
        }

        .scan-result.success {
          background: #d4edda;
          border: 2px solid #28a745;
          color: #155724;
        }

        .scan-result.error {
          background: #f8d7da;
          border: 2px solid #dc3545;
          color: #721c24;
        }

        .scan-methods {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 20px;
        }

        .scan-method {
          padding: 20px;
          border: 1px solid #ddd;
          border-radius: 8px;
          background: white;
        }

        .manual-input {
          display: flex;
          gap: 10px;
          margin-top: 15px;
        }

        .manual-input input {
          flex: 1;
          padding: 10px;
          border: 1px solid #ddd;
          border-radius: 4px;
        }

        .hint {
          margin-top: 10px;
          font-size: 12px;
          color: #666;
          font-style: italic;
        }

        .stats-cards {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 20px;
          margin-bottom: 30px;
        }

        .stat-card {
          padding: 30px;
          background: white;
          border-radius: 8px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          text-align: center;
        }

        .stat-card.success {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
        }

        .stat-card.pending {
          background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
          color: white;
        }

        .stat-card h3 {
          font-size: 48px;
          margin: 0 0 10px 0;
        }

        .dashboard-actions {
          display: flex;
          gap: 15px;
          justify-content: center;
        }

        .participants-list {
          display: grid;
          gap: 15px;
        }

        .participant-card {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 20px;
          background: white;
          border-radius: 8px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }

        .participant-card.scanned {
          border-left: 4px solid #28a745;
        }

        .participant-card.not-scanned {
          border-left: 4px solid #ffc107;
        }

        .participant-info h4 {
          margin: 0 0 10px 0;
        }

        .participant-info p {
          margin: 5px 0;
          color: #666;
        }

        .timestamp {
          font-weight: 600;
          color: #28a745;
        }

        .method {
          font-size: 12px;
          color: #999;
        }

        .btn-success-small,
        .btn-danger-small {
          padding: 8px 16px;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          font-size: 14px;
        }

        .btn-success-small {
          background: #28a745;
          color: white;
        }

        .btn-danger-small {
          background: #dc3545;
          color: white;
        }
      `}</style>
    </div>
  );
};

export default QRScanner;
