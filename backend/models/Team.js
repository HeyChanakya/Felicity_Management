// Team Model for Hackathon Team Registration
const mongoose = require('mongoose');

const teamSchema = new mongoose.Schema({
  event: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Event',
    required: true
  },
  teamName: {
    type: String,
    required: true,
    trim: true
  },
  teamLeader: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Participant',
    required: true
  },
  teamSize: {
    type: Number,
    required: true,
    min: 2,
    max: 10
  },
  inviteCode: {
    type: String,
    required: true,
    unique: true
  },
  joinPassword: {
    type: String,
    default: ''
  },
  members: [{
    participant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Participant'
    },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'rejected'],
      default: 'pending'
    },
    invitedAt: {
      type: Date,
      default: Date.now
    },
    respondedAt: Date
  }],
  status: {
    type: String,
    enum: ['forming', 'complete', 'registered'],
    default: 'forming'
  },
  registrationComplete: {
    type: Boolean,
    default: false
  },
  ticketsGenerated: {
    type: Boolean,
    default: false
  },
  registrations: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Registration'
  }]
}, {
  timestamps: true
});

// Note: inviteCode is set by the controller at creation time (no pre-save hook needed)

module.exports = mongoose.model('Team', teamSchema);
