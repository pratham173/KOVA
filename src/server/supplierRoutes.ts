import crypto from 'node:crypto';
import express from 'express';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  categories,
  orderItems,
  orders,
  products,
  supplierProducts,
  suppliers,
  users,
} from '../db/schema.ts';
import { getUserByEmail } from '../db/seed.ts';
import {
  canSupplierDeleteListing,
  canSupplierEditListing,
  canSupplierSubmitListing,
  validateListingReadiness,
} from '../lib/supplierWorkflow.ts';
import {
  createSessionForUser,
  requireSupplier,
  setSessionCookie,
  type AuthRequest,
} from '../middleware/auth.ts';
import { hashPassword, verifyPassword } from './paymentCrypto.ts';

export const supplierRouter = express.Router();

const supplierRegisterSchema = z.object({
  companyName: z.string().trim().min(2, 'Company or studio name is required.').max(140),
  contactName: z.string().trim().min(2, 'Primary contact name is required.').max(120),
  email: z.string().trim().email('Please enter a valid business email address.').max(180),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(120),
  phone: z.string().trim().max(30).default(''),
  gstNumber: z.string().trim().max(40).default(''),
  warehouseCity: z.string().trim().max(80).default(''),
});

const supplierLoginSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.'),
});

const supplierProfileUpdateSchema = z.object({
  companyName: z.string().trim().min(2, 'Company name is required.').max(140),
  contactName: z.string().trim().min(2, 'Contact name is required.').max(120),
  phone: z.string().trim().max(30).default(''),
  gstNumber: z.string().trim().max(40).default(''),
  warehouseCity: z.string().trim().max(80).default(''),
  payoutNote: z.string().trim().max(300).default(''),
});

const supplierProductWriteSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required.').max(160),
  sku: z.string().trim().min(2, 'SKU is required.').max(60),
  categoryId: z.number().int().positive().nullable().optional(),
  summary: z.string().trim().max(300).default(''),
  description: z.string().trim().max(4000).default(''),
  costMinor: z.number().int().min(100, 'Unit cost must be at least ₹1.00.'),
  proposedPriceMinor: z.number().int().min(100, 'Proposed retail price must be at least ₹1.00.'),
  stock: z.number().int().min(0, 'Stock cannot be negative.').max(100000).default(0),
  moq: z.number().int().min(1, 'MOQ must be at least 1.').max(10000).default(1),
  leadTimeDays: z.number().int().min(1).max(180).default(7),
  materials: z.string().trim().max(300).default(''),
  dimensions: z.string().trim().max(200).default(''),
  images: z.array(z.string().trim().min(1)).max(8).default([]),
  submitNow: z.boolean().default(false),
});

supplierRouter.post('/register', async (req, res) => {
  const parsed = supplierRegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration details.' });
    return;
  }

  const { companyName, contactName, email, password, phone, gstNumber, warehouseCity } = parsed.data;
  const normalizedEmail = email.toLowerCase();

  try {
    const existing = await getUserByEmail(normalizedEmail);
    if (existing) {
      if (existing.role === 'supplier') {
        res.status(409).json({
          error: 'A supplier account with this email already exists. Please sign in on the Supplier Sign In tab.',
        });
      } else {
        res.status(409).json({
          error:
            'This email is already registered as a storefront account. Please register with a dedicated supplier business email, or ask an administrator to enable supplier access for this email.',
        });
      }
      return;
    }

    const { createdUser, createdSupplier } = await db.transaction(async (tx) => {
      const [userRow] = await tx
        .insert(users)
        .values({
          uid: `supplier_${crypto.randomUUID()}`,
          email: normalizedEmail,
          name: contactName,
          passwordHash: hashPassword(password),
          role: 'supplier',
          authProvider: 'email',
        })
        .returning();

      const [supplierRow] = await tx
        .insert(suppliers)
        .values({
          userId: userRow.id,
          companyName,
          contactName,
          phone,
          gstNumber: gstNumber.toUpperCase(),
          warehouseCity,
          status: 'active',
        })
        .returning();

      return { createdUser: userRow, createdSupplier: supplierRow };
    });

    const token = await createSessionForUser(createdUser.id);
    setSessionCookie(req, res, token);

    res.status(201).json({
      token,
      user: {
        id: createdUser.id,
        uid: createdUser.uid,
        email: createdUser.email,
        name: createdUser.name,
        role: createdUser.role,
        authProvider: createdUser.authProvider,
      },
      supplier: {
        ...createdSupplier,
        email: createdUser.email,
      },
    });
  } catch (error: any) {
    const pgCode = error?.code || error?.cause?.code;
    if (pgCode === '23505') {
      res.status(409).json({
        error: 'An account with this email already exists. Please sign in instead.',
      });
      return;
    }
    console.error('POST /api/supplier/register failed:', error);
    res.status(500).json({ error: 'Unable to register supplier account right now.' });
  }
});

supplierRouter.post('/login', async (req, res) => {
  const parsed = supplierLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid credentials.' });
    return;
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  try {
    const user = await getUserByEmail(normalizedEmail);
    if (!user) {
      res.status(401).json({ error: 'Incorrect supplier email or password.' });
      return;
    }

    if (!user.passwordHash && user.authProvider === 'google') {
      res.status(401).json({
        error:
          'This email uses Google Sign-In on the storefront and has no supplier password. Please register a partner account using a business email and password.',
      });
      return;
    }

    if (!verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: 'Incorrect supplier email or password.' });
      return;
    }

    if (user.role !== 'supplier') {
      res.status(403).json({
        error:
          'This is a storefront account, not a supplier account. Use Register Partner to create a supplier login, or ask an administrator to grant supplier access.',
      });
      return;
    }

    const [supplier] = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.userId, user.id))
      .limit(1);

    if (!supplier) {
      res.status(403).json({
        error: 'No supplier profile is linked to this login. Contact operations for onboarding.',
      });
      return;
    }

    if (supplier.status === 'suspended') {
      res.status(403).json({
        error: 'This supplier account is suspended. Please contact operations for assistance.',
      });
      return;
    }

    const token = await createSessionForUser(user.id);
    setSessionCookie(req, res, token);

    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        name: user.name,
        role: user.role,
        authProvider: user.authProvider,
      },
      supplier: {
        ...supplier,
        email: user.email,
      },
    });
  } catch (error) {
    console.error('POST /api/supplier/login failed:', error);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

supplierRouter.get('/me', requireSupplier, async (req: AuthRequest, res) => {
  res.json({
    user: req.dbUser,
    supplier: {
      ...req.supplierProfile!,
      email: req.dbUser!.email,
    },
  });
});

supplierRouter.get('/categories', requireSupplier, async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: categories.id,
        name: categories.name,
        slug: categories.slug,
        description: categories.description,
        sortOrder: categories.sortOrder,
      })
      .from(categories)
      .orderBy(asc(categories.sortOrder), asc(categories.name));

    res.json({ categories: rows });
  } catch (error) {
    console.error('GET /api/supplier/categories failed:', error);
    res.status(500).json({ error: 'Unable to load product categories.' });
  }
});

supplierRouter.get('/profile', requireSupplier, async (req: AuthRequest, res) => {
  try {
    const [row] = await db
      .select()
      .from(suppliers)
      .where(eq(suppliers.id, req.supplierProfile!.id))
      .limit(1);

    res.json({
      supplier: {
        ...row,
        email: req.dbUser!.email,
      },
    });
  } catch (error) {
    console.error('GET /api/supplier/profile failed:', error);
    res.status(500).json({ error: 'Unable to load supplier profile.' });
  }
});

supplierRouter.patch('/profile', requireSupplier, async (req: AuthRequest, res) => {
  const parsed = supplierProfileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid profile details.' });
    return;
  }

  try {
    const [updated] = await db
      .update(suppliers)
      .set({
        companyName: parsed.data.companyName,
        contactName: parsed.data.contactName,
        phone: parsed.data.phone,
        gstNumber: parsed.data.gstNumber.toUpperCase(),
        warehouseCity: parsed.data.warehouseCity,
        payoutNote: parsed.data.payoutNote,
        updatedAt: new Date(),
      })
      .where(eq(suppliers.id, req.supplierProfile!.id))
      .returning();

    await db
      .update(users)
      .set({ name: parsed.data.contactName, updatedAt: new Date() })
      .where(eq(users.id, req.dbUser!.id));

    res.json({
      supplier: {
        ...updated,
        email: req.dbUser!.email,
      },
    });
  } catch (error) {
    console.error('PATCH /api/supplier/profile failed:', error);
    res.status(500).json({ error: 'Unable to update supplier profile.' });
  }
});

supplierRouter.get('/overview', requireSupplier, async (req: AuthRequest, res) => {
  try {
    const supplierId = req.supplierProfile!.id;

    const listings = await db
      .select()
      .from(supplierProducts)
      .where(eq(supplierProducts.supplierId, supplierId));

    const linkedIds = listings
      .map((l) => l.linkedProductId)
      .filter((id): id is number => typeof id === 'number' && id > 0);

    let totalUnitsSold = 0;
    let estimatedPayoutMinor = 0;
    const costByProductId = new Map<number, number>();
    for (const item of listings) {
      if (item.linkedProductId) {
        costByProductId.set(item.linkedProductId, item.costMinor);
      }
    }

    if (linkedIds.length > 0) {
      const soldRows = await db
        .select({
          productId: orderItems.productId,
          qty: sql<number>`coalesce(sum(${orderItems.quantity}), 0)::int`,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .where(
          and(
            inArray(orderItems.productId, linkedIds),
            sql`${orders.fulfilmentStatus} != 'cancelled'`
          )
        )
        .groupBy(orderItems.productId);

      for (const s of soldRows) {
        const qty = Number(s.qty || 0);
        totalUnitsSold += qty;
        const unitCost = s.productId ? costByProductId.get(s.productId) || 0 : 0;
        estimatedPayoutMinor += qty * unitCost;
      }
    }

    const totalListings = listings.length;
    const draftCount = listings.filter((l) => l.status === 'draft').length;
    const pendingReviewCount = listings.filter((l) => l.status === 'pending_review').length;
    const changesRequestedCount = listings.filter((l) => l.status === 'changes_requested').length;
    const approvedCount = listings.filter((l) => l.status === 'approved').length;
    const listedCount = listings.filter((l) => l.status === 'listed').length;
    const rejectedCount = listings.filter((l) => l.status === 'rejected').length;
    const lowStockCount = listings.filter((l) => l.stock <= 10 && l.status !== 'rejected').length;
    const avgRetailPriceMinor =
      totalListings > 0
        ? Math.round(
            listings.reduce(
              (sum, l) => sum + (l.approvedPriceMinor ?? l.proposedPriceMinor),
              0
            ) / totalListings
          )
        : 0;
    const totalWholesaleValueMinor = listings
      .filter((l) => l.status !== 'rejected')
      .reduce((sum, l) => sum + l.costMinor * l.stock, 0);

    res.json({
      stats: {
        totalListings,
        draftCount,
        pendingReviewCount,
        changesRequestedCount,
        approvedCount,
        listedCount,
        rejectedCount,
        lowStockCount,
        avgRetailPriceMinor,
        totalWholesaleValueMinor,
        totalUnitsSold,
        estimatedPayoutMinor,
      },
    });
  } catch (error) {
    console.error('GET /api/supplier/overview failed:', error);
    res.status(500).json({ error: 'Unable to load supplier overview.' });
  }
});

supplierRouter.get('/products', requireSupplier, async (req: AuthRequest, res) => {
  try {
    const supplierId = req.supplierProfile!.id;
    const statusFilter = typeof req.query.status === 'string' ? req.query.status.trim() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    const rows = await db
      .select({
        id: supplierProducts.id,
        supplierId: supplierProducts.supplierId,
        linkedProductId: supplierProducts.linkedProductId,
        categoryId: supplierProducts.categoryId,
        categoryName: categories.name,
        linkedProductSlug: products.slug,
        linkedProductPriceMinor: products.priceMinor,
        linkedProductStock: products.stock,
        linkedProductVisible: products.isVisible,
        name: supplierProducts.name,
        sku: supplierProducts.sku,
        summary: supplierProducts.summary,
        description: supplierProducts.description,
        costMinor: supplierProducts.costMinor,
        proposedPriceMinor: supplierProducts.proposedPriceMinor,
        approvedPriceMinor: supplierProducts.approvedPriceMinor,
        stock: supplierProducts.stock,
        moq: supplierProducts.moq,
        leadTimeDays: supplierProducts.leadTimeDays,
        materials: supplierProducts.materials,
        dimensions: supplierProducts.dimensions,
        images: supplierProducts.images,
        status: supplierProducts.status,
        adminNote: supplierProducts.adminNote,
        submittedAt: supplierProducts.submittedAt,
        reviewedAt: supplierProducts.reviewedAt,
        createdAt: supplierProducts.createdAt,
        updatedAt: supplierProducts.updatedAt,
      })
      .from(supplierProducts)
      .leftJoin(categories, eq(supplierProducts.categoryId, categories.id))
      .leftJoin(products, eq(supplierProducts.linkedProductId, products.id))
      .where(eq(supplierProducts.supplierId, supplierId))
      .orderBy(desc(supplierProducts.updatedAt));

    const linkedIds = rows
      .map((r) => r.linkedProductId)
      .filter((id): id is number => typeof id === 'number' && id > 0);

    const salesByProduct = new Map<number, { unitsSold: number; grossRevenueMinor: number }>();
    if (linkedIds.length > 0) {
      const salesRows = await db
        .select({
          productId: orderItems.productId,
          unitsSold: sql<number>`coalesce(sum(${orderItems.quantity}), 0)::int`,
          grossRevenueMinor: sql<number>`coalesce(sum(${orderItems.lineTotalMinor}), 0)::int`,
        })
        .from(orderItems)
        .innerJoin(orders, eq(orderItems.orderId, orders.id))
        .where(
          and(
            inArray(orderItems.productId, linkedIds),
            sql`${orders.fulfilmentStatus} != 'cancelled'`
          )
        )
        .groupBy(orderItems.productId);

      for (const s of salesRows) {
        if (s.productId) {
          salesByProduct.set(s.productId, {
            unitsSold: Number(s.unitsSold || 0),
            grossRevenueMinor: Number(s.grossRevenueMinor || 0),
          });
        }
      }
    }

    const enriched = rows
      .map((r) => {
        const sales = r.linkedProductId ? salesByProduct.get(r.linkedProductId) : undefined;
        return {
          ...r,
          unitsSold: sales?.unitsSold || 0,
          grossRevenueMinor: sales?.grossRevenueMinor || 0,
        };
      })
      .filter((r) => {
        if (statusFilter && statusFilter !== 'all' && r.status !== statusFilter) {
          return false;
        }
        if (
          q &&
          !r.name.toLowerCase().includes(q) &&
          !r.sku.toLowerCase().includes(q) &&
          !(r.categoryName || '').toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });

    res.json({ products: enriched });
  } catch (error) {
    console.error('GET /api/supplier/products failed:', error);
    res.status(500).json({ error: 'Unable to load supplier listings.' });
  }
});

supplierRouter.post('/products', requireSupplier, async (req: AuthRequest, res) => {
  const parsed = supplierProductWriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid listing details.' });
    return;
  }

  const data = parsed.data;
  if (data.proposedPriceMinor < data.costMinor) {
    res.status(400).json({
      error: 'Proposed retail price cannot be lower than your wholesale unit cost.',
    });
    return;
  }

  if (data.submitNow) {
    const issues = validateListingReadiness(data);
    if (issues.length > 0) {
      res.status(400).json({ error: issues[0] });
      return;
    }
  }

  try {
    const [created] = await db
      .insert(supplierProducts)
      .values({
        supplierId: req.supplierProfile!.id,
        categoryId: data.categoryId ?? null,
        name: data.name,
        sku: data.sku.toUpperCase(),
        summary: data.summary,
        description: data.description,
        costMinor: data.costMinor,
        proposedPriceMinor: data.proposedPriceMinor,
        stock: data.stock,
        moq: data.moq,
        leadTimeDays: data.leadTimeDays,
        materials: data.materials,
        dimensions: data.dimensions,
        images: data.images,
        status: data.submitNow ? 'pending_review' : 'draft',
        submittedAt: data.submitNow ? new Date() : null,
      })
      .returning();

    res.status(201).json({ product: created });
  } catch (error: any) {
    const pgCode = error?.code || error?.cause?.code;
    if (pgCode === '23503') {
      res.status(400).json({ error: 'Selected category no longer exists. Please pick another category.' });
      return;
    }
    console.error('POST /api/supplier/products failed:', error);
    res.status(500).json({ error: 'Unable to save product listing.' });
  }
});

supplierRouter.patch('/products/:id', requireSupplier, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid listing ID.' });
    return;
  }

  const parsed = supplierProductWriteSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid listing update.' });
    return;
  }

  try {
    const [existing] = await db
      .select()
      .from(supplierProducts)
      .where(
        and(eq(supplierProducts.id, id), eq(supplierProducts.supplierId, req.supplierProfile!.id))
      )
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: 'Product listing not found.' });
      return;
    }

    if (!canSupplierEditListing(existing.status)) {
      res.status(400).json({
        error: 'This listing cannot be edited while it is pending review or rejected.',
      });
      return;
    }

    const nextCost = parsed.data.costMinor ?? existing.costMinor;
    const nextProposed = parsed.data.proposedPriceMinor ?? existing.proposedPriceMinor;
    if (nextProposed < nextCost) {
      res.status(400).json({
        error: 'Proposed retail price cannot be lower than wholesale unit cost.',
      });
      return;
    }

    const shouldSubmit = Boolean(parsed.data.submitNow) && canSupplierSubmitListing(existing.status);
    if (shouldSubmit) {
      const issues = validateListingReadiness({
        name: parsed.data.name ?? existing.name,
        sku: parsed.data.sku ?? existing.sku,
        summary: parsed.data.summary ?? existing.summary,
        costMinor: nextCost,
        proposedPriceMinor: nextProposed,
        stock: parsed.data.stock ?? existing.stock,
      });
      if (issues.length > 0) {
        res.status(400).json({ error: issues[0] });
        return;
      }
    }

    // If a live/approved product has pricing changed by the supplier, move it back to review unless only stock changed
    const isLiveOrApproved = existing.status === 'approved' || existing.status === 'listed';
    const priceChanged =
      (parsed.data.costMinor !== undefined && parsed.data.costMinor !== existing.costMinor) ||
      (parsed.data.proposedPriceMinor !== undefined &&
        parsed.data.proposedPriceMinor !== existing.proposedPriceMinor);

    let nextStatus = existing.status;
    if (shouldSubmit) {
      nextStatus = 'pending_review';
    } else if (isLiveOrApproved && priceChanged) {
      nextStatus = 'pending_review';
    }

    const [updated] = await db
      .update(supplierProducts)
      .set({
        name: parsed.data.name ?? existing.name,
        sku: parsed.data.sku ? parsed.data.sku.toUpperCase() : existing.sku,
        categoryId:
          parsed.data.categoryId !== undefined ? parsed.data.categoryId : existing.categoryId,
        summary: parsed.data.summary ?? existing.summary,
        description: parsed.data.description ?? existing.description,
        costMinor: nextCost,
        proposedPriceMinor: nextProposed,
        stock: parsed.data.stock ?? existing.stock,
        moq: parsed.data.moq ?? existing.moq,
        leadTimeDays: parsed.data.leadTimeDays ?? existing.leadTimeDays,
        materials: parsed.data.materials ?? existing.materials,
        dimensions: parsed.data.dimensions ?? existing.dimensions,
        images: parsed.data.images ?? existing.images,
        status: nextStatus,
        submittedAt:
          nextStatus === 'pending_review' ? new Date() : existing.submittedAt,
        updatedAt: new Date(),
      })
      .where(
        and(eq(supplierProducts.id, id), eq(supplierProducts.supplierId, req.supplierProfile!.id))
      )
      .returning();

    // Sync stock directly to storefront product when supplier updates inventory on a live item
    if (existing.linkedProductId && parsed.data.stock !== undefined && !priceChanged) {
      await db
        .update(products)
        .set({ stock: parsed.data.stock, updatedAt: new Date() })
        .where(
          and(
            eq(products.id, existing.linkedProductId),
            eq(products.supplierId, req.supplierProfile!.id)
          )
        );
    }

    res.json({ product: updated });
  } catch (error) {
    console.error('PATCH /api/supplier/products/:id failed:', error);
    res.status(500).json({ error: 'Unable to update product listing.' });
  }
});

supplierRouter.post('/products/:id/submit', requireSupplier, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid listing ID.' });
    return;
  }

  try {
    const [existing] = await db
      .select()
      .from(supplierProducts)
      .where(
        and(eq(supplierProducts.id, id), eq(supplierProducts.supplierId, req.supplierProfile!.id))
      )
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: 'Product listing not found.' });
      return;
    }

    if (!canSupplierSubmitListing(existing.status)) {
      res.status(400).json({
        error: 'Only draft or revision-requested listings can be submitted for review.',
      });
      return;
    }

    const issues = validateListingReadiness(existing);
    if (issues.length > 0) {
      res.status(400).json({ error: issues[0] });
      return;
    }

    const [updated] = await db
      .update(supplierProducts)
      .set({
        status: 'pending_review',
        submittedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(eq(supplierProducts.id, id), eq(supplierProducts.supplierId, req.supplierProfile!.id))
      )
      .returning();

    res.json({ product: updated });
  } catch (error) {
    console.error('POST /api/supplier/products/:id/submit failed:', error);
    res.status(500).json({ error: 'Unable to submit listing for review.' });
  }
});

supplierRouter.delete('/products/:id', requireSupplier, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid listing ID.' });
    return;
  }

  try {
    const [existing] = await db
      .select()
      .from(supplierProducts)
      .where(
        and(eq(supplierProducts.id, id), eq(supplierProducts.supplierId, req.supplierProfile!.id))
      )
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: 'Product listing not found.' });
      return;
    }

    if (!canSupplierDeleteListing(existing.status)) {
      res.status(400).json({
        error: 'Only draft or rejected listings can be deleted.',
      });
      return;
    }

    await db
      .delete(supplierProducts)
      .where(
        and(eq(supplierProducts.id, id), eq(supplierProducts.supplierId, req.supplierProfile!.id))
      );

    res.json({ deletedId: id });
  } catch (error) {
    console.error('DELETE /api/supplier/products/:id failed:', error);
    res.status(500).json({ error: 'Unable to delete product listing.' });
  }
});

supplierRouter.get('/orders', requireSupplier, async (req: AuthRequest, res) => {
  try {
    const supplierId = req.supplierProfile!.id;
    const listings = await db
      .select({
        linkedProductId: supplierProducts.linkedProductId,
        costMinor: supplierProducts.costMinor,
      })
      .from(supplierProducts)
      .where(eq(supplierProducts.supplierId, supplierId));

    const linkedIds = listings
      .map((l) => l.linkedProductId)
      .filter((id): id is number => typeof id === 'number' && id > 0);

    if (linkedIds.length === 0) {
      res.json({ rows: [] });
      return;
    }

    const costMap = new Map<number, number>();
    for (const l of listings) {
      if (l.linkedProductId) costMap.set(l.linkedProductId, l.costMinor);
    }

    const itemRows = await db
      .select({
        orderNumber: orders.orderNumber,
        orderDate: orders.createdAt,
        fulfilmentStatus: orders.fulfilmentStatus,
        shippingCity: orders.shippingCity,
        productId: orderItems.productId,
        productName: orderItems.productName,
        productSku: orderItems.productSku,
        quantity: orderItems.quantity,
        unitRetailMinor: orderItems.unitPriceMinor,
      })
      .from(orderItems)
      .innerJoin(orders, eq(orderItems.orderId, orders.id))
      .where(inArray(orderItems.productId, linkedIds))
      .orderBy(desc(orders.createdAt))
      .limit(100);

    const rows = itemRows.map((row) => {
      const unitCostMinor = row.productId ? costMap.get(row.productId) || 0 : 0;
      return {
        orderNumber: row.orderNumber,
        orderDate: row.orderDate,
        fulfilmentStatus: row.fulfilmentStatus,
        productName: row.productName,
        productSku: row.productSku,
        quantity: row.quantity,
        unitRetailMinor: row.unitRetailMinor,
        unitCostMinor,
        estimatedPayoutMinor: unitCostMinor * row.quantity,
        shippingCity: row.shippingCity,
      };
    });

    res.json({ rows });
  } catch (error) {
    console.error('GET /api/supplier/orders failed:', error);
    res.status(500).json({ error: 'Unable to load supplier order demand.' });
  }
});
