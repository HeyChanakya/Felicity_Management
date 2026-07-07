// Attendance Controller - QR Scanner & Attendance Tracking
const Registration = require('../models/Registration');
const Event = require('../models/Event');
const Participant = require('../models/Participant');

// @desc    Scan QR code and mark attendance
// @route   POST /api/attendance/scan
// @access  Private (Organizer)
const scanQRCode = async (req, res) => {
  try {
    const { ticketId, eventId } = req.body;

    // Find the registration
    const registration = await Registration.findOne({
      ticketId,
      event: eventId
    }).populate('participant').populate({
      path: 'event',
      populate: {
        path: 'organizer'
      }
    });

    if (!registration) {
      return res.status(404).json({
        success: false,
        message: 'Invalid ticket or event mismatch'
      });
    }

    // Verify the organizer owns this event
    const eventOrganizerId = registration.event.organizer?._id || registration.event.organizer;
    if (eventOrganizerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Unauthorized: This ticket belongs to another organizer\'s event'
      });
    }

    // Check if already scanned
    if (registration.attendance.marked) {
      return res.status(400).json({
        success: false,
        message: 'Attendance has already been marked for this ticket',
        previousScan: {
          timestamp: registration.attendance.timestamp,
          participantName: registration.participant.firstName + ' ' + registration.participant.lastName,
          ticketId: registration.ticketId
        }
      });
    }

    // Mark attendance
    registration.attendance.marked = true;
    registration.attendance.timestamp = new Date();
    registration.attendance.method = 'qr-scan';
    await registration.save();

    res.status(200).json({
      success: true,
      message: 'Attendance marked successfully',
      data: {
        _id: registration._id,
        ticketId: registration.ticketId,
        participantName: registration.participant.firstName + ' ' + registration.participant.lastName,
        participantEmail: registration.participant.email,
        eventName: registration.event.eventName,
        attendance: {
          marked: registration.attendance.marked,
          timestamp: registration.attendance.timestamp,
          method: registration.attendance.method
        }
      }
    });

  } catch (error) {
    console.error('QR Scan Error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to process QR scan',
      error: error.message
    });
  }
};

// @desc    Manual attendance override with reason
// @route   POST /api/attendance/manual-override
// @access  Private (Organizer)
const manualOverride = async (req, res) => {
  try {
    const { eventId, ticketId, reason } = req.body;

    if (!reason || reason.trim().length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a detailed reason (minimum 10 characters)'
      });
    }

    const registration = await Registration.findOne({ ticketId, event: eventId })
      .populate('participant event');

    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }

    // Verify ownership
    const eventOrganizerId1 = registration.event.organizer?._id || registration.event.organizer;
    if (eventOrganizerId1.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    // Create audit log entry
    if (!registration.attendanceAuditLog) {
      registration.attendanceAuditLog = [];
    }

    const auditEntry = {
      action: 'mark',
      timestamp: new Date(),
      reason: reason.trim(),
      performedBy: req.user.organizerName || req.user.name,
      previousState: registration.attendance.marked
    };

    registration.attendanceAuditLog.push(auditEntry);

    // Update attendance - always mark
    registration.attendance.marked = true;
    registration.attendance.timestamp = new Date();
    registration.attendance.method = 'manual';

    await registration.save();

    res.status(200).json({
      success: true,
      message: 'Attendance marked manually',
      data: {
        _id: registration._id,
        ticketId: registration.ticketId,
        attendance: registration.attendance,
        attendanceAuditLog: registration.attendanceAuditLog
      }
    });

  } catch (error) {
    console.error('Manual Override Error:', error);
    res.status(500).json({ message: 'Failed to perform manual override', error: error.message });
  }
};

// @desc    Get live attendance dashboard for an event
// @route   GET /api/attendance/dashboard/:eventId
// @access  Private (Organizer)
const getAttendanceDashboard = async (req, res) => {
  try {
    const { eventId } = req.params;

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Verify ownership
    const eventOrganizerId2 = event.organizer?._id || event.organizer;
    if (eventOrganizerId2.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    // Get all registrations for this event
    const registrations = await Registration.find({ event: eventId })
      .populate('participant', 'firstName lastName email participantId contactNumber')
      .sort('createdAt');

    const scanned = registrations.filter(r => r.attendance.marked);
    const notScanned = registrations.filter(r => !r.attendance.marked);

    res.status(200).json({
      success: true,
      data: {
        totalRegistered: registrations.length,
        present: scanned.length,
        absent: notScanned.length,
        attendancePercentage: registrations.length > 0
          ? parseFloat(((scanned.length / registrations.length) * 100).toFixed(2))
          : 0,
        recentScans: scanned.slice(-10).reverse().map(r => ({
          participantName: r.participant.firstName + ' ' + r.participant.lastName,
          participantEmail: r.participant.email,
          ticketId: r.ticketId,
          timestamp: r.attendance.timestamp
        })),
        stats: {
          total: registrations.length,
          scanned: scanned.length,
          notScanned: notScanned.length
        }
      }
    });

  } catch (error) {
    console.error('Dashboard Error:', error);
    res.status(500).json({ message: 'Failed to fetch attendance dashboard', error: error.message });
  }
};

// @desc    Export attendance report as CSV
// @route   GET /api/attendance/export/:eventId
// @access  Private (Organizer)
const exportAttendanceCSV = async (req, res) => {
  try {
    const { eventId } = req.params;

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Verify ownership
    const eventOrganizerId3 = event.organizer?._id || event.organizer;
    if (eventOrganizerId3.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    const registrations = await Registration.find({ event: eventId })
      .populate('participant', 'firstName lastName email participantId contactNumber')
      .sort('attendance.timestamp');

    // Generate CSV
    const headers = [
      'Ticket ID',
      'Participant Name',
      'Email',
      'Participant ID',
      'Contact Number',
      'Attendance Status',
      'Scan Timestamp',
      'Registration Date'
    ];

    const rows = registrations.map(r => [
      r.ticketId,
      r.participant.firstName + ' ' + r.participant.lastName,
      r.participant.email,
      r.participant.participantId || 'N/A',
      r.participant.contactNumber || 'N/A',
      r.attendance.marked ? 'Present' : 'Absent',
      r.attendance.marked && r.attendance.timestamp
        ? new Date(r.attendance.timestamp).toLocaleString()
        : 'N/A',
      new Date(r.createdAt).toLocaleString()
    ]);

    const csv = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="attendance_${event.eventName.replace(/\s+/g, '_')}_${Date.now()}.csv"`);
    res.status(200).send(csv);

  } catch (error) {
    console.error('Export Error:', error);
    res.status(500).json({ message: 'Failed to export attendance', error: error.message });
  }
};

// @desc    Get attendance statistics for all events (organizer overview)
// @route   GET /api/attendance/stats
// @access  Private (Organizer)
const getAttendanceStats = async (req, res) => {
  try {
    const events = await Event.find({ organizer: req.user._id });
    const eventIds = events.map(e => e._id);

    const statsPromises = eventIds.map(async (eventId) => {
      const registrations = await Registration.find({ event: eventId });
      const attended = registrations.filter(r => r.attendance.marked).length;
      const event = events.find(e => e._id.toString() === eventId.toString());

      return {
        eventId: eventId,
        eventName: event.eventName,
        totalRegistrations: registrations.length,
        attended: attended,
        notAttended: registrations.length - attended,
        attendanceRate: registrations.length > 0
          ? ((attended / registrations.length) * 100).toFixed(2)
          : 0
      };
    });

    const stats = await Promise.all(statsPromises);

    res.status(200).json({
      success: true,
      stats
    });

  } catch (error) {
    console.error('Stats Error:', error);
    res.status(500).json({ message: 'Failed to fetch attendance stats', error: error.message });
  }
};

module.exports = {
  scanQRCode,
  manualOverride,
  getAttendanceDashboard,
  exportAttendanceCSV,
  getAttendanceStats
};
