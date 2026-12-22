const { z } = require('zod');
const { objectIdSchema, utcIsoStringSchema } = require('./commonValidator');

const createBookingBodySchema = z
  .object({
    roomId: objectIdSchema,
    title: z.string().trim().min(2, 'Title must be at least 2 characters').max(150),
    startTime: utcIsoStringSchema,
    endTime: utcIsoStringSchema,
  })
  .refine((data) => new Date(data.endTime).getTime() > new Date(data.startTime).getTime(), {
    message: 'endTime must be after startTime',
    path: ['endTime'],
  });

const rescheduleBookingBodySchema = z
  .object({
    startTime: utcIsoStringSchema,
    endTime: utcIsoStringSchema,
    title: z.string().trim().min(2, 'Title must be at least 2 characters').max(150).optional(),
  })
  .refine((data) => new Date(data.endTime).getTime() > new Date(data.startTime).getTime(), {
    message: 'endTime must be after startTime',
    path: ['endTime'],
  });

const listBookingsQuerySchema = z.object({
  roomId: objectIdSchema.optional(),
  status: z.enum(['confirmed', 'cancelled']).optional(),
  from: utcIsoStringSchema.optional(),
  to: utcIsoStringSchema.optional(),
});

module.exports = {
  createBookingBodySchema,
  rescheduleBookingBodySchema,
  listBookingsQuerySchema,
};
