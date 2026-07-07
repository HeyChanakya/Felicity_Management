// Attendance Routes
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  scanQRCode,
  manualOverride,
  getAttendanceDashboard,
  exportAttendanceCSV,
  getAttendanceStats
} = require('../controllers/attendanceController');

// All routes require authentication and organizer role
router.use(protect);
router.use(authorize('organizer'));

// QR Scanner
router.post('/scan', scanQRCode);

// Manual override
router.post('/manual-override', manualOverride);

// Dashboard
router.get('/dashboard/:eventId', getAttendanceDashboard);

// Export CSV
router.get('/export/:eventId', exportAttendanceCSV);

// Overall stats
router.get('/stats', getAttendanceStats);

module.exports = router;
