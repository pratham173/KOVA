import express from 'express';
import { GoogleGenAI } from '@google/genai';
import { asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import { categories, products } from '../db/schema.ts';
import {
  buildCatalogContext,
  buildInteractionInput,
  buildStudioSystemInstruction,
  extractRecommendedProducts,
  sanitizeChatError,
  type ChatCatalogCategory,
  type ChatCatalogProduct,
} from './chatHelper.ts';

export const chatRouter = express.Router();

const chatBodySchema = z.object({
  message: z.string().trim().min(1, 'Please enter a message.').max(1200, 'Message is too long.'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      })
    )
    .max(16)
    .optional()
    .default([]),
});

// Simple sliding-window in-memory limiter per client IP
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_REQUESTS = 35;
const rateBuckets = new Map<string, number[]>();

function isRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(ipKey) ?? [];
  const active = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (active.length >= RATE_MAX_REQUESTS) {
    rateBuckets.set(ipKey, active);
    return true;
  }
  active.push(now);
  rateBuckets.set(ipKey, active);
  if (rateBuckets.size > 500) {
    const oldestKey = rateBuckets.keys().next().value;
    if (oldestKey) rateBuckets.delete(oldestKey);
  }
  return false;
}

let cachedClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

const CATALOG_CACHE_TTL_MS = 30 * 1000;
let cachedCatalog: {
  expiresAt: number;
  categories: ChatCatalogCategory[];
  products: ChatCatalogProduct[];
} | null = null;

export function invalidateChatCatalogCache(): void {
  cachedCatalog = null;
}

async function loadVisibleCatalog() {
  const now = Date.now();
  if (cachedCatalog && cachedCatalog.expiresAt > now) {
    return cachedCatalog;
  }

  const [catRows, prodRows] = await Promise.all([
    db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
        description: categories.description,
      })
      .from(categories)
      .orderBy(asc(categories.sortOrder), asc(categories.name)),
    db
      .select({
        id: products.id,
        categoryId: products.categoryId,
        categoryName: categories.name,
        categorySlug: categories.slug,
        name: products.name,
        slug: products.slug,
        sku: products.sku,
        summary: products.summary,
        description: products.description,
        priceMinor: products.priceMinor,
        currency: products.currency,
        stock: products.stock,
        images: products.images,
        materials: products.materials,
        dimensions: products.dimensions,
        isFeatured: products.isFeatured,
      })
      .from(products)
      .leftJoin(categories, eq(products.categoryId, categories.id))
      .where(eq(products.isVisible, true))
      .orderBy(asc(products.id)),
  ]);

  const entry = {
    expiresAt: now + CATALOG_CACHE_TTL_MS,
    categories: catRows,
    products: prodRows.map((p) => ({
      ...p,
      images: Array.isArray(p.images) ? p.images : [],
    })),
  };
  cachedCatalog = entry;
  return entry;
}

chatRouter.post('/', async (req, res) => {
  const clientIp = String(req.ip || req.headers['x-forwarded-for'] || 'anonymous').split(',')[0].trim();
  if (isRateLimited(clientIp)) {
    res.status(429).json({ error: 'Too many messages sent. Please wait a moment and try again.' });
    return;
  }

  const parsed = chatBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid chat message.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'The Studio Guide is temporarily unavailable because GEMINI_API_KEY is not configured.',
    });
    return;
  }

  try {
    // Ground responses strictly in live visible storefront catalogue data (cached 30s)
    const { categories: catalogCategories, products: catalogProducts } =
      await loadVisibleCatalog();

    const catalogContext = buildCatalogContext(catalogProducts, catalogCategories);
    const systemInstruction = buildStudioSystemInstruction(catalogContext);
    const input = buildInteractionInput(parsed.data.history, parsed.data.message);

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const reply = (interaction.output_text || '').trim();
    if (!reply) {
      res.status(502).json({
        error: 'The Studio Guide returned an empty response. Please try rephrasing your question.',
      });
      return;
    }

    const recommended = extractRecommendedProducts(reply, catalogProducts, 4);
    res.json({ reply, products: recommended });
  } catch (error) {
    console.error('POST /api/chat failed:', error);
    const mapped = sanitizeChatError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});
