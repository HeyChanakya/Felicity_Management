// Discussion Message Model
const mongoose = require('mongoose');

const discussionMessageSchema = new mongoose.Schema({
  event: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Event',
    required: true
  },
  sender: {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: 'sender.userType',
      required: true
    },
    userType: {
      type: String,
      enum: ['Participant', 'Organizer'],
      required: true
    },
    name: String,
    email: String
  },
  messageType: {
    type: String,
    enum: ['message', 'announcement', 'question'],
    default: 'message'
  },
  content: {
    type: String,
    required: true,
    trim: true
  },
  isPinned: {
    type: Boolean,
    default: false
  },
  isDeleted: {
    type: Boolean,
    default: false
  },
  reactions: [{
    userId: mongoose.Schema.Types.ObjectId,
    emoji: String,
    timestamp: {
      type: Date,
      default: Date.now
    }
  }],
  replies: [{
    sender: {
      userId: mongoose.Schema.Types.ObjectId,
      userType: String,
      name: String
    },
    content: String,
    timestamp: {
      type: Date,
      default: Date.now
    }
  }]
}, {
  timestamps: true
});

// Index for efficient queries
discussionMessageSchema.index({ event: 1, createdAt: -1 });
discussionMessageSchema.index({ event: 1, isPinned: -1, createdAt: -1 });

module.exports = mongoose.model('DiscussionMessage', discussionMessageSchema);
