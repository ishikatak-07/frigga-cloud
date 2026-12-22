const express = require('express');
const aiController = require('../controllers/aiController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { aiChatBodySchema } = require('../validators/aiValidator');

const router = express.Router();

router.use(authenticate);
router.post('/chat', validate({ body: aiChatBodySchema }), aiController.chat);

module.exports = router;
