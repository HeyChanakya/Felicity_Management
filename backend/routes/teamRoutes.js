// Team Routes
const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  createTeam,
  inviteMember,
  joinTeam,
  getTeamDetails,
  getTeamByInviteCode,
  getMyTeams,
  removeMember,
  deleteTeam
} = require('../controllers/teamController');

// All routes require authentication
router.use(protect);

// Create team (participant only)
router.post('/', authorize('participant'), createTeam);

// Get my teams
router.get('/my-teams', authorize('participant'), getMyTeams);

// Get team by invite code
router.get('/invite/:inviteCode', getTeamByInviteCode);

// Join team with invite code
router.post('/join/:inviteCode', authorize('participant'), joinTeam);

// Team management (requires being team leader)
router.post('/:teamId/invite', authorize('participant'), inviteMember);
router.get('/:teamId', getTeamDetails);
router.delete('/:teamId/members/:participantId', authorize('participant'), removeMember);
router.delete('/:teamId', authorize('participant'), deleteTeam);

module.exports = router;
