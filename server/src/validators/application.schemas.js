import { z } from 'zod';
import { STATUSES } from '../models/Application.js';

// Dates arrive from <input type="date"> as "YYYY-MM-DD", or empty when cleared.
const optionalDate = z
  .union([z.iso.date(), z.iso.datetime(), z.literal(''), z.null()])
  .transform((value) => (value ? new Date(value) : null));

const optionalUrl = z
  .union([z.url({ protocol: /^https?$/, message: 'Job URL must start with http:// or https://' }), z.literal('')])
  .transform((value) => value.trim());

const fields = {
  company: z.string().trim().min(1, 'Company is required').max(100),
  role: z.string().trim().min(1, 'Role is required').max(100),
  status: z.enum(STATUSES),
  location: z.string().trim().max(100),
  jobUrl: optionalUrl,
  salary: z.string().trim().max(50),
  appliedDate: optionalDate,
  followUpDate: optionalDate,
  notes: z.string().max(2000, 'Notes must be at most 2000 characters'),
};

export const createApplicationSchema = z.object({
  company: fields.company,
  role: fields.role,
  status: fields.status.optional(),
  location: fields.location.optional(),
  jobUrl: optionalUrl.optional(),
  salary: fields.salary.optional(),
  appliedDate: optionalDate.optional(),
  followUpDate: optionalDate.optional(),
  notes: fields.notes.optional(),
});

export const updateApplicationSchema = z
  .object(fields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, { message: 'Provide at least one field to update' });

export const listQuerySchema = z.object({
  status: z.enum(STATUSES).optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['updated', 'created', 'company', 'followUp']).default('updated'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const idParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid application id'),
});
