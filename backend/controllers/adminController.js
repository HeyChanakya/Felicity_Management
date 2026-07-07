// Admin Controller
const Admin = require('../models/Admin');
const Organizer = require('../models/Organizer');
const Participant = require('../models/Participant');
const Event = require('../models/Event');
const PasswordResetRequest = require('../models/PasswordResetRequest');
const crypto = require('crypto');
const sendEmail = require('../utils/sendEmail');

// @desc    Create organizer account
// @route   POST /api/admin/organizers
// @access  Private (Admin)
const createOrganizer = async (req, res) => {
  try {
    const { organizerName, category, description, contactEmail } = req.body;

    if (!organizerName || !category || !description || !contactEmail) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    // Check if organizer already exists
    const existingOrganizer = await Organizer.findOne({ contactEmail });
    if (existingOrganizer) {
      return res.status(400).json({ message: 'Organizer with this email already exists' });
    }

    // Generate login credentials
    const loginEmail = `${organizerName.toLowerCase().replace(/\s+/g, '_')}@felicity.org`;
    const password = crypto.randomBytes(8).toString('hex');

    const organizer = await Organizer.create({
      organizerName,
      category,
      description,
      contactEmail,
      loginEmail,
      password
    });

    res.status(201).json({
      message: 'Organizer created successfully',
      credentials: {
        _id: organizer._id,
        organizerName: organizer.organizerName,
        loginEmail,
        password: password,
        contactEmail: organizer.contactEmail
      }
    });
  } catch (error) {
    console.error('Create organizer error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all organizers
// @route   GET /api/admin/organizers
// @access  Private (Admin)
const getAllOrganizers = async (req, res) => {
  try {
    const organizers = await Organizer.find()
      .select('-password')
      .populate('events')
      .sort({ createdAt: -1 });

    res.json(organizers);
  } catch (error) {
    console.error('Get all organizers error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete organizer
// @route   DELETE /api/admin/organizers/:id
// @access  Private (Admin)
const deleteOrganizer = async (req, res) => {
  try {
    const organizer = await Organizer.findById(req.params.id);

    if (!organizer) {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    // Check if organizer has active events
    const activeEvents = await Event.find({
      organizer: req.params.id,
      status: { $in: ['Published', 'Ongoing'] }
    });

    if (activeEvents.length > 0) {
      return res.status(400).json({
        message: 'Cannot delete organizer with active events. Please close all events first.'
      });
    }

    await organizer.deleteOne();
    res.json({ message: 'Organizer deleted successfully' });
  } catch (error) {
    console.error('Delete organizer error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get admin dashboard
// @route   GET /api/admin/dashboard
// @access  Private (Admin)
const getDashboard = async (req, res) => {
  try {
    const Registration = require('../models/Registration');
    const totalParticipants = await Participant.countDocuments();
    const totalOrganizers = await Organizer.countDocuments();
    const totalEvents = await Event.countDocuments();
    const activeEvents = await Event.countDocuments({ status: 'Published' });
    const totalRegistrations = await Registration.countDocuments();

    const recentParticipants = await Participant.find()
      .select('firstName lastName email createdAt')
      .sort({ createdAt: -1 })
      .limit(10);

    const recentEvents = await Event.find()
      .populate('organizer', 'organizerName')
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({
      stats: {
        totalParticipants,
        totalOrganizers,
        totalEvents,
        activeEvents,
        totalRegistrations
      },
      recentParticipants,
      recentEvents
    });
  } catch (error) {
    console.error('Get dashboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Reset organizer password
// @route   PUT /api/admin/organizers/:id/reset-password
// @access  Private (Admin)
const resetOrganizerPassword = async (req, res) => {
  try {
    const organizer = await Organizer.findById(req.params.id);

    if (!organizer) {
      return res.status(404).json({ message: 'Organizer not found' });
    }

    // Generate new random password
    const newPassword = crypto.randomBytes(8).toString('hex');
    organizer.password = newPassword;
    await organizer.save();

    res.json({
      message: 'Password reset successful',
      organizerName: organizer.organizerName,
      loginEmail: organizer.loginEmail,
      temporaryPassword: newPassword
    });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get all password reset requests
// @route   GET /api/admin/password-requests
// @access  Private (Admin)
const getPasswordResetRequests = async (req, res) => {
  try {
    const requests = await PasswordResetRequest.find()
      .populate('organizer', 'organizerName loginEmail contactEmail')
      .populate('processedBy', 'email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: requests || []
    });
  } catch (error) {
    console.error('Get password requests error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Approve password reset request
// @route   PUT /api/admin/password-requests/:id/approve
// @access  Private (Admin)
const approvePasswordResetRequest = async (req, res) => {
  try {
    const { adminComments } = req.body;

    const request = await PasswordResetRequest.findById(req.params.id)
      .populate('organizer');

    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (request.status !== 'Pending') {
      return res.status(400).json({ message: 'Request has already been processed' });
    }

    // Generate new password
    const newPassword = crypto.randomBytes(8).toString('hex');

    // Update organizer password
    const organizer = await Organizer.findById(request.organizer._id);
    organizer.password = newPassword;
    await organizer.save();

    // Update request
    request.status = 'Approved';
    request.adminComments = adminComments || 'Approved';
    request.newPassword = newPassword;
    request.processedBy = req.user._id;
    request.processedAt = new Date();
    await request.save();

    // Send email to organizer (non-blocking)
    sendEmail({
      to: organizer.contactEmail,
      subject: 'Password Reset Approved',
      html: `
        <h2>Your password reset request has been approved</h2>
        <p><strong>Organization:</strong> ${organizer.organizerName}</p>
        <p><strong>Login Email:</strong> ${organizer.loginEmail}</p>
        <p><strong>New Password:</strong> ${newPassword}</p>
        <p>Please login and change your password immediately.</p>
        ${adminComments ? `<p><strong>Admin Comments:</strong> ${adminComments}</p>` : ''}
      `
    }).catch(err => console.error('Email sending failed (non-blocking):', err.message));

    res.json({
      success: true,
      message: 'Password reset approved successfully',
      data: {
        _id: request._id,
        status: request.status,
        newPassword: newPassword,
        adminComments: request.adminComments,
        processedBy: request.processedBy,
        processedAt: request.processedAt,
        organizerEmail: organizer.contactEmail
      }
    });
  } catch (error) {
    console.error('Approve password request error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Reject password reset request
// @route   PUT /api/admin/password-requests/:id/reject
// @access  Private (Admin)
const rejectPasswordResetRequest = async (req, res) => {
  try {
    const { adminComments } = req.body;

    const request = await PasswordResetRequest.findById(req.params.id)
      .populate('organizer');

    if (!request) {
      return res.status(404).json({ message: 'Request not found' });
    }

    if (request.status !== 'Pending') {
      return res.status(400).json({ message: 'Request has already been processed' });
    }

    // Update request
    request.status = 'Rejected';
    request.adminComments = adminComments || 'Rejected';
    request.processedBy = req.user._id;
    request.processedAt = new Date();
    await request.save();

    // Send email to organizer (non-blocking)
    const organizer = request.organizer;
    sendEmail({
      to: organizer.contactEmail,
      subject: 'Password Reset Request Rejected',
      html: `
        <h2>Your password reset request has been rejected</h2>
        <p><strong>Organization:</strong> ${organizer.organizerName}</p>
        <p><strong>Reason:</strong> ${adminComments || 'No reason provided'}</p>
        <p>Please contact admin for more information.</p>
      `
    }).catch(err => console.error('Email sending failed:', err));

    res.json({
      success: true,
      message: 'Password reset request rejected',
      data: {
        _id: request._id,
        status: request.status,
        adminComments: request.adminComments,
        processedBy: request.processedBy,
        processedAt: request.processedAt
      }
    });
  } catch (error) {
    console.error('Reject password request error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  createOrganizer,
  getAllOrganizers,
  deleteOrganizer,
  getDashboard,
  resetOrganizerPassword,
  getPasswordResetRequests,
  approvePasswordResetRequest,
  rejectPasswordResetRequest
};
