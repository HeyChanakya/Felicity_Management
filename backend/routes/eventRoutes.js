// Event Routes
const express = require('express');
const router = express.Router();
const {
  createEvent,
  getAllEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  getTrendingEvents,
  getEventAnalytics,
  getEventParticipants,
  exportParticipantsCSV,
  downloadEventCalendar,
  getCalendarLinks,
  batchExportCalendar
} = require('../controllers/eventController');
const { protect, authorize } = require('../middleware/auth');

// Public routes
router.get('/', getAllEvents);
router.get('/trending', getTrendingEvents);
router.get('/:id', getEventById);

// Protected routes (organizer only)
router.post('/', protect, authorize('organizer'), createEvent);
router.put('/:id', protect, authorize('organizer'), updateEvent);
router.delete('/:id', protect, authorize('organizer'), deleteEvent);
router.get('/:id/analytics', protect, authorize('organizer'), getEventAnalytics);
router.get('/:id/participants', protect, authorize('organizer'), getEventParticipants);
router.get('/:id/participants/export', protect, authorize('organizer'), exportParticipantsCSV);

// Calendar integration routes (participant + organizer)
router.get('/:id/calendar/download', protect, downloadEventCalendar);
router.get('/:id/calendar/links', protect, getCalendarLinks);
router.post('/calendar/batch-export', protect, batchExportCalendar);

module.exports = router;
