const Booking = require('../models/Booking');
const BookingEvent = require('../models/BookingEvent');
const Room = require('../models/Room');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { parseUtcIso, buildBookingSlots } = require('../utils/slots');
const { runInTransaction } = require('../utils/transaction');
const { sendBookingConfirmation } = require('../utils/mailer');

function validateBookingRange(startTime, endTime) {
  const start = parseUtcIso(startTime);
  const end = parseUtcIso(endTime);

  if (end.getTime() <= start.getTime()) {
    throw new AppError('endTime must be after startTime', 400);
  }
  if (start.getTime() <= Date.now()) {
    throw new AppError('startTime must be in the future (UTC)', 400);
  }

  const slots = buildBookingSlots(start, end);
  if (!slots || slots.length === 0) {
    throw new AppError('Booking times must align to 30-minute UTC boundaries', 400);
  }

  return { start, end, slots };
}

const createBooking = asyncHandler(async (req, res) => {
  const { roomId, title, startTime, endTime } = req.body;
  const { start, end, slots } = validateBookingRange(startTime, endTime);

  const booking = await runInTransaction(async (session) => {
    const room = await Room.findById(roomId).session(session);
    if (!room) {
      throw new AppError('Room not found', 404);
    }
    if (!room.isActive) {
      throw new AppError('Room is not available for booking', 400);
    }

    const [created] = await Booking.create(
      [
        {
          room: roomId,
          user: req.user._id,
          title,
          startTime: start,
          endTime: end,
          slots,
          status: 'confirmed',
        },
      ],
      { session }
    );

    await BookingEvent.create(
      [
        {
          booking: created._id,
          user: req.user._id,
          action: 'created',
          meta: {
            roomId: room._id.toString(),
            startTime: start.toISOString(),
            endTime: end.toISOString(),
          },
        },
      ],
      { session }
    );

    return created;
  });

  await booking.populate('room', 'name capacity location type floor');
  await booking.populate('user', 'name email role');

  sendBookingConfirmation({
    to: booking.user.email,
    name: booking.user.name,
    title: booking.title,
    roomName: booking.room.name,
    roomType: booking.room.type,
    location: booking.room.location,
    startTime: booking.startTime,
    endTime: booking.endTime,
  }).catch((err) => {
    console.error('Failed to send confirmation email:', err.message);
  });

  res.status(201).json({ success: true, data: booking.toJSON() });
});

const listBookings = asyncHandler(async (req, res) => {
  const filters = req.query;
  const query = {};

  if (req.user.role !== 'admin') {
    query.user = req.user._id;
  }
  if (filters.roomId) {
    query.room = filters.roomId;
  }
  if (filters.status) {
    query.status = filters.status;
  }
  if (filters.from) {
    query.endTime = { $gt: parseUtcIso(filters.from) };
  }
  if (filters.to) {
    query.startTime = { $lt: parseUtcIso(filters.to) };
  }

  const bookings = await Booking.find(query)
    .populate('room', 'name capacity location type floor')
    .populate('user', 'name email role')
    .sort({ startTime: 1, createdAt: -1 });

  res.status(200).json({ success: true, data: bookings.map((b) => b.toJSON()) });
});

const getBooking = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id)
    .populate('room', 'name capacity location type floor')
    .populate('user', 'name email role');

  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  const isOwner = booking.user._id.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'admin') {
    throw new AppError('Forbidden: you do not have access to this booking', 403);
  }

  res.status(200).json({ success: true, data: booking.toJSON() });
});

const cancelBooking = asyncHandler(async (req, res) => {
  const cancelled = await runInTransaction(async (session) => {
    const existing = await Booking.findById(req.params.id).session(session);
    if (!existing) {
      throw new AppError('Booking not found', 404);
    }

    const isOwner = existing.user.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      throw new AppError('Forbidden: you do not have permission to cancel this booking', 403);
    }

    const updated = await Booking.findOneAndUpdate(
      { _id: req.params.id, status: 'confirmed' },
      { $set: { status: 'cancelled' } },
      { new: true, session }
    );

    if (!updated) {
      throw new AppError('Booking is already cancelled', 409);
    }

    await BookingEvent.create(
      [
        {
          booking: updated._id,
          user: req.user._id,
          action: 'cancelled',
          meta: {
            startTime: updated.startTime.toISOString(),
            endTime: updated.endTime.toISOString(),
          },
        },
      ],
      { session }
    );

    return updated;
  });

  await cancelled.populate('room', 'name capacity location type floor');
  await cancelled.populate('user', 'name email role');
  res.status(200).json({ success: true, data: cancelled.toJSON() });
});

const rescheduleBooking = asyncHandler(async (req, res) => {
  const { startTime, endTime, title } = req.body;
  const { start, end, slots } = validateBookingRange(startTime, endTime);

  const newBooking = await runInTransaction(async (session) => {
    const existing = await Booking.findById(req.params.id).session(session);
    if (!existing) {
      throw new AppError('Booking not found', 404);
    }

    const isOwner = existing.user.toString() === req.user._id.toString();
    if (!isOwner && req.user.role !== 'admin') {
      throw new AppError('Forbidden: you do not have permission to reschedule this booking', 403);
    }

    const cancelled = await Booking.findOneAndUpdate(
      { _id: req.params.id, status: 'confirmed' },
      { $set: { status: 'cancelled' } },
      { new: true, session }
    );

    if (!cancelled) {
      throw new AppError('Only confirmed bookings can be rescheduled', 409);
    }

    const [created] = await Booking.create(
      [
        {
          room: existing.room,
          user: existing.user,
          title: title || existing.title,
          startTime: start,
          endTime: end,
          slots,
          status: 'confirmed',
        },
      ],
      { session }
    );

    const eventMeta = {
      previousBookingId: existing._id.toString(),
      previousStartTime: existing.startTime.toISOString(),
      previousEndTime: existing.endTime.toISOString(),
      newBookingId: created._id.toString(),
      newStartTime: start.toISOString(),
      newEndTime: end.toISOString(),
    };

    await BookingEvent.create(
      [
        {
          booking: existing._id,
          user: req.user._id,
          action: 'rescheduled',
          meta: eventMeta,
        },
        {
          booking: created._id,
          user: req.user._id,
          action: 'rescheduled',
          meta: eventMeta,
        },
      ],
      { session, ordered: true }
    );

    return created;
  });

  await newBooking.populate('room', 'name capacity location type floor');
  await newBooking.populate('user', 'name email role');
  res.status(200).json({ success: true, data: newBooking.toJSON() });
});

const getBookingHistory = asyncHandler(async (req, res) => {
  const booking = await Booking.findById(req.params.id);
  if (!booking) {
    throw new AppError('Booking not found', 404);
  }

  const isOwner = booking.user.toString() === req.user._id.toString();
  if (!isOwner && req.user.role !== 'admin') {
    throw new AppError('Forbidden: you do not have access to this booking history', 403);
  }

  let events = await BookingEvent.find({ booking: req.params.id })
    .populate('user', 'name email role')
    .sort({ createdAt: 1 });

  if (events.length === 0) {
    const linked = await BookingEvent.find({ 'meta.newBookingId': req.params.id })
      .populate('user', 'name email role')
      .sort({ createdAt: 1 });
    events = linked;
  }

  res.status(200).json({ success: true, data: events.map((e) => e.toJSON()) });
});

module.exports = {
  createBooking,
  listBookings,
  getBooking,
  cancelBooking,
  rescheduleBooking,
  getBookingHistory,
};
