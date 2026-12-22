const express = require('express');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { registerBodySchema, loginBodySchema } = require('../validators/authValidator');

const router = express.Router();

router.post('/register', validate({ body: registerBodySchema }), authController.register);
router.post('/login', validate({ body: loginBodySchema }), authController.login);
router.post('/logout', authController.logout);
router.get('/me', authenticate, authController.me);

module.exports = router;
