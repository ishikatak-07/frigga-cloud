const Room = require('../models/Room');
const Booking = require('../models/Booking');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const { getUtcDayBounds, getAvailableSlots } = require('../utils/slots');

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const createRoom = asyncHandler(async (req, res) => {
  const room = await Room.create(req.body);
  res.status(201).json({ success: true, data: room.toJSON() });
});

const listRooms = asyncHandler(async (req, res) => {
  const isAdmin = req.user && req.user.role === 'admin';
  const filters = req.query;
  const query = {};

  if (!isAdmin || !filters.includeInactive) {
    query.isActive = true;
  }
  if (filters.type) {
    query.type = filters.type;
  }
  if (filters.floor) {
    query.floor = filters.floor;
  }
  if (filters.minCapacity) {
    query.capacity = { $gte: filters.minCapacity };
  }
  if (filters.location) {
    query.location = { $regex: escapeRegex(filters.location), $options: 'i' };
  }
  if (filters.search) {
    query.name = { $regex: escapeRegex(filters.search), $options: 'i' };
  }

  const rooms = await Room.find(query).sort({ name: 1 });
  res.status(200).json({ success: true, data: rooms.map((room) => room.toJSON()) });
});

const getRoom = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) {
    throw new AppError('Room not found', 404);
  }
  res.status(200).json({ success: true, data: room.toJSON() });
});

const updateRoom = asyncHandler(async (req, res) => {
  const room = await Room.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!room) {
    throw new AppError('Room not found', 404);
  }
  res.status(200).json({ success: true, data: room.toJSON() });
});

const deleteRoom = asyncHandler(async (req, res) => {
  const room = await Room.findById(req.params.id);
  if (!room) {
    throw new AppError('Room not found', 404);
  }

  const activeFutureBooking = await Booking.exists({
    room: req.params.id,
    status: 'confirmed',
    endTime: { $gt: new Date() },
  });

  if (activeFutureBooking) {
    throw new AppError(
      'Cannot delete room with active or upcoming confirmed bookings',
      409
    );
  }

  await room.deleteOne();
  res.status(200).json({ success: true, data: room.toJSON() });
});

const getAvailability = asyncHandler(async (req, res) => {
  const { date, slotMinutes = 30 } = req.query;
  const room = await Room.findById(req.params.id);
  if (!room) {
    throw new AppError('Room not found', 404);
  }
  if (!room.isActive) {
    throw new AppError('Room is currently inactive', 400);
  }

  const { dayStart, dayEnd } = getUtcDayBounds(date);
  const bookings = await Booking.find({
    room: req.params.id,
    status: 'confirmed',
    startTime: { $lt: dayEnd },
    endTime: { $gt: dayStart },
  }).select('startTime endTime');

  const availableSlots = getAvailableSlots({ date, bookings, slotMinutes });

  res.status(200).json({
    success: true,
    data: {
      roomId: room._id.toString(),
      date,
      slotMinutes,
      availableSlots,
    },
  });
});

module.exports = {
  createRoom,
  listRooms,
  getRoom,
  updateRoom,
  deleteRoom,
  getAvailability,
};
