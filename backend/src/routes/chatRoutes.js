const express = require('express');
const router = express.Router();
const { askQuestion, getChatSessions, getChatSessionById } = require('../controllers/chatController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.post('/ask', askQuestion);
router.get('/sessions', getChatSessions);
router.get('/sessions/:id', getChatSessionById);

module.exports = router;