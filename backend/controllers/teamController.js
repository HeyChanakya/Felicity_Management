// Team Controller for Hackathon Team Registration
const Team = require('../models/Team');
const Event = require('../models/Event');
const Registration = require('../models/Registration');
const Participant = require('../models/Participant');
const generateQRCode = require('../utils/qrCodeGenerator');
const sendEmail = require('../utils/sendEmail');
const { v4: uuidv4 } = require('uuid');

// @desc    Create a new team
// @route   POST /api/teams
// @access  Private (Participant)
const createTeam = async (req, res) => {
  try {
    const { eventId, teamName, teamSize } = req.body;

    // Validate event
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    // Check if event is hackathon type
    if (event.eventType !== 'Hackathon') {
      return res.status(400).json({ message: 'Team registration is only for hackathon events' });
    }

    // Check if user already in a team for this event
    const existingTeam = await Team.findOne({
      event: eventId,
      $or: [
        { teamLeader: req.user._id },
        { 'members.participant': req.user._id }
      ]
    });

    if (existingTeam) {
      return res.status(400).json({ message: 'You are already part of a team for this event' });
    }

    // Generate unique invite code
    const generateInviteCode = () => {
      const characters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
      let code = '';
      for (let i = 0; i < 8; i++) {
        code += characters.charAt(Math.floor(Math.random() * characters.length));
      }
      return code;
    };

    // Create team
    const team = await Team.create({
      event: eventId,
      teamName,
      teamLeader: req.user._id,
      teamSize,
      inviteCode: generateInviteCode(),
      members: [{
        participant: req.user._id,
        status: 'accepted',
        invitedAt: new Date(),
        respondedAt: new Date()
      }]
    });

    await team.populate('teamLeader event');

    res.status(201).json({
      success: true,
      message: 'Team created successfully',
      data: {
        _id: team._id,
        teamName: team.teamName,
        teamLeader: team.teamLeader._id,
        teamSize: team.teamSize,
        inviteCode: team.inviteCode,
        status: team.status,
        members: team.members,
        event: team.event,
        inviteLink: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/join-team/${team.inviteCode}`
      }
    });

  } catch (error) {
    console.error('Create Team Error:', error);
    res.status(500).json({ message: 'Failed to create team', error: error.message });
  }
};

// @desc    Invite member to team
// @route   POST /api/teams/:teamId/invite
// @access  Private (Team Leader)
const inviteMember = async (req, res) => {
  try {
    const { teamId } = req.params;
    const { participantEmail } = req.body;

    const team = await Team.findById(teamId).populate('event');
    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    // Verify team leader
    if (team.teamLeader.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only team leader can invite members' });
    }

    // Check if team is full
    if (team.members.length >= team.teamSize) {
      return res.status(400).json({ message: 'Team is already full' });
    }

    // Find participant
    const participant = await Participant.findOne({ email: participantEmail });
    if (!participant) {
      return res.status(404).json({ message: 'Participant not found with this email' });
    }

    // Check if already invited
    const alreadyMember = team.members.some(
      m => m.participant.toString() === participant._id.toString()
    );
    if (alreadyMember) {
      return res.status(400).json({ message: 'Participant already invited' });
    }

    // Check if participant is in another team
    const otherTeam = await Team.findOne({
      event: team.event._id,
      'members.participant': participant._id
    });
    if (otherTeam) {
      return res.status(400).json({ message: 'Participant is already part of another team' });
    }

    // Add member
    team.members.push({
      participant: participant._id,
      status: 'pending',
      invitedAt: new Date()
    });
    await team.save();

    // Send invitation email (non-blocking - don't fail if email fails)
    const inviteLink = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/join-team/${team.inviteCode}`;
    sendEmail({
      to: participant.email,
      subject: `Team Invitation: ${team.teamName}`,
      html: `
        <h2>You've been invited to join a team!</h2>
        <p><strong>Event:</strong> ${team.event.eventName}</p>
        <p><strong>Team Name:</strong> ${team.teamName}</p>
        <p><strong>Team Leader:</strong> ${req.user.firstName} ${req.user.lastName}</p>
        <p><strong>Team Size:</strong> ${team.teamSize}</p>
        <p>Click the link below to accept or reject the invitation:</p>
        <a href="${inviteLink}" style="display: inline-block; padding: 12px 24px; background: #4a90e2; color: white; text-decoration: none; border-radius: 4px;">View Invitation</a>
        <p>Or use invite code: <strong>${team.inviteCode}</strong></p>
      `
    }).catch(err => console.error('Invite email failed (non-blocking):', err.message));

    res.status(200).json({
      success: true,
      message: 'Invitation sent successfully',
      team
    });

  } catch (error) {
    console.error('Invite Error:', error);
    res.status(500).json({ message: 'Failed to send invitation', error: error.message });
  }
};

// @desc    Join team with invite code
// @route   POST /api/teams/join/:inviteCode
// @access  Private (Participant)
const joinTeam = async (req, res) => {
  try {
    const { inviteCode } = req.params;
    const { action } = req.body; // 'accept' or 'reject'

    const team = await Team.findOne({ inviteCode })
      .populate('event teamLeader members.participant');

    if (!team) {
      return res.status(404).json({ message: 'Invalid invite code' });
    }

    // Find member
    const memberIndex = team.members.findIndex(
      m => m.participant._id.toString() === req.user._id.toString()
    );

    if (memberIndex === -1) {
      return res.status(404).json({ message: 'You are not invited to this team' });
    }

    const member = team.members[memberIndex];

    if (member.status !== 'pending') {
      return res.status(400).json({ message: `You have already ${member.status} this invitation` });
    }

    // Update status
    team.members[memberIndex].status = action === 'accept' ? 'accepted' : 'rejected';
    team.members[memberIndex].respondedAt = new Date();

    // Check if team is complete
    const acceptedMembers = team.members.filter(m => m.status === 'accepted');
    if (acceptedMembers.length === team.teamSize) {
      team.status = 'complete';
      await completeTeamRegistration(team);
    }

    await team.save();

    res.status(200).json({
      success: true,
      message: action === 'accept' ? 'Successfully joined team!' : 'Invitation rejected',
      team
    });

  } catch (error) {
    console.error('Join Team Error:', error);
    res.status(500).json({ message: 'Failed to join team', error: error.message });
  }
};

// Helper function to complete team registration
const completeTeamRegistration = async (team) => {
  try {
    const acceptedMembers = team.members.filter(m => m.status === 'accepted');
    const registrations = [];

    // Create registration for each team member
    for (const member of acceptedMembers) {
      const ticketId = `TEAM-${uuidv4().slice(0, 8).toUpperCase()}`;
      const qrCode = await generateQRCode(ticketId);

      const registration = await Registration.create({
        event: team.event,
        participant: member.participant._id || member.participant,
        ticketId,
        qrCode,
        registrationStatus: 'Registered',
        paymentStatus: 'Paid'
      });

      registrations.push(registration._id);

      // Send ticket email (non-blocking - don't fail team registration if email fails)
      const participant = await Participant.findById(member.participant._id || member.participant);
      sendEmail({
        to: participant.email,
        subject: `Team Registration Complete: ${team.teamName}`,
        html: `
          <h2>Your team registration is complete!</h2>
          <p><strong>Team Name:</strong> ${team.teamName}</p>
          <p><strong>Ticket ID:</strong> ${ticketId}</p>
          <p>Your QR code is attached. Please present it at the event venue.</p>
          <img src="${qrCode}" alt="QR Code" style="max-width: 300px;" />
        `
      }).catch(err => console.error('Team ticket email failed (non-blocking):', err.message));
    }

    team.registrations = registrations;
    team.registrationComplete = true;
    team.ticketsGenerated = true;
    team.status = 'registered';
    await team.save();

  } catch (error) {
    console.error('Complete Registration Error:', error);
    throw error;
  }
};

// @desc    Get team details
// @route   GET /api/teams/:teamId
// @access  Private
const getTeamDetails = async (req, res) => {
  try {
    const { teamId } = req.params;

    const team = await Team.findById(teamId)
      .populate('event teamLeader members.participant registrations');

    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    res.status(200).json({
      success: true,
      data: team
    });

  } catch (error) {
    console.error('Get Team Error:', error);
    res.status(500).json({ message: 'Failed to fetch team details', error: error.message });
  }
};

// @desc    Get team by invite code
// @route   GET /api/teams/invite/:inviteCode
// @access  Private
const getTeamByInviteCode = async (req, res) => {
  try {
    const { inviteCode } = req.params;

    const team = await Team.findOne({ inviteCode })
      .populate('event teamLeader members.participant');

    if (!team) {
      return res.status(404).json({ message: 'Invalid invite code' });
    }

    res.status(200).json({
      success: true,
      data: team
    });

  } catch (error) {
    console.error('Get Team Error:', error);
    res.status(500).json({ message: 'Failed to fetch team', error: error.message });
  }
};

// @desc    Get my teams
// @route   GET /api/teams/my-teams
// @access  Private (Participant)
const getMyTeams = async (req, res) => {
  try {
    const teams = await Team.find({
      $or: [
        { teamLeader: req.user._id },
        { 'members.participant': req.user._id }
      ]
    }).populate('event teamLeader members.participant');

    res.status(200).json({
      success: true,
      data: teams || []
    });

  } catch (error) {
    console.error('Get My Teams Error:', error);
    res.status(500).json({ message: 'Failed to fetch teams', error: error.message });
  }
};

// @desc    Remove member from team (leader only)
// @route   DELETE /api/teams/:teamId/members/:participantId
// @access  Private (Team Leader)
const removeMember = async (req, res) => {
  try {
    const { teamId, participantId } = req.params;

    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    // Verify team leader
    if (team.teamLeader.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only team leader can remove members' });
    }

    // Cannot remove self
    if (participantId === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot remove yourself. Delete the team instead.' });
    }

    // Remove member
    team.members = team.members.filter(
      m => m.participant.toString() !== participantId
    );

    await team.save();

    res.status(200).json({
      success: true,
      message: 'Member removed successfully',
      team
    });

  } catch (error) {
    console.error('Remove Member Error:', error);
    res.status(500).json({ message: 'Failed to remove member', error: error.message });
  }
};

// @desc    Delete team (leader only, before completion)
// @route   DELETE /api/teams/:teamId
// @access  Private (Team Leader)
const deleteTeam = async (req, res) => {
  try {
    const { teamId } = req.params;

    const team = await Team.findById(teamId);
    if (!team) {
      return res.status(404).json({ message: 'Team not found' });
    }

    // Verify team leader
    if (team.teamLeader.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only team leader can delete the team' });
    }

    // Cannot delete if registration is complete
    if (team.registrationComplete) {
      return res.status(400).json({ message: 'Cannot delete team after registration is complete' });
    }

    await team.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Team deleted successfully'
    });

  } catch (error) {
    console.error('Delete Team Error:', error);
    res.status(500).json({ message: 'Failed to delete team', error: error.message });
  }
};

module.exports = {
  createTeam,
  inviteMember,
  joinTeam,
  getTeamDetails,
  getTeamByInviteCode,
  getMyTeams,
  removeMember,
  deleteTeam
};
