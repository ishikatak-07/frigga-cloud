const { z } = require('zod');

const objectIdSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID format');

const utcIsoStringSchema = z
  .string()
  .datetime({ offset: false, message: 'Must be a valid UTC ISO 8601 string ending with Z' });

const idParamSchema = z.object({
  id: objectIdSchema,
});

module.exports = {
  objectIdSchema,
  utcIsoStringSchema,
  idParamSchema,
};
