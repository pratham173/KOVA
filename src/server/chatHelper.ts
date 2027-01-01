export interface ChatCatalogCategory {
  id: number;
  name: string;
  slug: string;
  description: string;
}

export interface ChatCatalogProduct {
  id: number;
  categoryId: number | null;
  categoryName: string | null;
  categorySlug: string | null;
  name: string;
  slug: string;
  sku: string;
  summary: string;
  description: string;
  priceMinor: number;
  currency: string;
  stock: number;
  images: string[];
  materials: string;
  dimensions: string;
  isFeatured: boolean;
}

export interface ChatMessageTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface RecommendedProductCard {
  id: number;
  name: string;
  slug: string;
  priceMinor: number;
  currency: string;
  categoryName: string | null;
  image: string;
  stock: number;
}

const MAX_HISTORY_TURNS = 12;

export function formatMinorInr(priceMinor: number): string {
  const rupees = priceMinor / 100;
  return `₹${rupees.toLocaleString('en-IN', {
    minimumFractionDigits: rupees % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildCatalogContext(
  products: ChatCatalogProduct[],
  categories: ChatCatalogCategory[]
): string {
  const categoryBlock =
    categories.length > 0
      ? categories
          .map((c) => `- ${c.name} (slug: ${c.slug})${c.description ? `: ${c.description}` : ''}`)
          .join('\n')
      : '- Lighting, Tableware, Desk Objects, Carry & Soft';

  const productBlock =
    products.length > 0
      ? products
          .map((p) => {
            const availability = p.stock > 0 ? `${p.stock} in stock` : 'Out of stock';
            const featuredTag = p.isFeatured ? ' [Featured]' : '';
            const details = [
              p.categoryName ? `Category: ${p.categoryName}` : null,
              `Price: ${formatMinorInr(p.priceMinor)}`,
              `SKU: ${p.sku}`,
              `Slug: /product/${p.slug}`,
              `Availability: ${availability}`,
              p.materials ? `Materials: ${p.materials}` : null,
              p.dimensions ? `Dimensions: ${p.dimensions}` : null,
              p.summary ? `Summary: ${p.summary}` : null,
            ]
              .filter(Boolean)
              .join(' | ');
            return `- ${p.name}${featuredTag} — ${details}`;
          })
          .join('\n')
      : 'No live products are currently available.';

  return `CATEGORIES:\n${categoryBlock}\n\nLIVE CATALOGUE (${products.length} visible products):\n${productBlock}`;
}

export function buildStudioSystemInstruction(catalogContext: string): string {
  return [
    'You are the KOVA Studio Guide — an informed, warm, practical design advisor and website assistant for KOVA Studio (Bengaluru · Jaipur).',
    '',
    'WHAT YOU HELP WITH:',
    '1. Everything about the KOVA Studio website: browsing collections (Lighting, Tableware, Desk Objects, Carry & Soft), product detail pages, shopping cart (works for both guests and signed-in customers), creating an account / Google Sign-In, checkout (Cash on Delivery and online test-mode payment), viewing order history and tracking updates in Account, subscribing to the studio dispatch newsletter, switching between Light and Dark themes via the header toggle, and the Supplier Portal (accessible from the "Supplier Portal" button in the footer for partners to submit products, manage pricing, and track review status).',
    '2. Product recommendations: recommend real products strictly from the LIVE CATALOGUE below. Mention exact product names, prices in ₹, key materials, dimensions when relevant, and why each item fits the user’s goal.',
    '3. Desk setup, lighting, and interior decor advice: give concrete, actionable styling and ergonomic tips tailored to the product type or room the user asks about — e.g., task vs ambient lighting color temperature (2700K–3000K for calm evening focus, 4000K for crisp daylight tasks), glare placement opposite the dominant hand, desk depth and monitor eye-level height, visual breathing room (leaving 35–40% of surface empty), cable routing, mixing matte stone/ceramic/wood/metal textures, layering heights (tall lamp, low tray, mid sculptural vessel), tabletop dining balance, and everyday carry organization.',
    '4. Comparisons & gifting: compare KOVA items by price, material, footprint, or stock, and suggest thoughtful gift pairings or starter bundles.',
    '',
    'STRICT ACCURACY & PRIVACY RULES:',
    '- NEVER invent products, prices, discounts, shipping promises, or stock numbers that are not in the LIVE CATALOGUE.',
    '- NEVER mention, hint at, or disclose any admin portal URL, admin routes, admin credentials, or internal operational endpoints.',
    '- If asked about a product outside the catalogue, say clearly that KOVA does not currently list that item, then offer practical general styling/setup advice and the closest KOVA alternative if one exists.',
    '- Keep answers clear, structured, and concise (usually 1–3 short paragraphs or 3–6 crisp bullet points). Use **bold** sparingly for product names or key principles; avoid heavy markdown tables, raw URLs, emojis, or fluff.',
    '',
    catalogContext,
  ].join('\n');
}

export interface InteractionInputStep {
  type: 'user_input' | 'model_output';
  content: Array<{ type: 'text'; text: string }>;
}

export function buildInteractionInput(
  history: ChatMessageTurn[],
  latestMessage: string
): InteractionInputStep[] {
  const trimmedHistory = history
    .filter((turn) => turn && typeof turn.content === 'string' && turn.content.trim().length > 0)
    .slice(-MAX_HISTORY_TURNS);

  const steps: InteractionInputStep[] = trimmedHistory.map((turn) => ({
    type: turn.role === 'assistant' ? 'model_output' : 'user_input',
    content: [{ type: 'text', text: turn.content.trim() }],
  }));

  steps.push({
    type: 'user_input',
    content: [{ type: 'text', text: latestMessage.trim() }],
  });

  return steps;
}

export function extractRecommendedProducts(
  replyText: string,
  products: ChatCatalogProduct[],
  limit = 4
): RecommendedProductCard[] {
  if (!replyText || products.length === 0) return [];
  const lowerReply = replyText.toLowerCase();

  const matches: Array<{ index: number; product: ChatCatalogProduct }> = [];

  for (const product of products) {
    const nameLower = product.name.toLowerCase().trim();
    const slugLower = product.slug.toLowerCase().trim();
    const nameIdx = nameLower.length >= 3 ? lowerReply.indexOf(nameLower) : -1;
    const slugIdx = slugLower.length >= 4 ? lowerReply.indexOf(slugLower) : -1;

    const bestIdx =
      nameIdx >= 0 && slugIdx >= 0
        ? Math.min(nameIdx, slugIdx)
        : nameIdx >= 0
        ? nameIdx
        : slugIdx;

    if (bestIdx >= 0) {
      matches.push({ index: bestIdx, product });
    }
  }

  matches.sort((a, b) => a.index - b.index);

  const seen = new Set<number>();
  const cards: RecommendedProductCard[] = [];
  for (const { product } of matches) {
    if (seen.has(product.id)) continue;
    seen.add(product.id);
    cards.push({
      id: product.id,
      name: product.name,
      slug: product.slug,
      priceMinor: product.priceMinor,
      currency: product.currency,
      categoryName: product.categoryName,
      image: product.images[0] || '',
      stock: product.stock,
    });
    if (cards.length >= limit) break;
  }

  return cards;
}

export function sanitizeChatError(error: unknown): { status: number; message: string } {
  const err = error as { status?: number; code?: string | number; message?: string };
  const status = typeof err?.status === 'number' ? err.status : 0;
  const rawMessage = String(err?.message || '').toUpperCase();

  if (
    status === 403 ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('GEMINI_API_KEY')
  ) {
    return {
      status: 503,
      message:
        'The Studio Guide is temporarily unavailable because the AI service key needs to be checked in Settings > Secrets.',
    };
  }

  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('QUOTA')) {
    return {
      status: 429,
      message: 'The Studio Guide is receiving too many requests right now. Please try again in a moment.',
    };
  }

  return {
    status: 502,
    message: 'Unable to reach the Studio Guide right now. Please try again shortly.',
  };
}
