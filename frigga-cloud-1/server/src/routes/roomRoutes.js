const express = require('express');
const roomController = require('../controllers/roomController');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParamSchema } = require('../validators/commonValidator');
const {
  createRoomBodySchema,
  updateRoomBodySchema,
  listRoomsQuerySchema,
  availabilityQuerySchema,
} = require('../validators/roomValidator');

const router = express.Router();

router.get('/', authenticate, validate({ query: listRoomsQuerySchema }), roomController.listRooms);
router.get(
  '/:id',
  authenticate,
  validate({ params: idParamSchema }),
  roomController.getRoom
);
router.get(
  '/:id/availability',
  authenticate,
  validate({ params: idParamSchema, query: availabilityQuerySchema }),
  roomController.getAvailability
);

router.post(
  '/',
  authenticate,
  authorize('admin'),
  validate({ body: createRoomBodySchema }),
  roomController.createRoom
);
router.patch(
  '/:id',
  authenticate,
  authorize('admin'),
  validate({ params: idParamSchema, body: updateRoomBodySchema }),
  roomController.updateRoom
);
router.delete(
  '/:id',
  authenticate,
  authorize('admin'),
  validate({ params: idParamSchema }),
  roomController.deleteRoom
);

module.exports = router;
