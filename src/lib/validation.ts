import { z } from "zod";

export const itemTypeSchema = z.enum(["file", "text", "url", "confirm"]);
export const itemStatusSchema = z.enum(["pending", "submitted", "approved", "rejected"]);
export const requestStatusSchema = z.enum(["draft", "sent", "in_review", "completed"]);

export const createItemInputSchema = z.object({
  section: z.string().trim().min(1).max(80).default("General"),
  title: z.string().trim().min(1).max(160),
  instructions: z.string().trim().max(800).default(""),
  itemType: itemTypeSchema.default("file"),
  required: z.boolean().default(true),
});

export const createRequestInputSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().max(1000).default(""),
  clientName: z.string().trim().min(1).max(120),
  clientEmail: z.string().trim().max(160).default(""),
  firmName: z.string().trim().min(1).max(120).default("Your Team"),
  dueDate: z.string().trim().nullable().optional(),
  status: requestStatusSchema.optional(),
  createdVia: z.enum(["Claude MCP", "Web App", "Seed"]).optional(),
  items: z.array(createItemInputSchema).min(1).max(50),
});

export const updateRequestInputSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(1000).optional(),
  clientName: z.string().trim().min(1).max(120).optional(),
  clientEmail: z.string().trim().max(160).optional(),
  firmName: z.string().trim().min(1).max(120).optional(),
  dueDate: z.string().trim().nullable().optional(),
  status: requestStatusSchema.optional(),
});

export const updateItemInputSchema = z.object({
  section: z.string().trim().min(1).max(80).optional(),
  title: z.string().trim().min(1).max(160).optional(),
  instructions: z.string().trim().max(800).optional(),
  itemType: itemTypeSchema.optional(),
  required: z.boolean().optional(),
  status: itemStatusSchema.optional(),
  ownerFeedback: z.string().trim().max(600).nullable().optional(),
  clientResponse: z.string().trim().max(4000).nullable().optional(),
});

export const clientSubmitItemSchema = z.object({
  clientResponse: z.string().trim().max(4000).optional().default(""),
  fileName: z.string().trim().max(200).nullable().optional(),
  fileMime: z.string().trim().max(120).nullable().optional(),
  fileSize: z.number().int().nonnegative().max(2_500_000).nullable().optional(),
  fileDataUrl: z.string().max(3_500_000).nullable().optional(),
});
