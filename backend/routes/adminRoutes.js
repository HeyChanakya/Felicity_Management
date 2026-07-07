// Admin Routes
const express = require('express');
const router = express.Router();
const {
  createOrganizer,
  getAllOrganizers,
  deleteOrganizer,
  getDashboard,
  resetOrganizerPassword,
  getPasswordResetRequests,
  approvePasswordResetRequest,
  rejectPasswordResetRequest
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

// All routes are protected and for admin only
router.use(protect);
router.use(authorize('admin'));

router.get('/dashboard', getDashboard);
router.post('/organizers', createOrganizer);
router.get('/organizers', getAllOrganizers);
router.put('/organizers/:id/reset-password', resetOrganizerPassword);
router.delete('/organizers/:id', deleteOrganizer);

// Password reset requests
router.get('/password-requests', getPasswordResetRequests);
router.put('/password-requests/:id/approve', approvePasswordResetRequest);
router.put('/password-requests/:id/reject', rejectPasswordResetRequest);

module.exports = router;
