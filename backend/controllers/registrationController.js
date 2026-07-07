// Registration Controller
const Registration = require('../models/Registration');
const Event = require('../models/Event');
const Participant = require('../models/Participant');
const Organizer = require('../models/Organizer');
const generateQRCode = require('../utils/qrCodeGenerator');
const sendEmail = require('../utils/sendEmail');
const { notifyNewRegistration, notifyMilestone } = require('../utils/discordWebhook');
const { v4: uuidv4 } = require('uuid');

// @desc    Register for event
// @route   POST /api/registrations
// @access  Private (Participant)
const registerForEvent = async (req, res) => {
  try {
    const { eventId, formResponses, merchandisePurchase } = req.body;

    // Validation: eventId is required
    if (!eventId) {
      return res.status(400).json({ message: 'Event ID is required' });
    }

    const event = await Event.findById(eventId).populate('organizer');
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check registration deadline
    if (new Date() > new Date(event.registrationDeadline)) {
      return res.status(400).json({ message: 'Registration deadline has passed' });
    }

    // Check registration limit
    if (event.currentRegistrations >= event.registrationLimit) {
      return res.status(400).json({ message: 'Event is full' });
    }

    // Check if already registered
    const existingReg = await Registration.findOne({
      event: eventId,
      participant: req.user._id
    });

    if (existingReg) {
      return res.status(400).json({ message: 'Already registered for this event' });
    }

    // Merchandise-specific validations
    if (event.eventType === 'Merchandise' && merchandisePurchase) {
      // Check stock availability
      const variant = event.merchandiseDetails.variants.find(
        v => v.size === merchandisePurchase.variant.size &&
          v.color === merchandisePurchase.variant.color
      );

      if (!variant) {
        return res.status(400).json({ message: 'Selected variant not available' });
      }

      if (variant.stock < (merchandisePurchase.quantity || 1)) {
        return res.status(400).json({ message: 'Insufficient stock for selected variant' });
      }

      // Check purchase limit
      const userPurchases = await Registration.countDocuments({
        event: eventId,
        participant: req.user._id
      });

      if (userPurchases >= event.merchandiseDetails.purchaseLimit) {
        return res.status(400).json({
          message: `You have reached the purchase limit of ${event.merchandiseDetails.purchaseLimit} items`
        });
      }

      // Decrement stock
      variant.stock -= merchandisePurchase.quantity || 1;
      event.markModified('merchandiseDetails');
    }

    // Generate ticket ID
    const ticketId = `FELICITY-${Date.now()}-${uuidv4().substring(0, 6).toUpperCase()}`;

    // Generate QR code
    const qrData = {
      ticketId,
      eventName: event.eventName,
      eventType: event.eventType,
      participantName: `${req.user.firstName} ${req.user.lastName}`,
      participantEmail: req.user.email,
      eventDate: event.eventStartDate,
      organizerName: event.organizer.organizerName
    };
    const qrCode = await generateQRCode(qrData);

    // Create registration
    const registration = await Registration.create({
      event: eventId,
      participant: req.user._id,
      ticketId,
      qrCode,
      formResponses: formResponses || {},
      merchandisePurchase: merchandisePurchase || {},
      paymentStatus: event.registrationFee > 0 ? 'Pending' : 'Paid'
    });

    // Update event
    event.currentRegistrations += 1;
    event.participants.push(registration._id);
    await event.save();

    // Update participant
    await Participant.findByIdAndUpdate(req.user._id, {
      $push: { registeredEvents: eventId }
    });

    // Send Discord notification (async, don't wait)
    const organizer = await Organizer.findById(event.organizer);
    if (organizer?.discordWebhook) {
      const participantName = `${req.user.firstName} ${req.user.lastName}`;
      notifyNewRegistration(
        organizer.discordWebhook,
        event.eventName,
        participantName,
        req.user.email
      ).catch(err => console.error('Discord webhook error:', err));

      // Check milestones (50, 100, 200, etc.)
      const milestones = [10, 25, 50, 100, 200, 500];
      if (milestones.includes(event.currentRegistrations)) {
        notifyMilestone(
          organizer.discordWebhook,
          event.eventName,
          `${event.currentRegistrations} registrations`,
          event.currentRegistrations
        ).catch(err => console.error('Discord webhook error:', err));
      }
    }

    // Prepare email content
    const emailSubject = event.eventType === 'Merchandise'
      ? `Purchase Confirmed - ${event.eventName}`
      : `Registration Confirmed - ${event.eventName}`;

    const emailBody = `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
          .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
          .ticket { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
          .qr-code { text-align: center; margin: 20px 0; }
          .qr-code img { max-width: 200px; }
          .details { margin: 15px 0; }
          .details strong { color: #667eea; }
          .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🎉 ${event.eventType === 'Merchandise' ? 'Purchase' : 'Registration'} Successful!</h1>
            <p>Felicity ${new Date().getFullYear()}</p>
          </div>
          <div class="content">
            <p>Dear ${req.user.firstName} ${req.user.lastName},</p>
            <p>Your ${event.eventType === 'Merchandise' ? 'purchase' : 'registration'} for <strong>${event.eventName}</strong> has been confirmed!</p>
            
            <div class="ticket">
              <h2 style="color: #667eea; margin-top: 0;">Your Ticket</h2>
              <div class="qr-code">
                <img src="${qrCode}" alt="QR Code" />
              </div>
              <div class="details">
                <p><strong>Ticket ID:</strong> ${ticketId}</p>
                <p><strong>Event:</strong> ${event.eventName}</p>
                <p><strong>Type:</strong> ${event.eventType}</p>
                <p><strong>Organizer:</strong> ${event.organizer.organizerName}</p>
                <p><strong>Date:</strong> ${new Date(event.eventStartDate).toLocaleString()}</p>
                ${event.eventType === 'Merchandise' && merchandisePurchase ? `
                  <p><strong>Item:</strong> ${event.merchandiseDetails.itemName}</p>
                  <p><strong>Variant:</strong> Size ${merchandisePurchase.variant.size}, Color ${merchandisePurchase.variant.color}</p>
                  <p><strong>Quantity:</strong> ${merchandisePurchase.quantity || 1}</p>
                  <p><strong>Amount:</strong> ₹${event.registrationFee * (merchandisePurchase.quantity || 1)}</p>
                ` : ''}
              </div>
            </div>
            
            <p><strong>Important:</strong></p>
            <ul>
              <li>Save this email for your records</li>
              <li>Show the QR code at the ${event.eventType === 'Merchandise' ? 'collection point' : 'event venue'}</li>
              <li>Carry a valid ID for verification</li>
            </ul>
            
            <p>Looking forward to seeing you!</p>
          </div>
          <div class="footer">
            <p>This is an automated email. Please do not reply.</p>
            <p>For queries, contact: ${event.organizer.contactEmail}</p>
          </div>
        </div>
      </body>
      </html>
    `;

    // Send confirmation email
    try {
      await sendEmail({
        email: req.user.email,
        subject: emailSubject,
        message: emailBody
      });
    } catch (emailError) {
      console.error('Email send error:', emailError);
      // Don't fail registration if email fails
    }

    const populatedRegistration = await Registration.findById(registration._id)
      .populate('event')
      .populate('participant', 'firstName lastName email');

    res.status(201).json({
      message: `${event.eventType === 'Merchandise' ? 'Purchase' : 'Registration'} successful! Check your email for the ticket.`,
      registration: populatedRegistration,
      ticketId: populatedRegistration.ticketId,
      qrCode: populatedRegistration.qrCode
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Server error during registration' });
  }
};

// @desc    Get user registrations
// @route   GET /api/registrations
// @access  Private (Participant)
const getMyRegistrations = async (req, res) => {
  try {
    const registrations = await Registration.find({ participant: req.user._id })
      .populate({
        path: 'event',
        populate: { path: 'organizer', select: 'organizerName' }
      })
      .sort({ createdAt: -1 });

    res.json(registrations);
  } catch (error) {
    console.error('Get registrations error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Get event participants (for organizer)
// @route   GET /api/registrations/event/:eventId
// @access  Private (Organizer)
const getEventParticipants = async (req, res) => {
  try {
    const event = await Event.findById(req.params.eventId);

    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    if (event.organizer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const registrations = await Registration.find({ event: req.params.eventId })
      .populate('participant', 'firstName lastName email collegeName contactNumber')
      .sort({ createdAt: -1 });

    res.json(registrations);
  } catch (error) {
    console.error('Get event participants error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// @desc    Cancel registration
// @route   DELETE /api/registrations/:id
// @access  Private (Participant)
const cancelRegistration = async (req, res) => {
  try {
    const registration = await Registration.findById(req.params.id)
      .populate('event')
      .populate('participant', 'firstName lastName email');

    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }

    if (registration.participant._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    // Check if already cancelled
    if (registration.registrationStatus === 'Cancelled') {
      return res.status(400).json({ message: 'Registration is already cancelled' });
    }

    const event = registration.event;
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check if event has already started
    const eventStartDate = new Date(event.eventStartDate);
    const now = new Date();
    if (eventStartDate <= now) {
      return res.status(400).json({ 
        message: 'Cannot cancel registration for an event that has already started' 
      });
    }

    // Update event registration count
    event.currentRegistrations = Math.max(0, event.currentRegistrations - 1);
    await event.save();

    // Update registration status
    registration.registrationStatus = 'Cancelled';
    await registration.save();

    // Send cancellation email
    try {
      const emailSubject = `Registration Cancelled - ${event.eventName}`;
      const emailBody = `
        <!DOCTYPE html>
        <html>
        <head>
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
            .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
            .details { margin: 15px 0; }
            .details strong { color: #667eea; }
            .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>📝 Registration Cancelled</h1>
              <p>Felicity ${new Date().getFullYear()}</p>
            </div>
            <div class="content">
              <p>Dear ${registration.participant.firstName} ${registration.participant.lastName},</p>
              <p>Your registration for <strong>${event.eventName}</strong> has been cancelled.</p>
              
              <div class="details">
                <p><strong>Event:</strong> ${event.eventName}</p>
                <p><strong>Organizer:</strong> ${event.organizer?.organizerName || 'N/A'}</p>
                <p><strong>Ticket ID:</strong> ${registration.ticketId}</p>
                <p><strong>Cancellation Date:</strong> ${new Date().toLocaleString()}</p>
                <p><strong>Refund Status:</strong> ${event.registrationFee > 0 ? 'Refund will be processed within 5-7 business days' : 'No refund required (free event)'}</p>
              </div>
              
              <p>If this was a mistake or you have any questions, please contact the event organizer.</p>
            </div>
            <div class="footer">
              <p>This is an automated email. Please do not reply.</p>
              <p>For queries, contact: ${event.organizer?.contactEmail || 'N/A'}</p>
            </div>
          </div>
        </body>
        </html>
      `;

      await sendEmail({
        email: registration.participant.email,
        subject: emailSubject,
        message: emailBody
      });
    } catch (emailError) {
      console.error('Cancellation email error:', emailError);
      // Don't fail cancellation if email fails
    }

    res.json({ 
      message: 'Registration cancelled successfully',
      registration: registration
    });
  } catch (error) {
    console.error('Cancel registration error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

module.exports = {
  registerForEvent,
  getMyRegistrations,
  getEventParticipants,
  cancelRegistration
};
