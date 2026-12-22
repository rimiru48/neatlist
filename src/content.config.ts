import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const checklistItemSchema = z.object({
  text: z.string().min(2),
  note: z.string().optional(),
});

const checklistSectionSchema = z.object({
  heading: z.string().min(2),
  estimatedMinutes: z.number().int().positive().optional(),
  items: z.array(checklistItemSchema).min(1),
});

const scheduleBlockSchema = z.object({
  block: z.string().min(1),
  task: z.string().min(2),
  duration: z.string().min(1),
});

const supplySchema = z.object({
  name: z.string().min(2),
  why: z.string().min(4),
  searchQuery: z.string().min(2),
});

const faqSchema = z.object({
  question: z.string().min(4),
  answer: z.string().min(10),
});

const checklists = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/checklists' }),
  schema: z.object({
    title: z.string().min(5),
    seoDescription: z.string().min(30).max(200),
    category: z.enum([
      'home-cleaning',
      'meal-prep',
      'travel-packing',
      'life-organization',
    ]),
    publishedAt: z.coerce.date(),
    updatedAt: z.coerce.date().optional(),
    pinTitle: z.string().min(5).max(100),
    pinDescription: z.string().min(20).max(500),
    pinHook: z.string().min(5).max(80),
    pinSubhook: z.string().min(5).max(140),
    pinBadge: z.string().min(2).max(32),
    estimatedTime: z.string().min(2),
    frequency: z.string().min(2),
    difficulty: z.enum(['Easy', 'Moderate', 'Thorough']),
    bestFor: z.string().min(2),
    checklistSections: z.array(checklistSectionSchema).min(2),
    scheduleTable: z.array(scheduleBlockSchema).optional(),
    proTips: z.array(z.string().min(5)).min(3),
    recommendedSupplies: z.array(supplySchema).default([]),
    faqs: z.array(faqSchema).min(2),
    tags: z.array(z.string()).default([]),
    pinVariants: z.array(z.string()).default(['v1', 'v2']),
  }),
});

export const collections = { checklists };
