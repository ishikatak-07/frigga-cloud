const mongoose = require('mongoose');

const ROOM_TYPES = [
  'meeting_room',
  'boardroom',
  'focus_pod',
  'individual_room',
  'call_room',
];

const roomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Room name is required'],
      trim: true,
      minlength: [2, 'Room name must be at least 2 characters'],
      maxlength: [100, 'Room name must be at most 100 characters'],
    },
    type: {
      type: String,
      enum: ROOM_TYPES,
      default: 'meeting_room',
      required: [true, 'Resource type is required'],
      index: true,
    },
    floor: {
      type: Number,
      min: [1, 'Floor must be at least 1'],
      index: true,
    },
    capacity: {
      type: Number,
      required: [true, 'Capacity is required'],
      min: [1, 'Capacity must be at least 1'],
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      maxlength: [120, 'Location must be at most 120 characters'],
    },
    amenities: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

roomSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

module.exports = mongoose.model('Room', roomSchema);
module.exports.ROOM_TYPES = ROOM_TYPES;
