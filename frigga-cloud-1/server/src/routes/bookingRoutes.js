const express = require('express');
const bookingController = require('../controllers/bookingController');
const { authenticate } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParamSchema } = require('../validators/commonValidator');
const {
  createBookingBodySchema,
  rescheduleBookingBodySchema,
  listBookingsQuerySchema,
} = require('../validators/bookingValidator');

const router = express.Router();

router.use(authenticate);

router.post('/', validate({ body: createBookingBodySchema }), bookingController.createBooking);
router.get('/', validate({ query: listBookingsQuerySchema }), bookingController.listBookings);
router.get('/:id', validate({ params: idParamSchema }), bookingController.getBooking);
router.get('/:id/history', validate({ params: idParamSchema }), bookingController.getBookingHistory);
router.patch('/:id/cancel', validate({ params: idParamSchema }), bookingController.cancelBooking);
router.patch(
  '/:id/reschedule',
  validate({ params: idParamSchema, body: rescheduleBookingBodySchema }),
  bookingController.rescheduleBooking
);

module.exports = router;
