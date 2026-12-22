const { z } = require('zod');
const { ROOM_TYPES } = require('../models/Room');

const roomTypeSchema = z.enum(ROOM_TYPES);

const createRoomBodySchema = z.object({
  name: z.string().trim().min(2, 'Room name must be at least 2 characters').max(100),
  type: roomTypeSchema.optional().default('meeting_room'),
  floor: z.coerce.number().int().min(1, 'Floor must be at least 1').optional(),
  capacity: z.number().int().min(1, 'Capacity must be at least 1'),
  location: z.string().trim().min(1, 'Location is required').max(120),
  amenities: z.array(z.string().trim().min(1)).optional().default([]),
  isActive: z.boolean().optional().default(true),
});

const updateRoomBodySchema = z
  .object({
    name: z.string().trim().min(2).max(100).optional(),
    type: roomTypeSchema.optional(),
    floor: z.coerce.number().int().min(1).optional(),
    capacity: z.number().int().min(1).optional(),
    location: z.string().trim().min(1).max(120).optional(),
    amenities: z.array(z.string().trim().min(1)).optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

const listRoomsQuerySchema = z.object({
  type: roomTypeSchema.optional(),
  floor: z.coerce.number().int().min(1).optional(),
  minCapacity: z.coerce.number().int().min(1).optional(),
  location: z.string().trim().optional(),
  search: z.string().trim().optional(),
  includeInactive: z
    .enum(['true', 'false'])
    .transform((val) => val === 'true')
    .optional(),
});

const availabilityQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be in YYYY-MM-DD UTC format'),
  slotMinutes: z.coerce.number().int().min(15).max(240).optional().default(30),
});

module.exports = {
  createRoomBodySchema,
  updateRoomBodySchema,
  listRoomsQuerySchema,
  availabilityQuerySchema,
};
