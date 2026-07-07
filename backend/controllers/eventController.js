// Event Controller
const Event = require('../models/Event');
const Organizer = require('../models/Organizer');
const Registration = require('../models/Registration');
const { notifyEventPublished, notifyEventCompleted } = require('../utils/discordWebhook');

// @desc    Create new event
// @route   POST /api/events
// @access  Private (Organizer)
const createEvent = async (req, res) => {
  try {
    const {
      eventName,
      eventDescription,
      eventType,
      registrationDeadline,
      eventStartDate,
      eventEndDate,
      eligibility,
      registrationLimit,
      registrationFee
    } = req.body;

    // Validation: Required fields
    if (!eventName || !eventDescription || !eventType || !registrationDeadline ||
      !eventStartDate || !eventEndDate || !eligibility || registrationLimit === undefined) {
      return res.status(400).json({ message: 'Please provide all required fields' });
    }

    // Validation: Event type
    const validEventTypes = ['Normal', 'Merchandise', 'Hackathon'];
    if (!validEventTypes.includes(eventType)) {
      return res.status(400).json({ message: 'Invalid event type. Must be Normal, Merchandise, or Hackathon' });
    }

    // Validation: Registration limit must be positive
    if (registrationLimit <= 0) {
      return res.status(400).json({ message: 'Registration limit must be greater than 0' });
    }

    // Validation: Registration fee must be non-negative
    if (registrationFee !== undefined && registrationFee < 0) {
      return res.status(400).json({ message: 'Registration fee cannot be negative' });
    }

    // Validation: Date logic
    const now = new Date();
    const deadline = new Date(registrationDeadline);
    const startDate = new Date(eventStartDate);
    const endDate = new Date(eventEndDate);

    // Check if dates are valid
    if (isNaN(deadline.getTime()) || isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return res.status(400).json({ message: 'Invalid date format' });
    }

    // Registration deadline must be in the future
    if (deadline <= now) {
      return res.status(400).json({ message: 'Registration deadline must be in the future' });
    }

    // Event start date must be in the future
    if (startDate <= now) {
      return res.status(400).json({ message: 'Event start date must be in the future' });
    }

    // Registration deadline must be before event start
    if (deadline >= startDate) {
      return res.status(400).json({ message: 'Registration deadline must be before event start date' });
    }

    // Event end date must be after start date
    if (endDate <= startDate) {
      return res.status(400).json({ message: 'Event end date must be after event start date' });
    }

    // Validation: String lengths
    if (eventName.trim().length === 0) {
      return res.status(400).json({ message: 'Event name cannot be empty' });
    }

    if (eventName.length > 200) {
      return res.status(400).json({ message: 'Event name is too long (max 200 characters)' });
    }

    if (eventDescription.length > 10000) {
      return res.status(400).json({ message: 'Event description is too long (max 10000 characters)' });
    }

    const eventData = {
      ...req.body,
      organizer: req.user._id,
      status: 'Draft'
    };

    const event = await Event.create(eventData);

    // Add event to organizer's events array
    await Organizer.findByIdAndUpdate(req.user._id, {
      $push: { events: event._id }
    });

    res.status(201).json(event);
  } catch (error) {
    console.error('Create event error:', error);
    res.status(500).json({ message: 'Server error creating event' });
  }
};

// @desc    Get all events (with filters)
// @route   GET /api/events
// @access  Public
const getAllEvents = async (req, res) => {
  try {
    const { search, eventType, eligibility, startDate, endDate, followedClubs, organizerId } = req.query;

    let query = { status: 'Published' };

    // Enhanced search by name, description, or organizer with fuzzy matching
    if (search) {
      // Create a fuzzy regex pattern by splitting search term into characters
      const searchTerm = search.trim();
      const fuzzyPattern = searchTerm.split('').map(char => 
        char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')  // Escape special regex chars
      ).join('.*');  // Allow any characters between
      
      const organizers = await Organizer.find({
        $or: [
          { organizerName: { $regex: searchTerm, $options: 'i' } },
          { organizerName: { $regex: fuzzyPattern, $options: 'i' } }
        ]
      }).select('_id');

      query.$or = [
        { eventName: { $regex: searchTerm, $options: 'i' } },
        { eventName: { $regex: fuzzyPattern, $options: 'i' } },
        { eventDescription: { $regex: searchTerm, $options: 'i' } },
        { organizer: { $in: organizers.map(o => o._id) } }
      ];
    }

    // Filter by event type
    if (eventType) {
      query.eventType = eventType;
    }

    // Filter by eligibility
    if (eligibility) {
      query.eligibility = { $regex: eligibility, $options: 'i' };
    }

    // Filter by date range
    if (startDate || endDate) {
      const dateConditions = [];
      
      if (startDate && endDate) {
        // Events that occur within the date range
        // Event overlaps if: event starts before range ends AND event ends after range starts
        dateConditions.push({
          eventStartDate: { $lte: new Date(endDate) },
          eventEndDate: { $gte: new Date(startDate) }
        });
      } else if (startDate) {
        // Events that end on or after the start date
        dateConditions.push({
          eventEndDate: { $gte: new Date(startDate) }
        });
      } else if (endDate) {
        // Events that start on or before the end date
        dateConditions.push({
          eventStartDate: { $lte: new Date(endDate) }
        });
      }
      
      if (dateConditions.length > 0) {
        query.$and = query.$and || [];
        query.$and.push(...dateConditions);
      }
    }

    // Filter by followed clubs
    if (followedClubs) {
      const clubIds = followedClubs.split(',');
      query.organizer = { $in: clubIds };
    }

    // Filter by specific organizer
    if (organizerId) {
      query.organizer = organizerId;
    }

    const events = await Event.find(query)
      .populate('organizer', 'organizerName category')
      .sort({ createdAt: -1 });

    res.json(events);
  } catch (error) {
    console.error('Get events error:', error);
    res.status(500).json({ message: 'Server error fetching events' });
  }
};

// @desc    Get event by ID
// @route   GET /api/events/:id
// @access  Public
const getEventById = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id)
      .populate('organizer', 'organizerName category contactEmail');

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    res.json(event);
  } catch (error) {
    console.error('Get event error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Update event
// @route   PUT /api/events/:id
// @access  Private (Organizer)
const updateEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check if organizer owns this event
    if (event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized to update this event' });
    }

    // Editing rules based on status
    const oldStatus = event.status;

    if (event.status === 'Draft') {
      // Allow all edits for drafts
      Object.assign(event, req.body);
    } else if (event.status === 'Published') {
      // Allow limited edits
      const allowedUpdates = ['eventDescription', 'registrationDeadline', 'registrationLimit', 'venue'];
      allowedUpdates.forEach(field => {
        if (req.body[field] !== undefined) event[field] = req.body[field];
      });
      if (req.body.status === 'Closed') event.status = 'Closed';
    } else if (event.status === 'Ongoing' || event.status === 'Completed') {
      // Only allow status change
      if (req.body.status) event.status = req.body.status;
    }

    await event.save();

    // Send Discord notifications for status changes
    const organizer = await Organizer.findById(req.user._id);
    if (organizer?.discordWebhook) {
      // Notify when Draft -> Published
      if (oldStatus === 'Draft' && event.status === 'Published') {
        notifyEventPublished(
          organizer.discordWebhook,
          event.eventName,
          new Date(event.registrationDeadline).toLocaleDateString(),
          new Date(event.eventStartDate).toLocaleDateString()
        ).catch(err => console.error('Discord webhook error:', err));
      }

      // Notify when Ongoing -> Completed
      if (oldStatus === 'Ongoing' && event.status === 'Completed') {
        const registrations = await Registration.countDocuments({
          event: event._id,
          paymentStatus: 'Paid'
        });
        const totalRevenue = registrations * (event.registrationFee || 0);

        notifyEventCompleted(
          organizer.discordWebhook,
          event.eventName,
          registrations,
          totalRevenue
        ).catch(err => console.error('Discord webhook error:', err));
      }
    }

    res.json(event);
  } catch (error) {
    console.error('Update event error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Delete event
// @route   DELETE /api/events/:id
// @access  Private (Organizer)
const deleteEvent = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    if (event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Only allow deletion if no registrations
    if (event.currentRegistrations > 0) {
      return res.status(400).json({ message: 'Cannot delete event with registrations' });
    }

    await event.deleteOne();
    res.json({ message: 'Event deleted successfully' });
  } catch (error) {
    console.error('Delete event error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get trending events
// @route   GET /api/events/trending
// @access  Public
const getTrendingEvents = async (req, res) => {
  try {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const events = await Event.find({
      status: 'Published',
      createdAt: { $gte: oneDayAgo }
    })
      .populate('organizer', 'organizerName')
      .sort({ currentRegistrations: -1 })
      .limit(5);

    res.json(events);
  } catch (error) {
    console.error('Get trending events error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get event analytics
// @route   GET /api/events/:id/analytics
// @access  Private (Organizer)
const getEventAnalytics = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Verify organizer owns this event
    if (event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const registrations = await Registration.find({
      event: req.params.id,
      paymentStatus: 'Paid'
    });

    // Calculate analytics
    const totalRegistrations = registrations.length;
    const totalRevenue = totalRegistrations * (event.registrationFee || 0);

    // Merchandise sales
    let totalSales = 0;
    if (event.eventType === 'Merchandise') {
      totalSales = registrations
        .filter(r => r.merchandisePurchase)
        .reduce((sum, r) => sum + (r.merchandisePurchase.quantity || 0), 0);
    }

    // Attendance (for completed events)
    const attended = registrations.filter(r => r.attendance && r.attendance.marked).length;
    const attendanceRate = totalRegistrations > 0
      ? Math.round((attended / totalRegistrations) * 100)
      : 0;

    // Team completion (for team events)
    let teamCompletion = 0;
    if (event.teamSize) {
      const teamsWithMinMembers = registrations.filter(r =>
        r.teamMembers && r.teamMembers.length >= event.teamSize.min
      ).length;
      teamCompletion = totalRegistrations > 0
        ? Math.round((teamsWithMinMembers / totalRegistrations) * 100)
        : 0;
    }

    // Registration timeline (use createdAt which is the Mongoose timestamp)
    const registrationTimeline = {};
    registrations.forEach(reg => {
      const date = new Date(reg.createdAt).toISOString().split('T')[0];
      registrationTimeline[date] = (registrationTimeline[date] || 0) + 1;
    });

    const timeline = Object.entries(registrationTimeline)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => new Date(a.date) - new Date(b.date));

    res.json({
      registrationCount: totalRegistrations,  // alias for clarity
      totalRegistrations,
      revenue: totalRevenue,                  // alias for clarity
      totalRevenue,
      totalSales,
      attendance: attended,
      attendanceRate,
      teamCompletion,
      registrationTimeline: timeline
    });
  } catch (error) {
    console.error('Get event analytics error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get event participants
// @route   GET /api/events/:id/participants
// @access  Private (Organizer)
const getEventParticipants = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Verify organizer owns this event
    if (event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const registrations = await Registration.find({ event: req.params.id })
      .populate('participant', 'firstName lastName email collegeName participantType contactNumber');

    res.json(registrations);
  } catch (error) {
    console.error('Get event participants error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Export participants as CSV
// @route   GET /api/events/:id/participants/export
// @access  Private (Organizer)
const exportParticipantsCSV = async (req, res) => {
  try {
    const event = await Event.findById(req.params.id);

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Verify organizer owns this event
    if (event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const registrations = await Registration.find({ event: req.params.id })
      .populate('participant', 'firstName lastName email collegeName participantType contactNumber');

    // Create CSV
    let csv = 'Name,Email,College,Type,Contact,Payment Status,Registration Date,Attendance\n';

    registrations.forEach(reg => {
      const p = reg.participant;
      csv += `"${p.firstName} ${p.lastName}","${p.email}","${p.collegeName || 'N/A'}","${p.participantType}","${p.contactNumber || 'N/A'}","${reg.paymentStatus}","${new Date(reg.createdAt).toLocaleDateString()}","${reg.attendance && reg.attendance.marked ? 'Present' : 'Absent'}"\n`;
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${event.eventName}_participants.csv"`);
    res.send(csv);
  } catch (error) {
    console.error('Export participants CSV error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Download event as calendar file (.ics)
// @route   GET /api/events/:id/calendar/download
// @access  Private (Participant - must be registered)
const downloadEventCalendar = async (req, res) => {
  try {
    const { generateICSFile } = require('../utils/calendarIntegration');
    const event = await Event.findById(req.params.id).populate('organizer');

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check if user is registered (for participants)
    if (req.user.role === 'participant') {
      const registration = await Registration.findOne({
        event: req.params.id,
        participant: req.user._id
      });
      if (!registration) {
        return res.status(403).json({ message: 'You must be registered for this event to download calendar file' });
      }
    }

    const icsContent = generateICSFile(event);
    if (!icsContent) {
      return res.status(500).json({ message: 'Failed to generate calendar file' });
    }

    res.setHeader('Content-Type', 'text/calendar');
    res.setHeader('Content-Disposition', `attachment; filename="${event.eventName.replace(/\s+/g, '_')}.ics"`);
    res.status(200).send(icsContent);

  } catch (error) {
    console.error('Download calendar error:', error);
    res.status(500).json({ message: 'Failed to download calendar file', error: error.message });
  }
};

// @desc    Get calendar integration links for an event
// @route   GET /api/events/:id/calendar/links
// @access  Private (Participant - must be registered)
const getCalendarLinks = async (req, res) => {
  try {
    const {
      generateGoogleCalendarLink,
      generateOutlookCalendarLink
    } = require('../utils/calendarIntegration');

    const event = await Event.findById(req.params.id).populate('organizer');

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check if user is registered (for participants)
    if (req.user.role === 'participant') {
      const registration = await Registration.findOne({
        event: req.params.id,
        participant: req.user._id
      });
      if (!registration) {
        return res.status(403).json({ message: 'You must be registered for this event to get calendar links' });
      }
    }

    const googleLink = generateGoogleCalendarLink(event);
    const outlookLink = generateOutlookCalendarLink(event);

    res.status(200).json({
      success: true,
      data: {
        googleCalendar: googleLink,
        outlookCalendar: outlookLink,
        downloadLink: `${process.env.BACKEND_URL || 'http://localhost:5000'}/api/events/${event._id}/calendar/download`,
        eventTitle: event.eventName,
        eventStartDate: event.eventStartDate,
        eventEndDate: event.eventEndDate
      }
    });

  } catch (error) {
    console.error('Get calendar links error:', error);
    res.status(500).json({ message: 'Failed to get calendar links', error: error.message });
  }
};

// @desc    Batch export multiple events to calendar
// @route   POST /api/events/calendar/batch-export
// @access  Private (Participant)
const batchExportCalendar = async (req, res) => {
  try {
    const { eventIds } = req.body;
    const { generateICSFile } = require('../utils/calendarIntegration');

    if (!eventIds || !Array.isArray(eventIds) || eventIds.length === 0) {
      return res.status(400).json({ message: 'Please provide event IDs to export' });
    }

    // Find all events and verify registration
    const events = await Event.find({ _id: { $in: eventIds } }).populate('organizer');

    // For participants, verify they're registered for all events
    if (req.user.role === 'participant') {
      const registrations = await Registration.find({
        event: { $in: eventIds },
        participant: req.user._id
      });

      if (registrations.length !== eventIds.length) {
        return res.status(403).json({ message: 'You must be registered for all events to export' });
      }
    }

    // Generate combined ICS content
    let combinedICS = '';
    for (const event of events) {
      const icsContent = generateICSFile(event);
      if (icsContent) {
        // Remove BEGIN:VCALENDAR and END:VCALENDAR wrappers except for first and last
        if (combinedICS === '') {
          combinedICS = icsContent;
        } else {
          const eventLines = icsContent.split('\n').slice(2, -2).join('\n');
          combinedICS = combinedICS.replace('END:VCALENDAR', eventLines + '\nEND:VCALENDAR');
        }
      }
    }

    res.setHeader('Content-Type', 'text/calendar');
    res.setHeader('Content-Disposition', `attachment; filename="my_events_${Date.now()}.ics"`);
    res.status(200).send(combinedICS);

  } catch (error) {
    console.error('Batch export error:', error);
    res.status(500).json({ message: 'Failed to export events', error: error.message });
  }
};

module.exports = {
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
};
