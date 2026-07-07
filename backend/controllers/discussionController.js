// Discussion Controller
const DiscussionMessage = require('../models/DiscussionMessage');
const Event = require('../models/Event');
const Registration = require('../models/Registration');

// @desc    Get all messages for an event
// @route   GET /api/discussions/:eventId
// @access  Private (Registered participants + organizer)
const getEventMessages = async (req, res) => {
  try {
    const { eventId } = req.params;

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check access: must be organizer or registered participant
    if (req.userRole === 'organizer') {
      if (event.organizer.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Unauthorized' });
      }
    } else if (req.userRole === 'participant') {
      const registration = await Registration.findOne({
        event: eventId,
        participant: req.user._id
      });
      if (!registration) {
        return res.status(403).json({ message: 'You must be registered for this event to view discussions' });
      }
    }

    const messages = await DiscussionMessage.find({
      event: eventId,
      isDeleted: false
    }).sort({ isPinned: -1, createdAt: 1 });

    res.status(200).json({
      success: true,
      data: messages || []
    });

  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({ message: 'Failed to fetch messages', error: error.message });
  }
};

// @desc    Post a new message
// @route   POST /api/discussions/:eventId
// @access  Private (Registered participants + organizer)
const postMessage = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { content, messageType } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ message: 'Message content is required' });
    }

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Verify access
    let isOrganizer = false;
    if (req.userRole === 'organizer') {
      // Handle both populated (event.organizer._id) and non-populated (event.organizer) field
      const eventOrganizerId = (event.organizer && event.organizer._id) ? event.organizer._id : event.organizer;
      if (!eventOrganizerId || eventOrganizerId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ message: 'Unauthorized' });
      }
      isOrganizer = true;
    } else if (req.userRole === 'participant') {
      const registration = await Registration.findOne({
        event: eventId,
        participant: req.user._id
      });
      if (!registration) {
        return res.status(403).json({ message: 'You must be registered for this event to post messages' });
      }
    }

    // Only organizers can post announcements
    let finalMessageType = messageType || 'message';
    if (finalMessageType === 'announcement' && !isOrganizer) {
      return res.status(403).json({ message: 'Only organizers can post announcements' });
    }

    const senderName = req.userRole === 'participant'
      ? `${req.user.firstName} ${req.user.lastName}`
      : (req.user.organizerName || req.user.name || 'Unknown');
    const message = await DiscussionMessage.create({
      event: eventId,
      sender: {
        userId: req.user._id,
        userType: req.userRole === 'participant' ? 'Participant' : 'Organizer',
        name: senderName,
        email: req.user.email || req.user.loginEmail
      },
      messageType: finalMessageType,
      content: content.trim()
    });

    res.status(201).json({
      success: true,
      message: 'Message posted successfully',
      data: {
        _id: message._id,
        content: message.content,
        messageType: message.messageType,
        sender: message.sender,
        createdAt: message.createdAt,
        reactions: message.reactions || [],
        replies: message.replies || [],
        isDeleted: message.isDeleted || false,
        isPinned: message.isPinned || false
      }
    });

  } catch (error) {
    console.error('Post message error:', error);
    res.status(500).json({ message: 'Failed to post message', error: error.message });
  }
};

// @desc    Delete a message (organizer only or own message)
// @route   DELETE /api/discussions/:messageId
// @access  Private (Organizer or message owner)
const deleteMessage = async (req, res) => {
  try {
    const { messageId } = req.params;

    const message = await DiscussionMessage.findById(messageId).populate('event');
    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    // Check permission: organizer of event or message sender
    const eventOrganizerId = (message.event.organizer && message.event.organizer._id)
      ? message.event.organizer._id
      : message.event.organizer;
    const isOrganizer = req.userRole === 'organizer' &&
      eventOrganizerId && eventOrganizerId.toString() === req.user._id.toString();
    const isOwner = message.sender.userId.toString() === req.user._id.toString();

    if (!isOrganizer && !isOwner) {
      return res.status(403).json({ message: 'Unauthorized to delete this message' });
    }

    message.isDeleted = true;
    await message.save();

    res.status(200).json({
      success: true,
      message: 'Message deleted successfully',
      data: {
        _id: message._id,
        isDeleted: message.isDeleted
      }
    });

  } catch (error) {
    console.error('Delete message error:', error);
    res.status(500).json({ message: 'Failed to delete message', error: error.message });
  }
};

// @desc    Pin/Unpin a message (organizer only)
// @route   PUT /api/discussions/:messageId/pin
// @access  Private (Organizer)
const togglePinMessage = async (req, res) => {
  try {
    const { messageId } = req.params;

    const message = await DiscussionMessage.findById(messageId).populate('event');
    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    // Only organizer can pin - handle both populated and non-populated organizer field
    const eventOrganizerId = (message.event.organizer && message.event.organizer._id) ? message.event.organizer._id : message.event.organizer;
    if (req.userRole !== 'organizer' ||
      !eventOrganizerId || eventOrganizerId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only organizer can pin messages' });
    }

    message.isPinned = !message.isPinned;
    await message.save();

    res.status(200).json({
      success: true,
      data: {
        _id: message._id,
        isPinned: message.isPinned
      },
      action: message.isPinned ? 'pinned' : 'unpinned'
    });

  } catch (error) {
    console.error('Pin message error:', error);
    res.status(500).json({ message: 'Failed to pin message', error: error.message });
  }
};

// @desc    React to a message
// @route   POST /api/discussions/:messageId/react
// @access  Private
const reactToMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;

    if (!emoji) {
      return res.status(400).json({ message: 'Emoji is required' });
    }

    const message = await DiscussionMessage.findById(messageId);
    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    // Check if user already reacted with this emoji
    const existingReactionIndex = message.reactions.findIndex(
      r => r.userId.toString() === req.user._id.toString() && r.emoji === emoji
    );

    if (existingReactionIndex > -1) {
      // Remove reaction
      message.reactions.splice(existingReactionIndex, 1);
    } else {
      // Add reaction
      message.reactions.push({
        userId: req.user._id,
        emoji,
        timestamp: new Date()
      });
    }

    await message.save();

    res.status(200).json({
      success: true,
      data: {
        _id: message._id,
        reactions: message.reactions || []
      }
    });

  } catch (error) {
    console.error('React to message error:', error);
    res.status(500).json({ message: 'Failed to react to message', error: error.message });
  }
};

// @desc    Reply to a message
// @route   POST /api/discussions/:messageId/reply
// @access  Private
const replyToMessage = async (req, res) => {
  try {
    const { messageId } = req.params;
    const { content } = req.body;

    if (!content || content.trim().length === 0) {
      return res.status(400).json({ message: 'Reply content is required' });
    }

    const message = await DiscussionMessage.findById(messageId);
    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    const replySenderName = req.userRole === 'participant'
      ? `${req.user.firstName} ${req.user.lastName}`
      : (req.user.organizerName || req.user.name || 'Unknown');
    message.replies.push({
      sender: {
        userId: req.user._id,
        userType: req.userRole === 'participant' ? 'Participant' : 'Organizer',
        name: replySenderName
      },
      content: content.trim(),
      timestamp: new Date()
    });

    await message.save();

    res.status(201).json({
      success: true,
      data: {
        _id: message._id,
        replies: message.replies || []
      }
    });

  } catch (error) {
    console.error('Reply to message error:', error);
    res.status(500).json({ message: 'Failed to reply to message', error: error.message });
  }
};

module.exports = {
  getEventMessages,
  postMessage,
  deleteMessage,
  togglePinMessage,
  reactToMessage,
  replyToMessage
};
