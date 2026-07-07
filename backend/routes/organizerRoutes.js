// Organizer Routes
const express = require('express');
const router = express.Router();
const {
  getProfile,
  updateProfile,
  getDashboard,
  getAllOrganizers,
  getOrganizerById,
  changePassword,
  requestPasswordReset,
  getMyPasswordRequests
} = require('../controllers/organizerController');
const { protect, authorize } = require('../middleware/auth');

// Public routes
router.get('/', getAllOrganizers);

// Protected routes (organizer only) - MUST come before /:id to avoid conflicts
router.get('/profile', protect, authorize('organizer'), getProfile);
router.put('/profile', protect, authorize('organizer'), updateProfile);
router.put('/change-password', protect, authorize('organizer'), changePassword);
router.get('/dashboard', protect, authorize('organizer'), getDashboard);
router.post('/request-password-reset', protect, authorize('organizer'), requestPasswordReset);
router.get('/my-password-requests', protect, authorize('organizer'), getMyPasswordRequests);

// Public route with ID parameter - MUST come last
router.get('/:id', getOrganizerById);

module.exports = router;
