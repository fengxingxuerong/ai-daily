import { z } from "zod";
import { CATEGORIES } from "./utils.mjs";

export const SummaryItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(2).max(80),
  summary: z.string().min(8).max(320),
  category: z.enum(CATEGORIES),
  tags: z.array(z.string().min(1).max(24)).max(6).default([]),
  importance: z.coerce.number().min(0).max(100).default(60),
  editorNote: z.string().max(90).optional().default(""),
});

export const EditorialSchema = z.object({
  headline: z.string().min(2).max(90),
  overview: z.string().min(15).max(600),
  topStoryIds: z.array(z.string()).max(6).default([]),
});

export const ModelUpdateSchema = z.object({
  id: z.string().min(1),
  scores: z.record(z.string(), z.coerce.number()).default({}),
  reason: z.string().max(240).default(""),
  evidence: z.array(z.string()).max(6).default([]),
});
