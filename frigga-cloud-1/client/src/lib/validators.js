import { z } from 'zod';
import { ROOM_TYPE_VALUES } from './rooms';

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Enter your email address').email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().min(1, 'Enter your email address').email('Enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export const bookingTitleSchema = z.object({
  title: z.string().trim().min(2, 'Title must be at least 2 characters').max(150),
});

export const roomFormSchema = z.object({
  name: z.string().trim().min(2, 'Room name must be at least 2 characters').max(100),
  type: z.enum(ROOM_TYPE_VALUES).default('meeting_room'),
  floor: z.coerce
    .number({ invalid_type_error: 'Floor must be a number' })
    .int('Floor must be a whole number')
    .min(1, 'Floor must be at least 1'),
  location: z.string().trim().min(1, 'Location is required').max(120),
  amenitiesText: z.string().optional().default(''),
  isActive: z.boolean().optional().default(true),
});
