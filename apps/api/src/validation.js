import { z } from "zod";

const email = z.string().trim().pipe(z.email().max(254)).transform(value => value.toLowerCase());
const password = z.string().min(8, "Password must contain at least 8 characters").max(128);

export const credentialsSchema = z.object({ email, password });

export const registrationSchema = z.object({
  email,
  password: password.refine(
    value => Buffer.byteLength(value, "utf8") <= 72,
    "Password must be no more than 72 UTF-8 bytes"
  ),
  fullName: z.string().trim().min(2).max(100),
  ownerSetupKey: z.string().max(128).optional()
});

const date = z.iso.date().nullable().optional();

export const projectCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().max(2000).optional().default(""),
  status: z.enum(["planning", "active", "on_hold", "completed"]).default("active"),
  dueDate: date
});

export const projectUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(["planning", "active", "on_hold", "completed"]).optional(),
  dueDate: date
}).refine(value => Object.keys(value).length > 0, "At least one project field is required");

export const taskCreateSchema = z.object({
  projectId: z.coerce.number().int().positive(),
  title: z.string().trim().min(2).max(180),
  description: z.string().max(2000).optional().default(""),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  dueDate: date,
  assigneeId: z.coerce.number().int().positive().nullable().optional()
});

export const taskUpdateSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  description: z.string().max(2000).optional(),
  status: z.enum(["todo", "in_progress", "review", "done", "blocked"]).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).optional(),
  dueDate: date,
  assigneeId: z.coerce.number().int().positive().nullable().optional()
}).refine(value => Object.keys(value).length > 0, "At least one task field is required");

export const teamMemberSchema = z.object({ email });
