// Discussion Routes
const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  getEventMessages,
  postMessage,
  deleteMessage,
  togglePinMessage,
  reactToMessage,
  replyToMessage
} = require('../controllers/discussionController');

// All routes require authentication
router.use(protect);

// Event discussion routes
router.get('/:eventId', getEventMessages);
router.post('/:eventId', postMessage);

// Message actions
router.delete('/:messageId', deleteMessage);
router.put('/:messageId/pin', togglePinMessage);
router.post('/:messageId/react', reactToMessage);
router.post('/:messageId/reply', replyToMessage);

module.exports = router;
