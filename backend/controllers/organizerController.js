// Organizer Controller
const Organizer = require('../models/Organizer');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const PasswordResetRequest = require('../models/PasswordResetRequest');

// @desc    Get organizer profile
// @route   GET /api/organizers/profile
// @access  Private (Organizer)
const getProfile = async (req, res) => {
  try {
    const organizer = await Organizer.findById(req.user._id).select('-password');
    res.json(organizer);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update organizer profile
// @route   PUT /api/organizers/profile
// @access  Private (Organizer)
const updateProfile = async (req, res) => {
  try {
    const { organizerName, category, description, contactEmail, contactNumber, discordWebhook } = req.body;

    const organizer = await Organizer.findById(req.user._id);

    if (!organizer) {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    if (organizerName) organizer.organizerName = organizerName;
    if (category) organizer.category = category;
    if (description) organizer.description = description;
    if (contactEmail) organizer.contactEmail = contactEmail;
    if (contactNumber) organizer.contactNumber = contactNumber;
    if (discordWebhook !== undefined) organizer.discordWebhook = discordWebhook;

    await organizer.save();

    res.json({
      message: 'Profile updated successfully',
      organizer: await Organizer.findById(organizer._id).select('-password')
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get organizer dashboard
// @route   GET /api/organizers/dashboard
// @access  Private (Organizer)
const getDashboard = async (req, res) => {
  try {
    const events = await Event.find({ organizer: req.user._id })
      .populate('participants')
      .sort({ createdAt: -1 });

    // Calculate analytics for all events
    let totalRegistrations = 0;
    let totalRevenue = 0;

    for (const event of events) {
      totalRegistrations += event.currentRegistrations || 0;
      const registrations = await Registration.find({ event: event._id, paymentStatus: 'Paid' });
      totalRevenue += registrations.reduce((sum, reg) => sum + (event.registrationFee || 0), 0);
    }

    // Calculate analytics specifically for completed events
    const completedEvents = events.filter(e => e.status === 'Completed');
    let completedTotalRegistrations = 0;
    let completedTotalRevenue = 0;
    let completedTotalSales = 0;
    let completedTotalAttended = 0;

    for (const event of completedEvents) {
      const registrations = await Registration.find({ event: event._id, paymentStatus: 'Paid' });
      completedTotalRegistrations += registrations.length;
      completedTotalRevenue += registrations.reduce((sum, reg) => sum + (event.registrationFee || 0), 0);

      // Count sales for merchandise events
      if (event.eventType === 'Merchandise') {
        const merchandiseRegs = registrations.filter(r => r.merchandisePurchase);
        completedTotalSales += merchandiseRegs.reduce((sum, reg) => sum + (reg.merchandisePurchase?.quantity || 0), 0);
      }

      // Count attendance
      const attendedRegs = registrations.filter(r => r.attendance && r.attendance.marked);
      completedTotalAttended += attendedRegs.length;
    }

    // Calculate attendance rate
    const attendanceRate = completedTotalRegistrations > 0
      ? Math.round((completedTotalAttended / completedTotalRegistrations) * 100)
      : 0;

    res.json({
      events,
      analytics: {
        totalEvents: events.length,
        completedEvents: completedEvents.length,
        totalRegistrations,
        totalRevenue
      },
      completedEventStats: {
        totalRegistrations: completedTotalRegistrations,
        totalRevenue: completedTotalRevenue,
        totalSales: completedTotalSales,
        attendanceRate
      }
    });
  } catch (error) {
    console.error('Get dashboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all organizers (public listing)
// @route   GET /api/organizers
// @access  Public
const getAllOrganizers = async (req, res) => {
  try {
    const organizers = await Organizer.find()
      .select('-password -loginEmail')
      .sort({ organizerName: 1 });
    res.json(organizers);
  } catch (error) {
    console.error('Get all organizers error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get organizer by ID (public view)
// @route   GET /api/organizers/:id
// @access  Public
const getOrganizerById = async (req, res) => {
  try {
    const organizer = await Organizer.findById(req.params.id)
      .select('-password -loginEmail');

    if (!organizer) {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    const upcomingEvents = await Event.find({
      organizer: req.params.id,
      status: 'Published',
      eventStartDate: { $gte: new Date() }
    }).sort({ eventStartDate: 1 });

    const pastEvents = await Event.find({
      organizer: req.params.id,
      status: 'Completed'
    }).sort({ eventEndDate: -1 });

    res.json({
      organizer,
      upcomingEvents,
      pastEvents
    });
  } catch (error) {
    console.error('Get organizer error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Change organizer password
// @route   PUT /api/organizers/change-password
// @access  Private (Organizer)
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Please provide current and new password' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters long' });
    }

    const organizer = await Organizer.findById(req.user._id);

    if (!organizer) {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    // Verify current password
    const isMatch = await organizer.matchPassword(currentPassword);
    if (!isMatch) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }

    // Update password (will be hashed by pre-save hook)
    organizer.password = newPassword;
    await organizer.save();

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Request password reset
// @route   POST /api/organizers/request-password-reset
// @access  Private (Organizer)
const requestPasswordReset = async (req, res) => {
  try {
    const { reason } = req.body;

    if (!reason || reason.trim().length < 10) {
      return res.status(400).json({ message: 'Please provide a detailed reason (minimum 10 characters)' });
    }

    // Check for existing pending request
    const existingRequest = await PasswordResetRequest.findOne({
      organizer: req.user._id,
      status: 'Pending'
    });

    if (existingRequest) {
      return res.status(400).json({
        message: 'You already have a pending password reset request',
        requestId: existingRequest._id,
        createdAt: existingRequest.createdAt
      });
    }

    // Create new request
    const request = await PasswordResetRequest.create({
      organizer: req.user._id,
      reason: reason.trim()
    });

    await request.populate('organizer', 'organizerName loginEmail contactEmail');

    res.status(201).json({
      success: true,
      message: 'Password reset request submitted successfully',
      data: {
        _id: request._id,
        reason: request.reason,
        status: request.status,
        createdAt: request.createdAt,
        organizer: request.organizer
      }
    });
  } catch (error) {
    console.error('Request password reset error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get my password reset requests
// @route   GET /api/organizers/my-password-requests
// @access  Private (Organizer)
const getMyPasswordRequests = async (req, res) => {
  try {
    const requests = await PasswordResetRequest.find({ organizer: req.user._id })
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: requests || []
    });
  } catch (error) {
    console.error('Get my password requests error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  getDashboard,
  getAllOrganizers,
  getOrganizerById,
  changePassword,
  requestPasswordReset,
  getMyPasswordRequests
};
