import crypto from 'node:crypto';
import express from 'express';
import { count, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { db } from '../db/index.ts';
import {
  categories,
  newsletterSubscribers,
  orders,
  paymentAttempts,
  products,
  supplierProducts,
  suppliers,
  users,
} from '../db/schema.ts';
import { getUserByEmail } from '../db/seed.ts';
import { slugify } from '../lib/commerce.ts';
import { resolveAdminReviewAction } from '../lib/supplierWorkflow.ts';
import { requireAdmin, type AuthRequest } from '../middleware/auth.ts';
import { hashPassword } from './paymentCrypto.ts';
import { invalidateChatCatalogCache } from './chatRoutes.ts';

export const adminExtendedRouter = express.Router();

// All routes inside this router require administrator role
adminExtendedRouter.use(requireAdmin);

const createSupplierSchema = z.object({
  companyName: z.string().trim().min(2, 'Company name is required.').max(140),
  contactName: z.string().trim().min(2, 'Contact name is required.').max(120),
  email: z.string().trim().email('Valid email is required.').max(180),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(120),
  phone: z.string().trim().max(30).default(''),
  gstNumber: z.string().trim().max(40).default(''),
  warehouseCity: z.string().trim().max(80).default(''),
});

const updateSupplierSchema = z.object({
  status: z.enum(['active', 'pending', 'suspended']).optional(),
  companyName: z.string().trim().min(2).max(140).optional(),
  contactName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(30).optional(),
  gstNumber: z.string().trim().max(40).optional(),
  warehouseCity: z.string().trim().max(80).optional(),
  payoutNote: z.string().trim().max(300).optional(),
});

const reviewSubmissionSchema = z.object({
  action: z.enum(['approve', 'request_changes', 'reject', 'list_to_store']),
  approvedPriceMinor: z.number().int().min(100).optional(),
  adminNote: z.string().trim().max(600).default(''),
  categoryId: z.number().int().positive().nullable().optional(),
  isFeatured: z.boolean().optional(),
});

const updateUserRoleSchema = z.object({
  role: z.enum(['customer', 'supplier', 'admin']),
});

adminExtendedRouter.get('/dashboard', async (_req, res) => {
  try {
    const [
      revenueAgg,
      orderAgg,
      pendingFulfilAgg,
      prodAgg,
      visibleProdAgg,
      lowStockAgg,
      catAgg,
      custAgg,
      subAgg,
      supAgg,
      pendingSubAgg,
      listedSubAgg,
    ] = await Promise.all([
      db
        .select({ total: sql<number>`coalesce(sum(${orders.totalMinor}), 0)::int` })
        .from(orders)
        .where(eq(orders.paymentStatus, 'paid')),
      db.select({ value: count() }).from(orders),
      db
        .select({ value: count() })
        .from(orders)
        .where(sql`${orders.fulfilmentStatus} IN ('confirmed', 'processing')`),
      db.select({ value: count() }).from(products),
      db.select({ value: count() }).from(products).where(eq(products.isVisible, true)),
      db.select({ value: count() }).from(products).where(sql`${products.stock} <= 5`),
      db.select({ value: count() }).from(categories),
      db.select({ value: count() }).from(users).where(eq(users.role, 'customer')),
      db.select({ value: count() }).from(newsletterSubscribers),
      db.select({ value: count() }).from(suppliers),
      db
        .select({ value: count() })
        .from(supplierProducts)
        .where(eq(supplierProducts.status, 'pending_review')),
      db
        .select({ value: count() })
        .from(supplierProducts)
        .where(eq(supplierProducts.status, 'listed')),
    ]);

    res.json({
      stats: {
        confirmedRevenueMinor: Number(revenueAgg[0]?.total || 0),
        totalOrders: Number(orderAgg[0]?.value || 0),
        pendingFulfilmentCount: Number(pendingFulfilAgg[0]?.value || 0),
        totalProducts: Number(prodAgg[0]?.value || 0),
        visibleProducts: Number(visibleProdAgg[0]?.value || 0),
        lowStockCount: Number(lowStockAgg[0]?.value || 0),
        totalCategories: Number(catAgg[0]?.value || 0),
        totalCustomers: Number(custAgg[0]?.value || 0),
        totalSubscribers: Number(subAgg[0]?.value || 0),
        totalSuppliers: Number(supAgg[0]?.value || 0),
        pendingSubmissions: Number(pendingSubAgg[0]?.value || 0),
        listedSupplierProducts: Number(listedSubAgg[0]?.value || 0),
      },
    });
  } catch (error) {
    console.error('GET /api/admin/dashboard failed:', error);
    res.status(500).json({ error: 'Unable to load executive dashboard stats.' });
  }
});

adminExtendedRouter.get('/suppliers', async (_req, res) => {
  try {
    const supplierRows = await db
      .select({
        id: suppliers.id,
        userId: suppliers.userId,
        companyName: suppliers.companyName,
        contactName: suppliers.contactName,
        email: users.email,
        phone: suppliers.phone,
        gstNumber: suppliers.gstNumber,
        warehouseCity: suppliers.warehouseCity,
        payoutNote: suppliers.payoutNote,
        status: suppliers.status,
        createdAt: suppliers.createdAt,
        updatedAt: suppliers.updatedAt,
      })
      .from(suppliers)
      .innerJoin(users, eq(suppliers.userId, users.id))
      .orderBy(desc(suppliers.createdAt));

    const listingAggs = await db
      .select({
        supplierId: supplierProducts.supplierId,
        totalListings: count(),
        pendingListings: sql<number>`count(*) filter (where ${supplierProducts.status} = 'pending_review')::int`,
        listedProducts: sql<number>`count(*) filter (where ${supplierProducts.status} = 'listed')::int`,
        lowStockListings: sql<number>`count(*) filter (where ${supplierProducts.stock} <= 10 and ${supplierProducts.status} != 'rejected')::int`,
      })
      .from(supplierProducts)
      .groupBy(supplierProducts.supplierId);

    const aggMap = new Map(listingAggs.map((a) => [a.supplierId, a]));

    res.json({
      suppliers: supplierRows.map((row) => {
        const agg = aggMap.get(row.id);
        return {
          ...row,
          totalListings: Number(agg?.totalListings || 0),
          pendingListings: Number(agg?.pendingListings || 0),
          listedProducts: Number(agg?.listedProducts || 0),
          lowStockListings: Number(agg?.lowStockListings || 0),
        };
      }),
    });
  } catch (error) {
    console.error('GET /api/admin/suppliers failed:', error);
    res.status(500).json({ error: 'Unable to load suppliers.' });
  }
});

adminExtendedRouter.post('/suppliers', async (req, res) => {
  const parsed = createSupplierSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid supplier details.' });
    return;
  }

  const normalizedEmail = parsed.data.email.toLowerCase();
  try {
    const existing = await getUserByEmail(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const { createdUser, createdSupplier } = await db.transaction(async (tx) => {
      const [userRow] = await tx
        .insert(users)
        .values({
          uid: `supplier_${crypto.randomUUID()}`,
          email: normalizedEmail,
          name: parsed.data.contactName,
          passwordHash: hashPassword(parsed.data.password),
          role: 'supplier',
          authProvider: 'email',
        })
        .returning();

      const [supplierRow] = await tx
        .insert(suppliers)
        .values({
          userId: userRow.id,
          companyName: parsed.data.companyName,
          contactName: parsed.data.contactName,
          phone: parsed.data.phone,
          gstNumber: parsed.data.gstNumber.toUpperCase(),
          warehouseCity: parsed.data.warehouseCity,
          status: 'active',
        })
        .returning();

      return { createdUser: userRow, createdSupplier: supplierRow };
    });

    res.status(201).json({
      supplier: {
        ...createdSupplier,
        email: createdUser.email,
        totalListings: 0,
        pendingListings: 0,
        listedProducts: 0,
        lowStockListings: 0,
      },
    });
  } catch (error: any) {
    const pgCode = error?.code || error?.cause?.code;
    if (pgCode === '23505') {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    console.error('POST /api/admin/suppliers failed:', error);
    res.status(500).json({ error: 'Unable to create supplier account.' });
  }
});

adminExtendedRouter.patch('/suppliers/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid supplier ID.' });
    return;
  }

  const parsed = updateSupplierSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid supplier update.' });
    return;
  }

  try {
    const [existing] = await db.select().from(suppliers).where(eq(suppliers.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Supplier not found.' });
      return;
    }

    const [updated] = await db
      .update(suppliers)
      .set({
        status: parsed.data.status ?? existing.status,
        companyName: parsed.data.companyName ?? existing.companyName,
        contactName: parsed.data.contactName ?? existing.contactName,
        phone: parsed.data.phone ?? existing.phone,
        gstNumber: parsed.data.gstNumber ? parsed.data.gstNumber.toUpperCase() : existing.gstNumber,
        warehouseCity: parsed.data.warehouseCity ?? existing.warehouseCity,
        payoutNote: parsed.data.payoutNote ?? existing.payoutNote,
        updatedAt: new Date(),
      })
      .where(eq(suppliers.id, id))
      .returning();

    res.json({ supplier: updated });
  } catch (error) {
    console.error('PATCH /api/admin/suppliers/:id failed:', error);
    res.status(500).json({ error: 'Unable to update supplier.' });
  }
});

adminExtendedRouter.delete('/suppliers/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid supplier ID.' });
    return;
  }

  try {
    const [existing] = await db.select().from(suppliers).where(eq(suppliers.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: 'Supplier not found.' });
      return;
    }

    await db.transaction(async (tx) => {
      await tx.update(products).set({ supplierId: null }).where(eq(products.supplierId, id));
      await tx.delete(suppliers).where(eq(suppliers.id, id));
      // Demote user back to customer if no orders block deletion, or delete if clean supplier account
      const userOrders = await tx
        .select({ value: count() })
        .from(orders)
        .where(eq(orders.userId, existing.userId));
      if (Number(userOrders[0]?.value || 0) === 0) {
        await tx
          .delete(users)
          .where(sql`${users.id} = ${existing.userId} AND ${users.role} = 'supplier'`);
      } else {
        await tx
          .update(users)
          .set({ role: 'customer', updatedAt: new Date() })
          .where(sql`${users.id} = ${existing.userId} AND ${users.role} = 'supplier'`);
      }
    });

    res.json({ deletedId: id });
  } catch (error) {
    console.error('DELETE /api/admin/suppliers/:id failed:', error);
    res.status(500).json({ error: 'Unable to remove supplier account.' });
  }
});

adminExtendedRouter.get('/supplier-products', async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: supplierProducts.id,
        supplierId: supplierProducts.supplierId,
        supplierCompany: suppliers.companyName,
        supplierEmail: users.email,
        linkedProductId: supplierProducts.linkedProductId,
        linkedProductSlug: products.slug,
        categoryId: supplierProducts.categoryId,
        categoryName: categories.name,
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
      .innerJoin(suppliers, eq(supplierProducts.supplierId, suppliers.id))
      .innerJoin(users, eq(suppliers.userId, users.id))
      .leftJoin(categories, eq(supplierProducts.categoryId, categories.id))
      .leftJoin(products, eq(supplierProducts.linkedProductId, products.id))
      .orderBy(desc(supplierProducts.updatedAt));

    res.json({ submissions: rows });
  } catch (error) {
    console.error('GET /api/admin/supplier-products failed:', error);
    res.status(500).json({ error: 'Unable to load supplier product submissions.' });
  }
});

adminExtendedRouter.patch('/supplier-products/:id/review', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid submission ID.' });
    return;
  }

  const parsed = reviewSubmissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid review decision.' });
    return;
  }

  try {
    const [existing] = await db
      .select()
      .from(supplierProducts)
      .where(eq(supplierProducts.id, id))
      .limit(1);

    if (!existing) {
      res.status(404).json({ error: 'Supplier listing not found.' });
      return;
    }

    const { nextStatus, shouldPublishToStore } = resolveAdminReviewAction(parsed.data.action);
    const finalPriceMinor =
      parsed.data.approvedPriceMinor ?? existing.approvedPriceMinor ?? existing.proposedPriceMinor;
    const finalCategoryId =
      parsed.data.categoryId !== undefined ? parsed.data.categoryId : existing.categoryId;

    const { updated, linkedProductId } = await db.transaction(async (tx) => {
      let currentLinkedProductId = existing.linkedProductId;

      if (shouldPublishToStore) {
        const safeImages =
          Array.isArray(existing.images) && existing.images.length > 0
            ? existing.images
            : ['/src/assets/images/hero_kova_collection_1795282144091.jpg'];

        if (currentLinkedProductId) {
          await tx
            .update(products)
            .set({
              categoryId: finalCategoryId,
              supplierId: existing.supplierId,
              name: existing.name,
              summary: existing.summary || existing.name,
              description: existing.description || existing.summary || existing.name,
              priceMinor: finalPriceMinor,
              stock: existing.stock,
              images: safeImages,
              materials: existing.materials,
              dimensions: existing.dimensions,
              isVisible: true,
              ...(parsed.data.isFeatured !== undefined
                ? { isFeatured: parsed.data.isFeatured }
                : {}),
              updatedAt: new Date(),
            })
            .where(eq(products.id, currentLinkedProductId));
        } else {
          const baseSlug = slugify(existing.name) || `item-${existing.id}`;
          const uniqueSlug = `${baseSlug}-${existing.id}`;
          const candidateSku = existing.sku.toUpperCase();
          const existingSkuRows = await tx
            .select({ id: products.id })
            .from(products)
            .where(eq(products.sku, candidateSku))
            .limit(1);
          const finalSku =
            existingSkuRows.length > 0 ? `${candidateSku}-S${existing.id}` : candidateSku;

          const [createdProduct] = await tx
            .insert(products)
            .values({
              categoryId: finalCategoryId,
              supplierId: existing.supplierId,
              name: existing.name,
              slug: uniqueSlug,
              sku: finalSku,
              summary: existing.summary || existing.name,
              description: existing.description || existing.summary || existing.name,
              priceMinor: finalPriceMinor,
              currency: 'INR',
              stock: existing.stock,
              images: safeImages,
              materials: existing.materials,
              dimensions: existing.dimensions,
              isVisible: true,
              isFeatured: Boolean(parsed.data.isFeatured),
            })
            .returning();

          currentLinkedProductId = createdProduct.id;
        }
      }

      const [updatedRow] = await tx
        .update(supplierProducts)
        .set({
          status: nextStatus,
          linkedProductId: currentLinkedProductId,
          categoryId: finalCategoryId,
          approvedPriceMinor:
            nextStatus === 'approved' || nextStatus === 'listed'
              ? finalPriceMinor
              : existing.approvedPriceMinor,
          adminNote: parsed.data.adminNote,
          reviewedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(supplierProducts.id, id))
        .returning();

      return { updated: updatedRow, linkedProductId: currentLinkedProductId };
    });

    if (shouldPublishToStore) {
      invalidateChatCatalogCache();
    }
    res.json({ submission: updated, publishedProductId: shouldPublishToStore ? linkedProductId : null });
  } catch (error) {
    console.error('PATCH /api/admin/supplier-products/:id/review failed:', error);
    res.status(500).json({ error: 'Unable to process listing review.' });
  }
});

adminExtendedRouter.delete('/supplier-products/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid submission ID.' });
    return;
  }

  try {
    const [deleted] = await db
      .delete(supplierProducts)
      .where(eq(supplierProducts.id, id))
      .returning({ id: supplierProducts.id });

    if (!deleted) {
      res.status(404).json({ error: 'Supplier listing not found.' });
      return;
    }

    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error('DELETE /api/admin/supplier-products/:id failed:', error);
    res.status(500).json({ error: 'Unable to delete supplier submission.' });
  }
});

adminExtendedRouter.get('/users', async (_req, res) => {
  try {
    const userRows = await db
      .select({
        id: users.id,
        uid: users.uid,
        name: users.name,
        email: users.email,
        role: users.role,
        authProvider: users.authProvider,
        createdAt: users.createdAt,
        supplierCompany: suppliers.companyName,
      })
      .from(users)
      .leftJoin(suppliers, eq(users.id, suppliers.userId))
      .orderBy(desc(users.createdAt));

    const orderAggs = await db
      .select({
        userId: orders.userId,
        orderCount: count(),
        totalSpentMinor: sql<number>`coalesce(sum(${orders.totalMinor}), 0)::int`,
      })
      .from(orders)
      .groupBy(orders.userId);

    const aggMap = new Map(orderAggs.map((o) => [o.userId, o]));

    res.json({
      users: userRows.map((u) => ({
        ...u,
        supplierCompany: u.supplierCompany ?? null,
        orderCount: Number(aggMap.get(u.id)?.orderCount || 0),
        totalSpentMinor: Number(aggMap.get(u.id)?.totalSpentMinor || 0),
      })),
    });
  } catch (error) {
    console.error('GET /api/admin/users failed:', error);
    res.status(500).json({ error: 'Unable to load users directory.' });
  }
});

adminExtendedRouter.patch('/users/:id/role', async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }

  const parsed = updateUserRoleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid role selection.' });
    return;
  }

  if (req.dbUser?.id === id && parsed.data.role !== 'admin') {
    res.status(400).json({ error: 'You cannot remove your own administrator role.' });
    return;
  }

  try {
    const [updated] = await db
      .update(users)
      .set({ role: parsed.data.role, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
      });

    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    res.json({ user: updated });
  } catch (error) {
    console.error('PATCH /api/admin/users/:id/role failed:', error);
    res.status(500).json({ error: 'Unable to update user role.' });
  }
});

adminExtendedRouter.patch('/users/:id/password', async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid user ID.' });
    return;
  }

  const parsed = z
    .object({ password: z.string().min(8, 'Password must be at least 8 characters.').max(120) })
    .safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid password.' });
    return;
  }

  try {
    const [updated] = await db
      .update(users)
      .set({ passwordHash: hashPassword(parsed.data.password), updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning({ id: users.id, email: users.email });

    if (!updated) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    res.json({ updated: true, email: updated.email });
  } catch (error) {
    console.error('PATCH /api/admin/users/:id/password failed:', error);
    res.status(500).json({ error: 'Unable to update user password.' });
  }
});

adminExtendedRouter.get('/payments', async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: paymentAttempts.id,
        provider: paymentAttempts.provider,
        providerOrderId: paymentAttempts.providerOrderId,
        providerPaymentId: paymentAttempts.providerPaymentId,
        status: paymentAttempts.status,
        amountMinor: paymentAttempts.amountMinor,
        currency: paymentAttempts.currency,
        customerName: users.name,
        customerEmail: users.email,
        orderNumber: orders.orderNumber,
        failureReason: paymentAttempts.failureReason,
        verifiedAt: paymentAttempts.verifiedAt,
        createdAt: paymentAttempts.createdAt,
      })
      .from(paymentAttempts)
      .innerJoin(users, eq(paymentAttempts.userId, users.id))
      .leftJoin(orders, eq(paymentAttempts.orderId, orders.id))
      .orderBy(desc(paymentAttempts.createdAt))
      .limit(150);

    res.json({ payments: rows });
  } catch (error) {
    console.error('GET /api/admin/payments failed:', error);
    res.status(500).json({ error: 'Unable to load payment attempts.' });
  }
});
