const mongoose = require('mongoose');

const bookingEventSchema = new mongoose.Schema(
  {
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: [true, 'Booking is required'],
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    action: {
      type: String,
      enum: ['created', 'cancelled', 'rescheduled'],
      required: [true, 'Action is required'],
    },
    meta: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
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

bookingEventSchema.index({ booking: 1, createdAt: 1 });

module.exports = mongoose.model('BookingEvent', bookingEventSchema);
