var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/server/app.ts
import express5 from "express";

// src/server/routes.ts
import crypto8 from "node:crypto";
import express4 from "express";
import { and as and4, asc as asc3, count as count3, desc as desc3, eq as eq8, gte, ilike, lte, or, sql as sql4 } from "drizzle-orm";
import { z as z4 } from "zod";

// src/db/index.ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  cartItems: () => cartItems,
  cartItemsRelations: () => cartItemsRelations,
  carts: () => carts,
  cartsRelations: () => cartsRelations,
  categories: () => categories,
  categoriesRelations: () => categoriesRelations,
  newsletterSubscribers: () => newsletterSubscribers,
  orderItems: () => orderItems,
  orderItemsRelations: () => orderItemsRelations,
  orders: () => orders,
  ordersRelations: () => ordersRelations,
  paymentAttempts: () => paymentAttempts,
  paymentAttemptsRelations: () => paymentAttemptsRelations,
  products: () => products,
  productsRelations: () => productsRelations,
  supplierProducts: () => supplierProducts,
  supplierProductsRelations: () => supplierProductsRelations,
  suppliers: () => suppliers,
  suppliersRelations: () => suppliersRelations,
  userSessions: () => userSessions,
  users: () => users,
  usersRelations: () => usersRelations
});
import { relations } from "drizzle-orm";
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex
} from "drizzle-orm/pg-core";
var users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash"),
  role: text("role").notNull().default("customer"),
  // 'customer' | 'supplier' | 'admin'
  authProvider: text("auth_provider").notNull().default("email"),
  // 'email' | 'google'
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var userSessions = pgTable("user_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var products = pgTable("products", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").references(() => categories.id, {
    onDelete: "set null"
  }),
  supplierId: integer("supplier_id").references(() => suppliers.id, {
    onDelete: "set null"
  }),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  sku: text("sku").notNull().unique(),
  summary: text("summary").notNull(),
  description: text("description").notNull(),
  priceMinor: integer("price_minor").notNull(),
  // Price in minor units (paise for INR)
  currency: text("currency").notNull().default("INR"),
  stock: integer("stock").notNull().default(0),
  images: jsonb("images").$type().notNull().default([]),
  materials: text("materials").notNull().default(""),
  dimensions: text("dimensions").notNull().default(""),
  isVisible: boolean("is_visible").notNull().default(true),
  isFeatured: boolean("is_featured").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var carts = pgTable("carts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).unique(),
  guestToken: text("guest_token").unique(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var cartItems = pgTable(
  "cart_items",
  {
    id: serial("id").primaryKey(),
    cartId: integer("cart_id").references(() => carts.id, { onDelete: "cascade" }).notNull(),
    productId: integer("product_id").references(() => products.id, { onDelete: "cascade" }).notNull(),
    quantity: integer("quantity").notNull().default(1),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull()
  },
  (table) => [uniqueIndex("cart_items_cart_product_idx").on(table.cartId, table.productId)]
);
var orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  orderNumber: text("order_number").notNull().unique(),
  userId: integer("user_id").references(() => users.id, { onDelete: "restrict" }).notNull(),
  paymentMethod: text("payment_method").notNull().default("online"),
  // 'online' | 'cod'
  paymentStatus: text("payment_status").notNull().default("paid"),
  // 'paid' | 'cod_pending' | 'refunded'
  fulfilmentStatus: text("fulfilment_status").notNull().default("confirmed"),
  // 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
  subtotalMinor: integer("subtotal_minor").notNull(),
  shippingMinor: integer("shipping_minor").notNull(),
  taxMinor: integer("tax_minor").notNull(),
  totalMinor: integer("total_minor").notNull(),
  currency: text("currency").notNull().default("INR"),
  shippingName: text("shipping_name").notNull(),
  shippingEmail: text("shipping_email").notNull(),
  shippingPhone: text("shipping_phone").notNull(),
  shippingAddress: text("shipping_address").notNull(),
  shippingCity: text("shipping_city").notNull(),
  shippingPostalCode: text("shipping_postal_code").notNull(),
  shippingCountry: text("shipping_country").notNull().default("India"),
  trackingNote: text("tracking_note").notNull().default(""),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "cascade" }).notNull(),
  productId: integer("product_id").references(() => products.id, {
    onDelete: "set null"
  }),
  productName: text("product_name").notNull(),
  productSku: text("product_sku").notNull(),
  productImage: text("product_image").notNull().default(""),
  unitPriceMinor: integer("unit_price_minor").notNull(),
  quantity: integer("quantity").notNull(),
  lineTotalMinor: integer("line_total_minor").notNull()
});
var paymentAttempts = pgTable("payment_attempts", {
  id: serial("id").primaryKey(),
  idempotencyKey: text("idempotency_key").notNull().unique(),
  userId: integer("user_id").references(() => users.id, { onDelete: "restrict" }).notNull(),
  orderId: integer("order_id").references(() => orders.id, { onDelete: "set null" }).unique(),
  provider: text("provider").notNull(),
  // 'razorpay_test' | 'razorpay_sandbox'
  providerOrderId: text("provider_order_id").notNull().unique(),
  providerPaymentId: text("provider_payment_id").unique(),
  status: text("status").notNull().default("created"),
  // 'created' | 'pending' | 'succeeded' | 'failed' | 'cancelled' | 'uncertain'
  amountMinor: integer("amount_minor").notNull(),
  subtotalMinor: integer("subtotal_minor").notNull(),
  shippingMinor: integer("shipping_minor").notNull(),
  taxMinor: integer("tax_minor").notNull(),
  currency: text("currency").notNull().default("INR"),
  cartSnapshot: jsonb("cart_snapshot").$type().notNull(),
  shippingDetails: jsonb("shipping_details").$type().notNull(),
  failureReason: text("failure_reason"),
  verifiedAt: timestamp("verified_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var newsletterSubscribers = pgTable("newsletter_subscribers", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  source: text("source").notNull().default("footer"),
  subscribedAt: timestamp("subscribed_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var suppliers = pgTable("suppliers", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull().unique(),
  companyName: text("company_name").notNull(),
  contactName: text("contact_name").notNull(),
  phone: text("phone").notNull().default(""),
  gstNumber: text("gst_number").notNull().default(""),
  warehouseCity: text("warehouse_city").notNull().default(""),
  payoutNote: text("payout_note").notNull().default(""),
  status: text("status").notNull().default("active"),
  // 'active' | 'pending' | 'suspended'
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var supplierProducts = pgTable("supplier_products", {
  id: serial("id").primaryKey(),
  supplierId: integer("supplier_id").references(() => suppliers.id, { onDelete: "cascade" }).notNull(),
  linkedProductId: integer("linked_product_id").references(() => products.id, {
    onDelete: "set null"
  }),
  categoryId: integer("category_id").references(() => categories.id, {
    onDelete: "set null"
  }),
  name: text("name").notNull(),
  sku: text("sku").notNull(),
  summary: text("summary").notNull().default(""),
  description: text("description").notNull().default(""),
  costMinor: integer("cost_minor").notNull(),
  // Wholesale/supplier unit cost in paise
  proposedPriceMinor: integer("proposed_price_minor").notNull(),
  // Proposed retail price in paise
  approvedPriceMinor: integer("approved_price_minor"),
  // Admin-approved retail price in paise
  stock: integer("stock").notNull().default(0),
  moq: integer("moq").notNull().default(1),
  leadTimeDays: integer("lead_time_days").notNull().default(7),
  materials: text("materials").notNull().default(""),
  dimensions: text("dimensions").notNull().default(""),
  images: jsonb("images").$type().notNull().default([]),
  status: text("status").notNull().default("draft"),
  // 'draft' | 'pending_review' | 'changes_requested' | 'approved' | 'listed' | 'rejected'
  adminNote: text("admin_note").notNull().default(""),
  submittedAt: timestamp("submitted_at"),
  reviewedAt: timestamp("reviewed_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var usersRelations = relations(users, ({ many, one }) => ({
  sessions: many(userSessions),
  cart: one(carts, { fields: [users.id], references: [carts.userId] }),
  supplier: one(suppliers, { fields: [users.id], references: [suppliers.userId] }),
  orders: many(orders),
  paymentAttempts: many(paymentAttempts)
}));
var categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products)
}));
var productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id]
  }),
  supplier: one(suppliers, {
    fields: [products.supplierId],
    references: [suppliers.id]
  }),
  cartItems: many(cartItems),
  orderItems: many(orderItems)
}));
var suppliersRelations = relations(suppliers, ({ one, many }) => ({
  user: one(users, { fields: [suppliers.userId], references: [users.id] }),
  products: many(products),
  submissions: many(supplierProducts)
}));
var supplierProductsRelations = relations(supplierProducts, ({ one }) => ({
  supplier: one(suppliers, {
    fields: [supplierProducts.supplierId],
    references: [suppliers.id]
  }),
  category: one(categories, {
    fields: [supplierProducts.categoryId],
    references: [categories.id]
  }),
  linkedProduct: one(products, {
    fields: [supplierProducts.linkedProductId],
    references: [products.id]
  })
}));
var cartsRelations = relations(carts, ({ one, many }) => ({
  user: one(users, { fields: [carts.userId], references: [users.id] }),
  items: many(cartItems)
}));
var cartItemsRelations = relations(cartItems, ({ one }) => ({
  cart: one(carts, { fields: [cartItems.cartId], references: [carts.id] }),
  product: one(products, { fields: [cartItems.productId], references: [products.id] })
}));
var ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, { fields: [orders.userId], references: [users.id] }),
  items: many(orderItems),
  paymentAttempt: one(paymentAttempts, {
    fields: [orders.id],
    references: [paymentAttempts.orderId]
  })
}));
var orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] })
}));
var paymentAttemptsRelations = relations(paymentAttempts, ({ one }) => ({
  user: one(users, { fields: [paymentAttempts.userId], references: [users.id] }),
  order: one(orders, { fields: [paymentAttempts.orderId], references: [orders.id] })
}));

// src/db/poolResilience.ts
var TRANSIENT_PG_CODES = /* @__PURE__ */ new Set([
  "57P01",
  // admin_shutdown (e.g., scale-to-zero or maintenance)
  "57P02",
  // crash_shutdown
  "57P03",
  // cannot_connect_now
  "08000",
  // connection_exception
  "08003",
  // connection_does_not_exist
  "08006"
  // connection_failure
]);
var TRANSIENT_NET_CODES = /* @__PURE__ */ new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "EPIPE",
  "ECONNREFUSED",
  "ENOTFOUND"
]);
var TRANSIENT_MESSAGE_PATTERNS = [
  /connection terminated unexpectedly/i,
  /connection terminated/i,
  /server closed the connection unexpectedly/i,
  /client has encountered a connection error/i,
  /socket hang up/i
];
function isTransientIdlePoolError(err) {
  if (!err || typeof err !== "object") {
    return false;
  }
  const record = err;
  const code = typeof record.code === "string" ? record.code : "";
  if (TRANSIENT_PG_CODES.has(code) || TRANSIENT_NET_CODES.has(code)) {
    return true;
  }
  const message = typeof record.message === "string" ? record.message : "";
  if (TRANSIENT_MESSAGE_PATTERNS.some((pattern) => pattern.test(message))) {
    return true;
  }
  if (record.cause && record.cause !== err) {
    return isTransientIdlePoolError(record.cause);
  }
  return false;
}

// src/db/index.ts
function getConnectionString() {
  const raw = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_PRISMA_URL || "";
  const cleaned = raw.trim().replace(/^["']|["']$/g, "");
  return cleaned || void 0;
}
var isDatabaseConfigured = Boolean(getConnectionString() || process.env.SQL_HOST);
var createPool = () => {
  if (!global._postgresPool) {
    const connectionString = getConnectionString();
    const isServerless = Boolean(process.env.VERCEL);
    const commonPoolOptions = {
      max: isServerless ? 5 : 10,
      idleTimeoutMillis: 1e4,
      connectionTimeoutMillis: 15e3,
      statement_timeout: 15e3,
      keepAlive: true,
      keepAliveInitialDelayMillis: 1e4,
      allowExitOnIdle: isServerless
    };
    if (connectionString) {
      const isLocal = connectionString.includes("localhost") || connectionString.includes("127.0.0.1") || connectionString.includes("sslmode=disable");
      global._postgresPool = new Pool({
        connectionString,
        ssl: isLocal ? void 0 : { rejectUnauthorized: false },
        ...commonPoolOptions
      });
    } else {
      global._postgresPool = new Pool({
        host: process.env.SQL_HOST,
        port: process.env.SQL_PORT ? Number(process.env.SQL_PORT) : void 0,
        user: process.env.SQL_USER,
        password: process.env.SQL_PASSWORD,
        database: process.env.SQL_DB_NAME,
        ...commonPoolOptions
      });
    }
    global._postgresPool.on("error", (err) => {
      if (isTransientIdlePoolError(err)) {
        return;
      }
      console.error("SQL pool client error:", err instanceof Error ? err.message : String(err));
    });
  }
  return global._postgresPool;
};
var pool = createPool();
var db = drizzle(pool, { schema: schema_exports });

// src/db/seed.ts
import { count, eq, sql } from "drizzle-orm";

// src/server/paymentCrypto.ts
import crypto from "node:crypto";
function assertTestModeRazorpayKey(keyId) {
  const trimmed = keyId.trim();
  if (!trimmed) {
    return { valid: false, reason: "RAZORPAY_KEY_ID is empty" };
  }
  if (trimmed.startsWith("rzp_live_")) {
    return {
      valid: false,
      reason: "Live Razorpay keys (rzp_live_*) are strictly disabled. Use a Test Mode key (rzp_test_*)."
    };
  }
  if (!trimmed.startsWith("rzp_test_")) {
    return {
      valid: false,
      reason: "Invalid Razorpay Test Mode key prefix. Expected rzp_test_*."
    };
  }
  return { valid: true };
}
function signRazorpayPayload(razorpayOrderId, razorpayPaymentId, secret) {
  return crypto.createHmac("sha256", secret).update(`${razorpayOrderId}|${razorpayPaymentId}`).digest("hex");
}
function verifyRazorpaySignature(razorpayOrderId, razorpayPaymentId, providedSignature, secret) {
  if (!razorpayOrderId || !razorpayPaymentId || !providedSignature || !secret) {
    return false;
  }
  const expected = signRazorpayPayload(razorpayOrderId, razorpayPaymentId, secret);
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(providedSignature.trim(), "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}
function verifyRazorpayWebhookSignature(rawBody, providedSignature, webhookSecret) {
  if (!providedSignature || !webhookSecret) {
    return false;
  }
  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const providedBuf = Buffer.from(providedSignature.trim(), "utf8");
  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}
function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) {
    return false;
  }
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) {
    return false;
  }
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}
function hashSessionToken(rawToken) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}
function evaluatePaymentTransition(currentStatus, hasOrder, event) {
  if (currentStatus === "succeeded" || hasOrder) {
    return { action: "duplicate_already_confirmed" };
  }
  switch (event.type) {
    case "signature_invalid":
      return {
        action: "mark_uncertain",
        nextStatus: "uncertain",
        reason: "Payment signature verification failed on the server."
      };
    case "gateway_captured":
      return {
        action: "confirm_order",
        nextStatus: "succeeded"
      };
    case "gateway_pending":
      return {
        action: "mark_pending",
        nextStatus: "pending"
      };
    case "gateway_failed":
      return {
        action: "mark_failed",
        nextStatus: "failed",
        reason: event.reason || "Payment was declined by the payment provider."
      };
    case "customer_cancelled":
      return {
        action: "mark_cancelled",
        nextStatus: "cancelled",
        reason: "Payment was cancelled before completion."
      };
  }
}

// src/db/seed.ts
var HERO_IMAGE = "/src/assets/images/hero_kova_collection_1795282144091.jpg";
var SEED_CATEGORIES = [
  {
    name: "Lighting",
    slug: "lighting",
    description: "Sculptural spun-metal and opal-glass desk and ambient lamps.",
    sortOrder: 1
  },
  {
    name: "Tableware",
    slug: "tableware",
    description: "Hand-cast speckled stoneware carafes, cups, and daily vessels.",
    sortOrder: 2
  },
  {
    name: "Desk Objects",
    slug: "desk-objects",
    description: "Milled aluminum catchalls, solid brass instruments, and weighted tools.",
    sortOrder: 3
  },
  {
    name: "Carry & Soft",
    slug: "carry-soft",
    description: "Heavyweight unbleached canvas totes and loom-woven wool-cotton textiles.",
    sortOrder: 4
  }
];
var SEED_PRODUCTS = [
  {
    categorySlug: "lighting",
    name: "Arc Desk Lamp",
    slug: "arc-desk-lamp",
    sku: "KV-LGT-01",
    summary: "Spun-aluminum matte dome shade on a powder-coated charcoal steel column.",
    description: "Designed around a generous hemispherical reflector that casts soft, glare-free pools across a work surface. Spun from 2mm aluminum in a tactile chalk-stone finish and anchored by a weighted matte charcoal steel base with braided textile cord and inline dimmer.",
    priceMinor: 68e4,
    stock: 14,
    images: [
      "/src/assets/images/product_arc_lamp_1795282162126.jpg",
      HERO_IMAGE
    ],
    materials: "Spun aluminum, powder-coated steel, braided linen cord",
    dimensions: "\xD8 28 cm \xD7 H 41 cm \xB7 2.4 kg",
    isVisible: true,
    isFeatured: true
  },
  {
    categorySlug: "tableware",
    name: "Fluted Stoneware Carafe",
    slug: "fluted-stoneware-carafe",
    sku: "KV-TBL-01",
    summary: "Architectural ribbed porcelain water vessel finished in satin oatmeal glaze.",
    description: "Slip-cast in small studio runs with crisp vertical fluting for an effortless grip even when chilled. Fired to vitrification at 1240\xB0C with an iron-flecked matte exterior and food-safe clear satin interior glaze. Holds 1.1 liters.",
    priceMinor: 295e3,
    stock: 22,
    images: [
      "/src/assets/images/product_stoneware_carafe_1795282144095.jpg",
      HERO_IMAGE
    ],
    materials: "High-fired speckled stoneware clay, lead-free mineral glaze",
    dimensions: "\xD8 11.5 cm \xD7 H 25 cm \xB7 1.1 L capacity",
    isVisible: true,
    isFeatured: true
  },
  {
    categorySlug: "desk-objects",
    name: "Monolith Valet Tray",
    slug: "monolith-valet-tray",
    sku: "KV-DSK-01",
    summary: "CNC-milled solid 6061 aluminum organizer in bead-blasted matte charcoal.",
    description: "Carved from a single billet of aerospace aluminum with four sculpted pockets sized for watches, keys, fountain pens, and daily clips. Subtle concentric toolpaths catch ambient light while a recessed cork foot protects timber and stone desktops.",
    priceMinor: 24e4,
    stock: 18,
    images: [
      "/src/assets/images/product_monolith_tray_1795282143935.jpg",
      HERO_IMAGE
    ],
    materials: "Bead-blasted 6061-T6 anodized aluminum, natural Portuguese cork base",
    dimensions: "24 cm \xD7 16 cm \xD7 2.2 cm \xB7 680 g",
    isVisible: true,
    isFeatured: true
  },
  {
    categorySlug: "tableware",
    name: "Stacking Espresso Duo",
    slug: "stacking-espresso-duo",
    sku: "KV-TBL-02",
    summary: "Pair of thick-walled speckled stoneware espresso cups with raw basalt foot.",
    description: "Engineered to retain heat and nest cleanly on an espresso machine warmer tray. Each cup pairs our warm speckled glaze above an unglazed raw charcoal stoneware base for tactile contrast in the hand.",
    priceMinor: 185e3,
    stock: 30,
    images: [
      "/src/assets/images/product_espresso_duo_1795282144243.jpg",
      "/src/assets/images/product_stoneware_carafe_1795282144095.jpg"
    ],
    materials: "Dual-clay speckled stoneware, dishwasher and microwave safe",
    dimensions: "\xD8 6.8 cm \xD7 H 6.2 cm \xB7 110 ml each (set of 2)",
    isVisible: true,
    isFeatured: false
  },
  {
    categorySlug: "lighting",
    name: "Orb Ambient Table Lamp",
    slug: "orb-ambient-table-lamp",
    sku: "KV-LGT-02",
    summary: "Mouth-blown frosted opal glass globe seated on raw cleft basalt stone.",
    description: "Balances luminous lightness against geological weight. A triple-layer acid-etched glass diffuser rests flush inside a hand-turned dark basalt cylinder, radiating warm 2700K ambient light for bedside tables, bookshelves, and quiet corners.",
    priceMinor: 54e4,
    stock: 9,
    images: [
      "/src/assets/images/product_orb_lamp_1795282144335.jpg",
      "/src/assets/images/product_arc_lamp_1795282162126.jpg"
    ],
    materials: "Mouth-blown opal glass, natural carved basalt stone, 2700K LED bulb included",
    dimensions: "\xD8 18 cm \xD7 H 24 cm \xB7 3.1 kg",
    isVisible: true,
    isFeatured: true
  },
  {
    categorySlug: "carry-soft",
    name: "Studio Heavy Canvas Tote",
    slug: "studio-heavy-canvas-tote",
    sku: "KV-CRY-01",
    summary: "Structured 18oz unbleached cotton duck carryall with dual-drop charcoal webbing.",
    description: "Built to stand upright on its own while loading laptops, sketchbooks, or studio samples. Sewn from raw Japanese-weight 18oz cotton canvas with reinforced boxed bottom, interior suspended 16-inch sleeve, and continuous charcoal cotton straps.",
    priceMinor: 32e4,
    stock: 16,
    images: [
      "/src/assets/images/product_canvas_tote_1795282144104.jpg",
      "/src/assets/images/product_woven_throw_1795282143744.jpg"
    ],
    materials: "18oz unbleached cotton duck, 38mm heavy cotton webbing, brass rivets",
    dimensions: "42 cm \xD7 34 cm \xD7 16 cm \xB7 22 L volume",
    isVisible: true,
    isFeatured: false
  },
  {
    categorySlug: "desk-objects",
    name: "Weighted Brass Pen & Rest",
    slug: "weighted-brass-pen-rest",
    sku: "KV-DSK-02",
    summary: "Precision-turned uncoated solid brass rollerball with angled charcoal stone plinth.",
    description: "Machined from solid C36000 brass rod that deepens into a personal patina over years of daily writing. Balanced forward for effortless strokes and docked at 45 degrees inside a chamfered dark stone block. Accepts standard Schmidt P8126 refills.",
    priceMinor: 365e3,
    stock: 11,
    images: [
      "/src/assets/images/product_brass_pen_1795282144045.jpg",
      "/src/assets/images/product_monolith_tray_1795282143935.jpg"
    ],
    materials: "Uncoated solid C36000 brass, honed dark limestone stand",
    dimensions: "Pen 13.8 cm (58 g) \xB7 Stand 7.5 cm \xD7 5 cm \xD7 5.2 cm",
    isVisible: true,
    isFeatured: false
  },
  {
    categorySlug: "carry-soft",
    name: "Woven Ribbed Throw",
    slug: "woven-ribbed-throw",
    sku: "KV-CRY-02",
    summary: "Heavyweight cotton-merino ribbed blanket with architectural charcoal grid lines.",
    description: "Loom-knitted in a lofty fisherman rib that drapes with reassuring weight without overheating. Yarn-dyed in raw stone oat and deep obsidian stripes for an understated graphic accent across sofas and reading chairs.",
    priceMinor: 49e4,
    stock: 7,
    images: [
      "/src/assets/images/product_woven_throw_1795282143744.jpg",
      "/src/assets/images/product_canvas_tote_1795282144104.jpg"
    ],
    materials: "70% combed organic cotton, 30% extrafine merino wool",
    dimensions: "140 cm \xD7 190 cm \xB7 1.35 kg",
    isVisible: true,
    isFeatured: false
  }
];
var seedPromise = null;
async function ensureSchemaTables() {
  try {
    const check = await db.execute(sql`
      SELECT
        to_regclass('public.users') AS users_tbl,
        to_regclass('public.products') AS products_tbl,
        to_regclass('public.orders') AS orders_tbl,
        to_regclass('public.newsletter_subscribers') AS newsletter_tbl,
        to_regclass('public.suppliers') AS suppliers_tbl,
        to_regclass('public.supplier_products') AS supplier_products_tbl,
        EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_schema = 'public'
            AND table_name = 'products'
            AND column_name = 'supplier_id'
        ) AS has_supplier_col
    `);
    const row = check.rows?.[0];
    if (row?.users_tbl && row?.products_tbl && row?.orders_tbl && row?.newsletter_tbl && row?.suppliers_tbl && row?.supplier_products_tbl && row?.has_supplier_col) {
      return;
    }
  } catch {
  }
  try {
    await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "users" (
      "id" serial PRIMARY KEY NOT NULL,
      "uid" text NOT NULL UNIQUE,
      "email" text NOT NULL UNIQUE,
      "name" text NOT NULL,
      "password_hash" text,
      "role" text DEFAULT 'customer' NOT NULL,
      "auth_provider" text DEFAULT 'email' NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);
    await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "user_sessions" (
      "id" serial PRIMARY KEY NOT NULL,
      "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE cascade,
      "token_hash" text NOT NULL UNIQUE,
      "expires_at" timestamp NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL
    );
  `);
    await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "categories" (
      "id" serial PRIMARY KEY NOT NULL,
      "name" text NOT NULL,
      "slug" text NOT NULL UNIQUE,
      "description" text DEFAULT '' NOT NULL,
      "sort_order" integer DEFAULT 0 NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);
    await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "products" (
      "id" serial PRIMARY KEY NOT NULL,
      "category_id" integer REFERENCES "categories"("id") ON DELETE set null,
      "name" text NOT NULL,
      "slug" text NOT NULL UNIQUE,
      "sku" text NOT NULL UNIQUE,
      "summary" text NOT NULL,
      "description" text NOT NULL,
      "price_minor" integer NOT NULL,
      "currency" text DEFAULT 'INR' NOT NULL,
      "stock" integer DEFAULT 0 NOT NULL,
      "images" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "materials" text DEFAULT '' NOT NULL,
      "dimensions" text DEFAULT '' NOT NULL,
      "is_visible" boolean DEFAULT true NOT NULL,
      "is_featured" boolean DEFAULT false NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);
    await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "carts" (
      "id" serial PRIMARY KEY NOT NULL,
      "user_id" integer UNIQUE REFERENCES "users"("id") ON DELETE cascade,
      "guest_token" text UNIQUE,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);
    await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "cart_items" (
      "id" serial PRIMARY KEY NOT NULL,
      "cart_id" integer NOT NULL REFERENCES "carts"("id") ON DELETE cascade,
      "product_id" integer NOT NULL REFERENCES "products"("id") ON DELETE cascade,
      "quantity" integer DEFAULT 1 NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);
    await db.execute(sql`
    CREATE UNIQUE INDEX IF NOT EXISTS "cart_items_cart_product_idx"
      ON "cart_items" USING btree ("cart_id", "product_id");
  `);
    await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "orders" (
      "id" serial PRIMARY KEY NOT NULL,
      "order_number" text NOT NULL UNIQUE,
      "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE restrict,
      "payment_method" text DEFAULT 'online' NOT NULL,
      "payment_status" text DEFAULT 'paid' NOT NULL,
      "fulfilment_status" text DEFAULT 'confirmed' NOT NULL,
      "subtotal_minor" integer NOT NULL,
      "shipping_minor" integer NOT NULL,
      "tax_minor" integer NOT NULL,
      "total_minor" integer NOT NULL,
      "currency" text DEFAULT 'INR' NOT NULL,
      "shipping_name" text NOT NULL,
      "shipping_email" text NOT NULL,
      "shipping_phone" text NOT NULL,
      "shipping_address" text NOT NULL,
      "shipping_city" text NOT NULL,
      "shipping_postal_code" text NOT NULL,
      "shipping_country" text DEFAULT 'India' NOT NULL,
      "tracking_note" text DEFAULT '' NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);
    await db.execute(sql`
    ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "payment_method" text DEFAULT 'online' NOT NULL;
  `);
    await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "order_items" (
      "id" serial PRIMARY KEY NOT NULL,
      "order_id" integer NOT NULL REFERENCES "orders"("id") ON DELETE cascade,
      "product_id" integer REFERENCES "products"("id") ON DELETE set null,
      "product_name" text NOT NULL,
      "product_sku" text NOT NULL,
      "product_image" text DEFAULT '' NOT NULL,
      "unit_price_minor" integer NOT NULL,
      "quantity" integer NOT NULL,
      "line_total_minor" integer NOT NULL
    );
  `);
    await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "payment_attempts" (
      "id" serial PRIMARY KEY NOT NULL,
      "idempotency_key" text NOT NULL UNIQUE,
      "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE restrict,
      "order_id" integer UNIQUE REFERENCES "orders"("id") ON DELETE set null,
      "provider" text NOT NULL,
      "provider_order_id" text NOT NULL UNIQUE,
      "provider_payment_id" text UNIQUE,
      "status" text DEFAULT 'created' NOT NULL,
      "amount_minor" integer NOT NULL,
      "subtotal_minor" integer NOT NULL,
      "shipping_minor" integer NOT NULL,
      "tax_minor" integer NOT NULL,
      "currency" text DEFAULT 'INR' NOT NULL,
      "cart_snapshot" jsonb NOT NULL,
      "shipping_details" jsonb NOT NULL,
      "failure_reason" text,
      "verified_at" timestamp,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);
    await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "newsletter_subscribers" (
      "id" serial PRIMARY KEY NOT NULL,
      "email" text NOT NULL UNIQUE,
      "source" text DEFAULT 'footer' NOT NULL,
      "subscribed_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);
    await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "suppliers" (
      "id" serial PRIMARY KEY NOT NULL,
      "user_id" integer NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE cascade,
      "company_name" text NOT NULL,
      "contact_name" text NOT NULL,
      "phone" text DEFAULT '' NOT NULL,
      "gst_number" text DEFAULT '' NOT NULL,
      "warehouse_city" text DEFAULT '' NOT NULL,
      "payout_note" text DEFAULT '' NOT NULL,
      "status" text DEFAULT 'active' NOT NULL,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);
    await db.execute(sql`
    ALTER TABLE "products" ADD COLUMN IF NOT EXISTS "supplier_id" integer REFERENCES "suppliers"("id") ON DELETE set null;
  `);
    await db.execute(sql`
    CREATE TABLE IF NOT EXISTS "supplier_products" (
      "id" serial PRIMARY KEY NOT NULL,
      "supplier_id" integer NOT NULL REFERENCES "suppliers"("id") ON DELETE cascade,
      "linked_product_id" integer REFERENCES "products"("id") ON DELETE set null,
      "category_id" integer REFERENCES "categories"("id") ON DELETE set null,
      "name" text NOT NULL,
      "sku" text NOT NULL,
      "summary" text DEFAULT '' NOT NULL,
      "description" text DEFAULT '' NOT NULL,
      "cost_minor" integer NOT NULL,
      "proposed_price_minor" integer NOT NULL,
      "approved_price_minor" integer,
      "stock" integer DEFAULT 0 NOT NULL,
      "moq" integer DEFAULT 1 NOT NULL,
      "lead_time_days" integer DEFAULT 7 NOT NULL,
      "materials" text DEFAULT '' NOT NULL,
      "dimensions" text DEFAULT '' NOT NULL,
      "images" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "status" text DEFAULT 'draft' NOT NULL,
      "admin_note" text DEFAULT '' NOT NULL,
      "submitted_at" timestamp,
      "reviewed_at" timestamp,
      "created_at" timestamp DEFAULT now() NOT NULL,
      "updated_at" timestamp DEFAULT now() NOT NULL
    );
  `);
    await db.execute(sql`
    CREATE INDEX IF NOT EXISTS "supplier_products_supplier_idx"
      ON "supplier_products" USING btree ("supplier_id", "status");
  `);
  } catch (err) {
    const code = err?.cause?.code ?? err?.code;
    if (code !== "42501") {
      throw err;
    }
  }
}
async function runSeedInternal() {
  await ensureSchemaTables();
  await db.update(users).set({ passwordHash: null, updatedAt: /* @__PURE__ */ new Date() }).where(eq(users.uid, "local_seed_admin_kova"));
  const seedAdminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  const seedAdminPassword = process.env.SEED_ADMIN_PASSWORD?.trim();
  if (seedAdminEmail && seedAdminPassword && seedAdminPassword.length >= 12) {
    await db.insert(users).values({
      uid: "env_seed_admin_kova",
      email: seedAdminEmail,
      name: "KOVA Studio Admin",
      passwordHash: hashPassword(seedAdminPassword),
      role: "admin",
      authProvider: "email"
    }).onConflictDoNothing();
  }
  const [{ value: catCount }] = await db.select({ value: count() }).from(categories);
  if (Number(catCount) === 0) {
    for (const cat of SEED_CATEGORIES) {
      await db.insert(categories).values(cat).onConflictDoNothing();
    }
  }
  const [{ value: prodCount }] = await db.select({ value: count() }).from(products);
  if (Number(prodCount) === 0) {
    const allCats = await db.select().from(categories);
    const catBySlug = new Map(allCats.map((c) => [c.slug, c.id]));
    for (const item of SEED_PRODUCTS) {
      await db.insert(products).values({
        categoryId: catBySlug.get(item.categorySlug) ?? null,
        name: item.name,
        slug: item.slug,
        sku: item.sku,
        summary: item.summary,
        description: item.description,
        priceMinor: item.priceMinor,
        currency: "INR",
        stock: item.stock,
        images: item.images,
        materials: item.materials,
        dimensions: item.dimensions,
        isVisible: item.isVisible,
        isFeatured: item.isFeatured
      }).onConflictDoNothing();
    }
  }
}
async function ensureSeeded() {
  if (!seedPromise) {
    seedPromise = runSeedInternal().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}
function getAdminEmailAllowlist() {
  const configured = (process.env.ADMIN_EMAILS || "pratham28may2007@gmail.com").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
  return new Set(configured);
}
async function getUserByEmail(email) {
  const rows = await db.select().from(users).where(eq(users.email, email.toLowerCase())).limit(1);
  return rows[0] ?? null;
}

// src/lib/commerce.ts
var FREE_SHIPPING_THRESHOLD_MINOR = 5e5;
var STANDARD_SHIPPING_MINOR = 25e3;
var TAX_RATE_BPS = 1200;
var COD_MAX_ORDER_MINOR = 5e6;
var PAYMENT_STATUSES = ["paid", "cod_pending", "refunded"];
var FULFILMENT_STATUSES = [
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled"
];
function formatCurrency(amountMinor, currency = "INR") {
  const major = amountMinor / 100;
  const hasFraction = amountMinor % 100 !== 0;
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: hasFraction ? 2 : 0
    }).format(major);
  } catch {
    return `${currency} ${major.toFixed(hasFraction ? 2 : 0)}`;
  }
}
function calculateCartTotals(items) {
  const subtotalMinor = items.reduce((sum, item) => {
    const qty = Math.max(0, Math.floor(item.quantity));
    const unit = Math.max(0, Math.floor(item.unitPriceMinor));
    return sum + unit * qty;
  }, 0);
  if (subtotalMinor === 0) {
    return {
      subtotalMinor: 0,
      shippingMinor: 0,
      taxMinor: 0,
      totalMinor: 0,
      freeShippingThresholdMinor: FREE_SHIPPING_THRESHOLD_MINOR,
      remainingForFreeShippingMinor: FREE_SHIPPING_THRESHOLD_MINOR
    };
  }
  const shippingMinor = subtotalMinor >= FREE_SHIPPING_THRESHOLD_MINOR ? 0 : STANDARD_SHIPPING_MINOR;
  const taxMinor = Math.round(subtotalMinor * TAX_RATE_BPS / 1e4);
  const totalMinor = subtotalMinor + shippingMinor + taxMinor;
  const remainingForFreeShippingMinor = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD_MINOR - subtotalMinor
  );
  return {
    subtotalMinor,
    shippingMinor,
    taxMinor,
    totalMinor,
    freeShippingThresholdMinor: FREE_SHIPPING_THRESHOLD_MINOR,
    remainingForFreeShippingMinor
  };
}
function mergeGuestAndUserCartItems(userItems, guestItems, stockByProductId) {
  const combined = /* @__PURE__ */ new Map();
  for (const item of userItems) {
    if (item.quantity > 0) {
      combined.set(item.productId, (combined.get(item.productId) ?? 0) + Math.floor(item.quantity));
    }
  }
  for (const item of guestItems) {
    if (item.quantity > 0) {
      combined.set(item.productId, (combined.get(item.productId) ?? 0) + Math.floor(item.quantity));
    }
  }
  const merged = [];
  for (const [productId, rawQty] of combined.entries()) {
    const meta = stockByProductId[productId];
    if (!meta || !meta.isVisible || meta.stock <= 0) {
      continue;
    }
    const clampedQty = Math.min(rawQty, meta.stock);
    if (clampedQty > 0) {
      merged.push({ productId, quantity: clampedQty });
    }
  }
  return merged.sort((a, b) => a.productId - b.productId);
}
function validateStockForCheckout(items) {
  const issues = [];
  for (const item of items) {
    if (!item.isVisible) {
      issues.push({
        productId: item.productId,
        name: item.name,
        requested: item.quantity,
        available: 0,
        reason: "unavailable"
      });
    } else if (item.availableStock <= 0) {
      issues.push({
        productId: item.productId,
        name: item.name,
        requested: item.quantity,
        available: 0,
        reason: "out_of_stock"
      });
    } else if (item.quantity > item.availableStock) {
      issues.push({
        productId: item.productId,
        name: item.name,
        requested: item.quantity,
        available: item.availableStock,
        reason: "insufficient_stock"
      });
    }
  }
  if (issues.length > 0) {
    return { ok: false, issues };
  }
  return { ok: true };
}
function slugify(input) {
  return input.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}
function isValidFulfilmentStatus(value) {
  return FULFILMENT_STATUSES.includes(value);
}
function isValidPaymentStatus(value) {
  return PAYMENT_STATUSES.includes(value);
}
function isCodEligible(totalMinor) {
  if (totalMinor <= 0) {
    return { ok: false, reason: "Your cart is empty." };
  }
  if (totalMinor > COD_MAX_ORDER_MINOR) {
    return {
      ok: false,
      reason: `Cash on Delivery is available for orders up to ${formatCurrency(COD_MAX_ORDER_MINOR, "INR")}.`
    };
  }
  return { ok: true };
}

// src/middleware/auth.ts
import crypto3 from "node:crypto";
import { and, eq as eq2, gt } from "drizzle-orm";

// src/lib/firebase-admin.ts
import crypto2 from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
var AUTH_APP_NAME = "kova-firebase-auth";
var GOOGLE_X509_CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";
var cachedAuth = null;
var cachedCerts = null;
function resolveFirebaseProjectId() {
  if (process.env.FIREBASE_PROJECT_ID && process.env.FIREBASE_PROJECT_ID.trim()) {
    return process.env.FIREBASE_PROJECT_ID.trim();
  }
  let dir = process.cwd();
  try {
    dir = path.dirname(fileURLToPath(import.meta.url));
  } catch {
  }
  const candidates = [
    path.resolve(dir, "../../firebase-applet-config.json"),
    path.resolve(dir, "../firebase-applet-config.json"),
    path.resolve(process.cwd(), "firebase-applet-config.json")
  ];
  for (const configPath of candidates) {
    try {
      if (fs.existsSync(configPath)) {
        const parsed = JSON.parse(fs.readFileSync(configPath, "utf8"));
        const projectId = parsed.projectId?.trim();
        if (projectId && projectId !== "remixed-project-id") {
          return projectId;
        }
      }
    } catch {
    }
  }
  return void 0;
}
function decodeBase64UrlJson(segment) {
  const padded = segment.replace(/-/g, "+").replace(/_/g, "/");
  const json = Buffer.from(padded, "base64").toString("utf8");
  return JSON.parse(json);
}
function parseMaxAgeSeconds(cacheControl) {
  if (!cacheControl) return 3600;
  const match = cacheControl.match(/max-age=(\d+)/i);
  if (!match) return 3600;
  const parsed = Number.parseInt(match[1], 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 3600;
}
async function fetchGooglePublicCerts() {
  const now = Date.now();
  if (cachedCerts && now < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const response = await fetch(GOOGLE_X509_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch Google public certificates (${response.status}).`);
  }
  const certs = await response.json();
  const maxAgeSec = parseMaxAgeSeconds(response.headers.get("cache-control"));
  cachedCerts = {
    certs,
    expiresAt: now + maxAgeSec * 1e3
  };
  return certs;
}
function verifyFirebaseJwtWithCerts(idToken, projectId, certs, nowSec = Math.floor(Date.now() / 1e3)) {
  const parts = idToken.split(".");
  if (parts.length !== 3) {
    throw new Error("Malformed Firebase ID token.");
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson(headerB64);
  if (header.alg !== "RS256") {
    throw new Error(`Unexpected Firebase ID token algorithm: ${String(header.alg)}`);
  }
  if (!header.kid || !certs[header.kid]) {
    throw new Error('Firebase ID token signing key ("kid") is not recognized.');
  }
  const payload = decodeBase64UrlJson(payloadB64);
  const signingInput = `${headerB64}.${payloadB64}`;
  const signature = Buffer.from(sigB64.replace(/-/g, "+").replace(/_/g, "/"), "base64");
  const verifier = crypto2.createVerify("RSA-SHA256");
  verifier.update(signingInput);
  verifier.end();
  const isSignatureValid = verifier.verify(certs[header.kid], signature);
  if (!isSignatureValid) {
    throw new Error("Firebase ID token signature verification failed.");
  }
  const expectedIssuer = `https://securetoken.google.com/${projectId}`;
  if (payload.aud !== projectId) {
    throw new Error(
      `Firebase ID token audience mismatch (expected "${projectId}", got "${String(payload.aud)}").`
    );
  }
  if (payload.iss !== expectedIssuer) {
    throw new Error(
      `Firebase ID token issuer mismatch (expected "${expectedIssuer}", got "${String(payload.iss)}").`
    );
  }
  const sub = payload.sub;
  if (typeof sub !== "string" || sub.length === 0 || sub.length > 128) {
    throw new Error('Firebase ID token subject ("sub") is invalid.');
  }
  const exp = typeof payload.exp === "number" ? payload.exp : 0;
  const iat = typeof payload.iat === "number" ? payload.iat : 0;
  const authTime = typeof payload.auth_time === "number" ? payload.auth_time : 0;
  const clockSkewSec = 300;
  if (exp <= nowSec - clockSkewSec) {
    throw new Error("Firebase ID token has expired.");
  }
  if (iat > nowSec + clockSkewSec) {
    throw new Error("Firebase ID token was issued in the future.");
  }
  if (authTime > nowSec + clockSkewSec) {
    throw new Error("Firebase ID token auth_time is in the future.");
  }
  return {
    ...payload,
    uid: sub,
    sub,
    aud: projectId,
    iss: expectedIssuer,
    exp,
    iat,
    auth_time: authTime
  };
}
async function getAdminAuth() {
  if (cachedAuth) {
    return cachedAuth;
  }
  const projectId = resolveFirebaseProjectId();
  const [{ initializeApp, getApps }, { getAuth }] = await Promise.all([
    import("firebase-admin/app"),
    import("firebase-admin/auth")
  ]);
  const existingApp = getApps().find((app2) => app2.name === AUTH_APP_NAME);
  const app = existingApp ?? initializeApp(projectId ? { projectId } : void 0, AUTH_APP_NAME);
  cachedAuth = getAuth(app);
  return cachedAuth;
}
function isTokenValidationRejection(error) {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  return code === "auth/id-token-expired" || code === "auth/id-token-revoked" || code === "auth/argument-error";
}
async function verifyFirebaseIdToken(idToken) {
  const projectId = resolveFirebaseProjectId();
  try {
    const auth = await getAdminAuth();
    return await auth.verifyIdToken(idToken);
  } catch (adminError) {
    const adminMsg = adminError instanceof Error ? adminError.message : String(adminError);
    const shouldFallback = Boolean(projectId) && (!isTokenValidationRejection(adminError) || adminMsg.includes("Failed to determine project ID") || adminMsg.includes("metadata.google.internal"));
    if (!shouldFallback || !projectId) {
      throw adminError;
    }
    console.warn("Firebase Admin verifyIdToken fell back to native x509 verifier.");
    const certs = await fetchGooglePublicCerts();
    return verifyFirebaseJwtWithCerts(idToken, projectId, certs);
  }
}

// src/middleware/auth.ts
var SESSION_COOKIE_NAME = "kova_session";
var SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14;
var MUTATING_METHODS = /* @__PURE__ */ new Set(["POST", "PUT", "PATCH", "DELETE"]);
function isSecureRequest(req) {
  const proto = String(req.headers["x-forwarded-proto"] || req.protocol || "").toLowerCase();
  return req.secure || proto.split(",")[0].trim() === "https";
}
function setSessionCookie(req, res, rawToken) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(rawToken)}`,
    "Path=/",
    `Max-Age=${SESSION_MAX_AGE_SECONDS}`,
    "HttpOnly"
  ];
  if (isSecureRequest(req)) {
    parts.push("Secure", "SameSite=None", "Partitioned");
  } else {
    parts.push("SameSite=Lax");
  }
  res.append("Set-Cookie", parts.join("; "));
}
function clearSessionCookie(req, res) {
  const parts = [`${SESSION_COOKIE_NAME}=`, "Path=/", "Max-Age=0", "HttpOnly"];
  if (isSecureRequest(req)) {
    parts.push("Secure", "SameSite=None", "Partitioned");
  } else {
    parts.push("SameSite=Lax");
  }
  res.append("Set-Cookie", parts.join("; "));
}
function parseSessionCookie(req) {
  const cookieHeader = req.headers.cookie;
  if (!cookieHeader || typeof cookieHeader !== "string") return null;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    if (name !== SESSION_COOKIE_NAME) continue;
    const raw = part.slice(idx + 1).trim();
    if (!raw) return null;
    try {
      const decoded = decodeURIComponent(raw);
      return decoded.startsWith("ksess_") ? decoded : null;
    } catch {
      return null;
    }
  }
  return null;
}
function isTrustedCookieOrigin(req) {
  if (!MUTATING_METHODS.has(req.method.toUpperCase())) {
    return true;
  }
  if (req.headers["x-requested-with"] === "fetch") {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers["x-forwarded-host"] || req.headers.host || "").toString().split(",")[0].trim().toLowerCase();
  if (!origin || !host) return false;
  try {
    return new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}
function extractAuthToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice("Bearer ".length).trim();
    if (bearer) {
      return { token: bearer, fromCookie: false };
    }
  }
  const cookieToken = parseSessionCookie(req);
  if (cookieToken && isTrustedCookieOrigin(req)) {
    return { token: cookieToken, fromCookie: true };
  }
  return { token: null, fromCookie: false };
}
async function createSessionForUser(userId) {
  const rawToken = `ksess_${crypto3.randomBytes(32).toString("hex")}`;
  const tokenHash = hashSessionToken(rawToken);
  const expiresAt = new Date(Date.now() + 1e3 * SESSION_MAX_AGE_SECONDS);
  try {
    await db.insert(userSessions).values({
      userId,
      tokenHash,
      expiresAt
    });
    return rawToken;
  } catch (error) {
    console.error("Failed to create user session:", error);
    throw new Error("Unable to create authentication session.", { cause: error });
  }
}
async function revokeSessionToken(rawToken) {
  if (!rawToken.startsWith("ksess_")) {
    return;
  }
  const tokenHash = hashSessionToken(rawToken);
  try {
    await db.delete(userSessions).where(eq2(userSessions.tokenHash, tokenHash));
  } catch (error) {
    console.error("Failed to revoke session token:", error);
  }
}
async function upsertGoogleUser(uid, email, name, emailVerified = false) {
  const normalizedEmail = email.trim().toLowerCase();
  const displayName = name.trim() || normalizedEmail.split("@")[0] || "Customer";
  const adminAllowlist = getAdminEmailAllowlist();
  const shouldBeAdmin = emailVerified === true && adminAllowlist.has(normalizedEmail);
  try {
    const existingByUid = await db.select().from(users).where(eq2(users.uid, uid)).limit(1);
    if (existingByUid[0]) {
      const targetRole = shouldBeAdmin ? "admin" : existingByUid[0].role;
      const [updated] = await db.update(users).set({
        name: displayName,
        role: targetRole,
        authProvider: "google",
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq2(users.id, existingByUid[0].id)).returning();
      return {
        id: updated.id,
        uid: updated.uid,
        email: updated.email,
        name: updated.name,
        role: updated.role,
        authProvider: updated.authProvider
      };
    }
    const existingByEmail = emailVerified ? await db.select().from(users).where(eq2(users.email, normalizedEmail)).limit(1) : [];
    if (existingByEmail[0]) {
      const targetRole = shouldBeAdmin ? "admin" : existingByEmail[0].role;
      const [updated] = await db.update(users).set({
        uid,
        name: displayName,
        role: targetRole,
        authProvider: "google",
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq2(users.id, existingByEmail[0].id)).returning();
      return {
        id: updated.id,
        uid: updated.uid,
        email: updated.email,
        name: updated.name,
        role: updated.role,
        authProvider: updated.authProvider
      };
    }
    const [inserted] = await db.insert(users).values({
      uid,
      email: normalizedEmail,
      name: displayName,
      role: shouldBeAdmin ? "admin" : "customer",
      authProvider: "google"
    }).onConflictDoUpdate({
      target: users.uid,
      set: {
        email: normalizedEmail,
        name: displayName,
        authProvider: "google",
        updatedAt: /* @__PURE__ */ new Date()
      }
    }).returning();
    return {
      id: inserted.id,
      uid: inserted.uid,
      email: inserted.email,
      name: inserted.name,
      role: inserted.role,
      authProvider: inserted.authProvider
    };
  } catch (error) {
    console.error("Failed to upsert Google user:", error);
    throw new Error("Unable to synchronize user profile.", { cause: error });
  }
}
async function resolveUserFromToken(token) {
  if (token.startsWith("ksess_")) {
    const tokenHash = hashSessionToken(token);
    const now = /* @__PURE__ */ new Date();
    const rows = await db.select({
      id: users.id,
      uid: users.uid,
      email: users.email,
      name: users.name,
      role: users.role,
      authProvider: users.authProvider
    }).from(userSessions).innerJoin(users, eq2(userSessions.userId, users.id)).where(and(eq2(userSessions.tokenHash, tokenHash), gt(userSessions.expiresAt, now))).limit(1);
    return rows[0] ?? null;
  }
  try {
    const decoded = await verifyFirebaseIdToken(token);
    const email = decoded.email || `${decoded.uid}@google.local`;
    const name = decoded.name || email.split("@")[0] || "Customer";
    return await upsertGoogleUser(decoded.uid, email, name, Boolean(decoded.email_verified));
  } catch {
    return null;
  }
}
async function optionalAuth(req, _res, next) {
  const guestHeader = req.headers["x-guest-cart-token"];
  if (typeof guestHeader === "string" && /^[a-zA-Z0-9_-]{8,80}$/.test(guestHeader)) {
    req.guestCartToken = guestHeader;
  }
  const { token } = extractAuthToken(req);
  if (token) {
    req.authToken = token;
    try {
      const user = await resolveUserFromToken(token);
      if (user) {
        req.dbUser = user;
      }
    } catch (error) {
      console.error("Optional auth verification failed:", error);
    }
  }
  next();
}
async function requireAuth(req, res, next) {
  const { token } = extractAuthToken(req);
  if (!token) {
    res.status(401).json({ error: "Authentication required. Please sign in." });
    return;
  }
  try {
    const user = await resolveUserFromToken(token);
    if (!user) {
      res.status(401).json({ error: "Session expired or invalid. Please sign in again." });
      return;
    }
    req.dbUser = user;
    req.authToken = token;
    next();
  } catch (error) {
    console.error("Error verifying auth token:", error);
    res.status(401).json({ error: "Authentication verification failed." });
  }
}
async function requireAdmin(req, res, next) {
  await requireAuth(req, res, () => {
    if (!req.dbUser || req.dbUser.role !== "admin") {
      res.status(403).json({ error: "Administrator privileges are required for this action." });
      return;
    }
    next();
  });
}
async function requireSupplier(req, res, next) {
  await requireAuth(req, res, async () => {
    if (!req.dbUser || req.dbUser.role !== "supplier") {
      res.status(403).json({ error: "Supplier account access is required for this workspace." });
      return;
    }
    try {
      const [supplier] = await db.select({
        id: suppliers.id,
        userId: suppliers.userId,
        companyName: suppliers.companyName,
        contactName: suppliers.contactName,
        status: suppliers.status
      }).from(suppliers).where(eq2(suppliers.userId, req.dbUser.id)).limit(1);
      if (!supplier) {
        res.status(403).json({
          error: "Supplier profile is not configured yet. Please contact the store administrator."
        });
        return;
      }
      if (supplier.status === "suspended") {
        res.status(403).json({
          error: "This supplier account is suspended. Please contact operations for assistance."
        });
        return;
      }
      req.supplierProfile = supplier;
      next();
    } catch (error) {
      console.error("Error verifying supplier profile:", error);
      res.status(500).json({ error: "Unable to verify supplier profile." });
    }
  });
}

// src/server/cartService.ts
import { and as and2, eq as eq3, inArray } from "drizzle-orm";
async function getOrCreateCartId(params) {
  try {
    if (params.userId) {
      const existing = await db.select({ id: carts.id }).from(carts).where(eq3(carts.userId, params.userId)).limit(1);
      if (existing[0]) {
        return existing[0].id;
      }
      const [created] = await db.insert(carts).values({ userId: params.userId }).onConflictDoNothing().returning({ id: carts.id });
      if (created) {
        return created.id;
      }
      const fallback = await db.select({ id: carts.id }).from(carts).where(eq3(carts.userId, params.userId)).limit(1);
      return fallback[0]?.id ?? null;
    }
    if (params.guestToken) {
      const existing = await db.select({ id: carts.id }).from(carts).where(eq3(carts.guestToken, params.guestToken)).limit(1);
      if (existing[0]) {
        return existing[0].id;
      }
      const [created] = await db.insert(carts).values({ guestToken: params.guestToken }).onConflictDoNothing().returning({ id: carts.id });
      if (created) {
        return created.id;
      }
      const fallback = await db.select({ id: carts.id }).from(carts).where(eq3(carts.guestToken, params.guestToken)).limit(1);
      return fallback[0]?.id ?? null;
    }
    return null;
  } catch (error) {
    console.error("Failed to resolve cart:", error);
    throw new Error("Unable to access shopping cart right now.", { cause: error });
  }
}
async function loadHydratedCart(params) {
  try {
    const empty = {
      items: [],
      itemCount: 0,
      totals: calculateCartTotals([]),
      currency: "INR",
      adjustments: []
    };
    const cartRow = params.userId ? await db.select({ id: carts.id }).from(carts).where(eq3(carts.userId, params.userId)).limit(1) : params.guestToken ? await db.select({ id: carts.id }).from(carts).where(eq3(carts.guestToken, params.guestToken)).limit(1) : [];
    if (!cartRow[0]) {
      return empty;
    }
    const rows = await db.select({
      cartItemId: cartItems.id,
      productId: products.id,
      slug: products.slug,
      name: products.name,
      sku: products.sku,
      categoryName: categories.name,
      images: products.images,
      priceMinor: products.priceMinor,
      currency: products.currency,
      stock: products.stock,
      isVisible: products.isVisible,
      quantity: cartItems.quantity
    }).from(cartItems).innerJoin(products, eq3(cartItems.productId, products.id)).leftJoin(categories, eq3(products.categoryId, categories.id)).where(eq3(cartItems.cartId, cartRow[0].id));
    const adjustments = [];
    const hydrated = [];
    for (const row of rows) {
      if (!row.isVisible || row.stock <= 0) {
        adjustments.push(`${row.name} is currently unavailable and was flagged in your bag.`);
        continue;
      }
      const effectiveQty = Math.min(row.quantity, row.stock);
      if (effectiveQty !== row.quantity) {
        adjustments.push(
          `${row.name} quantity was adjusted to ${effectiveQty} based on available studio stock.`
        );
        await db.update(cartItems).set({ quantity: effectiveQty, updatedAt: /* @__PURE__ */ new Date() }).where(eq3(cartItems.id, row.cartItemId));
      }
      hydrated.push({
        productId: row.productId,
        slug: row.slug,
        name: row.name,
        sku: row.sku,
        categoryName: row.categoryName || "Objects",
        image: row.images[0] || "",
        unitPriceMinor: row.priceMinor,
        currency: row.currency,
        stock: row.stock,
        isVisible: row.isVisible,
        quantity: effectiveQty,
        lineTotalMinor: row.priceMinor * effectiveQty
      });
    }
    hydrated.sort((a, b) => a.productId - b.productId);
    const totals = calculateCartTotals(
      hydrated.map((item) => ({
        productId: item.productId,
        unitPriceMinor: item.unitPriceMinor,
        quantity: item.quantity
      }))
    );
    const itemCount = hydrated.reduce((sum, item) => sum + item.quantity, 0);
    return {
      items: hydrated,
      itemCount,
      totals,
      currency: hydrated[0]?.currency || "INR",
      adjustments
    };
  } catch (error) {
    console.error("Failed to load cart:", error);
    throw new Error("Unable to load shopping cart.", { cause: error });
  }
}
async function upsertCartItem(params) {
  const [product] = await db.select({
    id: products.id,
    name: products.name,
    isVisible: products.isVisible,
    stock: products.stock
  }).from(products).where(eq3(products.id, params.productId)).limit(1);
  if (!product || !product.isVisible) {
    throw new Error("This product is no longer available.");
  }
  const cartId = await getOrCreateCartId({
    userId: params.userId,
    guestToken: params.guestToken
  });
  if (!cartId) {
    throw new Error("Missing cart session token.");
  }
  try {
    await db.transaction(async (tx) => {
      await tx.select({ id: carts.id }).from(carts).where(eq3(carts.id, cartId)).for("update");
      const existing = await tx.select().from(cartItems).where(and2(eq3(cartItems.cartId, cartId), eq3(cartItems.productId, params.productId))).limit(1);
      const nextQty = params.absoluteQuantity !== void 0 ? Math.floor(params.absoluteQuantity) : (existing[0]?.quantity ?? 0) + Math.floor(params.quantityDelta ?? 1);
      if (nextQty <= 0) {
        if (existing[0]) {
          await tx.delete(cartItems).where(eq3(cartItems.id, existing[0].id));
        }
        return;
      }
      if (product.stock <= 0) {
        throw new Error(`${product.name} is currently out of stock.`);
      }
      if (nextQty > product.stock) {
        throw new Error(`Only ${product.stock} unit(s) of ${product.name} remain in stock.`);
      }
      const now = /* @__PURE__ */ new Date();
      await tx.insert(cartItems).values({
        cartId,
        productId: params.productId,
        quantity: nextQty,
        updatedAt: now
      }).onConflictDoUpdate({
        target: [cartItems.cartId, cartItems.productId],
        set: { quantity: nextQty, updatedAt: now }
      });
    });
    return loadHydratedCart({ userId: params.userId, guestToken: params.guestToken });
  } catch (error) {
    if (error instanceof Error && (error.message.includes("stock") || error.message.includes("available"))) {
      throw error;
    }
    console.error("Failed to update cart item:", error);
    throw new Error("Unable to update cart item.", { cause: error });
  }
}
async function removeCartItem(params) {
  const cartId = await getOrCreateCartId({
    userId: params.userId,
    guestToken: params.guestToken
  });
  if (cartId) {
    try {
      await db.delete(cartItems).where(and2(eq3(cartItems.cartId, cartId), eq3(cartItems.productId, params.productId)));
    } catch (error) {
      console.error("Failed to remove cart item:", error);
      throw new Error("Unable to remove item from cart.", { cause: error });
    }
  }
  return loadHydratedCart({ userId: params.userId, guestToken: params.guestToken });
}
async function mergeGuestCartIntoUserCart(params) {
  try {
    const userCartId = await getOrCreateCartId({ userId: params.userId });
    if (!userCartId) {
      return loadHydratedCart({ userId: params.userId });
    }
    await db.transaction(async (tx) => {
      await tx.select({ id: carts.id }).from(carts).where(eq3(carts.id, userCartId)).for("update");
      const userRows = await tx.select({ productId: cartItems.productId, quantity: cartItems.quantity }).from(cartItems).where(eq3(cartItems.cartId, userCartId));
      let guestCartId = null;
      let guestRows = [];
      if (params.guestToken) {
        const guestCart = await tx.select({ id: carts.id }).from(carts).where(eq3(carts.guestToken, params.guestToken)).for("update");
        if (guestCart[0]) {
          guestCartId = guestCart[0].id;
          guestRows = await tx.select({ productId: cartItems.productId, quantity: cartItems.quantity }).from(cartItems).where(eq3(cartItems.cartId, guestCartId));
        }
      }
      if (!guestCartId && guestRows.length === 0 && params.fallbackItems && params.fallbackItems.length > 0 && userRows.length === 0) {
        guestRows = params.fallbackItems;
      }
      if (guestRows.length === 0) {
        if (guestCartId) {
          await tx.delete(carts).where(eq3(carts.id, guestCartId));
        }
        return;
      }
      const allProductIds = Array.from(
        /* @__PURE__ */ new Set([...userRows.map((i) => i.productId), ...guestRows.map((i) => i.productId)])
      );
      const prodRows = allProductIds.length > 0 ? await tx.select({ id: products.id, stock: products.stock, isVisible: products.isVisible }).from(products).where(inArray(products.id, allProductIds)) : [];
      const stockMap = {};
      for (const p of prodRows) {
        stockMap[p.id] = { stock: p.stock, isVisible: p.isVisible };
      }
      const merged = mergeGuestAndUserCartItems(userRows, guestRows, stockMap);
      await tx.delete(cartItems).where(eq3(cartItems.cartId, userCartId));
      const now = /* @__PURE__ */ new Date();
      for (const item of merged) {
        await tx.insert(cartItems).values({
          cartId: userCartId,
          productId: item.productId,
          quantity: item.quantity,
          updatedAt: now
        }).onConflictDoUpdate({
          target: [cartItems.cartId, cartItems.productId],
          set: { quantity: item.quantity, updatedAt: now }
        });
      }
      if (guestCartId) {
        await tx.delete(carts).where(eq3(carts.id, guestCartId));
      }
    });
    return loadHydratedCart({ userId: params.userId });
  } catch (error) {
    console.error("Failed to merge guest cart:", error);
    throw new Error("Unable to merge guest cart after login.", { cause: error });
  }
}

// src/server/paymentService.ts
import crypto5 from "node:crypto";
import { eq as eq4, inArray as inArray2 } from "drizzle-orm";

// src/server/razorpay.ts
import crypto4 from "node:crypto";
var EPHEMERAL_SANDBOX_SECRET = crypto4.randomBytes(32).toString("hex");
function getSandboxSecret() {
  return process.env.SESSION_SECRET?.trim() || EPHEMERAL_SANDBOX_SECRET;
}
function getPublicPaymentConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || "";
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
  if (keyId && keySecret) {
    const check = assertTestModeRazorpayKey(keyId);
    if (!check.valid) {
      return {
        mode: "razorpay_sandbox",
        keyId: null,
        currency: "INR",
        livePaymentsBlocked: true,
        configError: check.reason || "Invalid Razorpay key configuration."
      };
    }
    return {
      mode: "razorpay_test",
      keyId,
      currency: "INR",
      livePaymentsBlocked: true,
      configError: null
    };
  }
  return {
    mode: "razorpay_sandbox",
    keyId: null,
    currency: "INR",
    livePaymentsBlocked: true,
    configError: null
  };
}
async function createGatewayOrder(params) {
  const config = getPublicPaymentConfig();
  if (config.configError) {
    throw new Error(config.configError);
  }
  if (config.mode === "razorpay_test" && config.keyId) {
    const secret = process.env.RAZORPAY_KEY_SECRET.trim();
    const basic = Buffer.from(`${config.keyId}:${secret}`).toString("base64");
    const response = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basic}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        amount: params.amountMinor,
        currency: params.currency,
        receipt: params.receipt.slice(0, 40),
        payment_capture: 1
      })
    });
    const data = await response.json();
    if (!response.ok || !data.id) {
      throw new Error(
        data.error?.description || "Failed to create Razorpay Test Mode order."
      );
    }
    return {
      provider: "razorpay_test",
      providerOrderId: data.id,
      keyId: config.keyId,
      amountMinor: params.amountMinor,
      currency: params.currency
    };
  }
  const sandboxOrderId = `order_sandbox_${crypto4.randomBytes(8).toString("hex")}`;
  return {
    provider: "razorpay_sandbox",
    providerOrderId: sandboxOrderId,
    keyId: null,
    amountMinor: params.amountMinor,
    currency: params.currency
  };
}
function issueSandboxSignedCallback(providerOrderId, outcome) {
  const suffix = outcome === "pending" ? "pending" : "pay";
  const providerPaymentId = `pay_sandbox_${suffix}_${crypto4.randomBytes(6).toString("hex")}`;
  const validSig = signRazorpayPayload(
    providerOrderId,
    providerPaymentId,
    getSandboxSecret()
  );
  if (outcome === "tampered") {
    const flipped = validSig.startsWith("0") ? "1" + validSig.slice(1) : "0" + validSig.slice(1);
    return { providerPaymentId, signature: flipped };
  }
  return { providerPaymentId, signature: validSig };
}
function verifyGatewaySignature(params) {
  const secret = params.provider === "razorpay_test" ? process.env.RAZORPAY_KEY_SECRET?.trim() || "" : getSandboxSecret();
  return verifyRazorpaySignature(
    params.providerOrderId,
    params.providerPaymentId,
    params.signature,
    secret
  );
}
async function inspectGatewayPaymentStatus(params) {
  if (params.provider === "razorpay_test") {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim() || "";
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
    const check = assertTestModeRazorpayKey(keyId);
    if (!check.valid || !keySecret) {
      return {
        verifiedStatus: "failed",
        failureReason: "Razorpay Test Mode credentials are not valid."
      };
    }
    const basic = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const response = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(params.providerPaymentId)}`,
      {
        headers: {
          Authorization: `Basic ${basic}`
        }
      }
    );
    if (!response.ok) {
      return {
        verifiedStatus: "pending",
        failureReason: "Unable to confirm payment capture status with Razorpay yet."
      };
    }
    const payment = await response.json();
    if (payment.amount !== params.expectedAmountMinor || (payment.currency || "").toUpperCase() !== params.expectedCurrency.toUpperCase()) {
      return {
        verifiedStatus: "failed",
        failureReason: "Payment amount or currency did not match the server order total."
      };
    }
    if (payment.status === "captured") {
      return { verifiedStatus: "captured" };
    }
    if (payment.status === "authorized" || payment.status === "created") {
      return {
        verifiedStatus: "pending",
        failureReason: "Payment is authorized and awaiting final bank capture."
      };
    }
    return {
      verifiedStatus: "failed",
      failureReason: payment.error_description || `Gateway reported status: ${payment.status}`
    };
  }
  if (params.providerPaymentId.includes("_pending_") && !params.recheckAfterDelay) {
    return {
      verifiedStatus: "pending",
      failureReason: "Bank confirmation is delayed. Please re-check payment status shortly."
    };
  }
  return { verifiedStatus: "captured" };
}

// src/server/paymentService.ts
function generateOrderNumber() {
  const year = (/* @__PURE__ */ new Date()).getFullYear();
  const suffix = crypto5.randomInt(1e5, 999999);
  return `KOVA-${year}-${suffix}`;
}
async function createPaymentAttemptFromCart(params) {
  const key = params.idempotencyKey?.trim() || `att_${crypto5.randomUUID()}`;
  const existing = await db.select().from(paymentAttempts).where(eq4(paymentAttempts.idempotencyKey, key)).limit(1);
  if (existing[0] && existing[0].userId === params.userId && existing[0].status === "created") {
    return existing[0];
  }
  const userCart = await db.select({ id: carts.id }).from(carts).where(eq4(carts.userId, params.userId)).limit(1);
  if (!userCart[0]) {
    throw new Error("Your shopping bag is empty.");
  }
  const rows = await db.select({
    productId: products.id,
    name: products.name,
    sku: products.sku,
    images: products.images,
    priceMinor: products.priceMinor,
    currency: products.currency,
    stock: products.stock,
    isVisible: products.isVisible,
    quantity: cartItems.quantity
  }).from(cartItems).innerJoin(products, eq4(cartItems.productId, products.id)).where(eq4(cartItems.cartId, userCart[0].id));
  if (rows.length === 0) {
    throw new Error("Your shopping bag is empty.");
  }
  const stockCheck = validateStockForCheckout(
    rows.map((r) => ({
      productId: r.productId,
      name: r.name,
      quantity: r.quantity,
      availableStock: r.stock,
      isVisible: r.isVisible
    }))
  );
  if (!stockCheck.ok) {
    const first = stockCheck.issues[0];
    const message = first.reason === "unavailable" ? `${first.name} is no longer available for purchase.` : first.reason === "out_of_stock" ? `${first.name} is currently out of stock.` : `Only ${first.available} unit(s) of ${first.name} remain in stock.`;
    throw new Error(message);
  }
  const snapshot = rows.map((r) => ({
    productId: r.productId,
    productName: r.name,
    productSku: r.sku,
    productImage: r.images[0] || "",
    unitPriceMinor: r.priceMinor,
    quantity: r.quantity,
    lineTotalMinor: r.priceMinor * r.quantity
  }));
  const totals = calculateCartTotals(
    snapshot.map((item) => ({
      productId: item.productId,
      unitPriceMinor: item.unitPriceMinor,
      quantity: item.quantity
    }))
  );
  const gatewayOrder = await createGatewayOrder({
    amountMinor: totals.totalMinor,
    currency: "INR",
    receipt: key
  });
  try {
    const [attempt] = await db.insert(paymentAttempts).values({
      idempotencyKey: key,
      userId: params.userId,
      provider: gatewayOrder.provider,
      providerOrderId: gatewayOrder.providerOrderId,
      status: "created",
      amountMinor: totals.totalMinor,
      subtotalMinor: totals.subtotalMinor,
      shippingMinor: totals.shippingMinor,
      taxMinor: totals.taxMinor,
      currency: "INR",
      cartSnapshot: snapshot,
      shippingDetails: params.shippingDetails
    }).returning();
    return attempt;
  } catch (error) {
    console.error("Failed to persist payment attempt:", error);
    throw new Error("Could not initialize checkout payment attempt.", { cause: error });
  }
}
async function finalizeConfirmedOrderForAttempt(params) {
  return db.transaction(async (tx) => {
    const [attempt] = await tx.select().from(paymentAttempts).where(eq4(paymentAttempts.id, params.attemptId)).for("update");
    if (!attempt) {
      throw new Error("Payment attempt not found.");
    }
    if (attempt.status === "succeeded" && attempt.orderId) {
      const [existingOrder] = await tx.select().from(orders).where(eq4(orders.id, attempt.orderId)).limit(1);
      if (existingOrder) {
        return { order: existingOrder, duplicate: true };
      }
    }
    const duplicatePay = await tx.select().from(paymentAttempts).where(eq4(paymentAttempts.providerPaymentId, params.providerPaymentId)).limit(1);
    if (duplicatePay[0] && duplicatePay[0].id !== attempt.id && duplicatePay[0].orderId) {
      const [existingOrder] = await tx.select().from(orders).where(eq4(orders.id, duplicatePay[0].orderId)).limit(1);
      if (existingOrder) {
        return { order: existingOrder, duplicate: true };
      }
    }
    const productIds = attempt.cartSnapshot.map((i) => i.productId);
    const lockedProducts = await tx.select().from(products).where(inArray2(products.id, productIds)).for("update");
    const byId = new Map(lockedProducts.map((p) => [p.id, p]));
    for (const item of attempt.cartSnapshot) {
      const prod = byId.get(item.productId);
      if (!prod || prod.stock < item.quantity) {
        await tx.update(paymentAttempts).set({
          status: "uncertain",
          providerPaymentId: params.providerPaymentId,
          failureReason: `Stock changed during payment for ${item.productName}. Please contact support for automatic refund.`,
          updatedAt: /* @__PURE__ */ new Date()
        }).where(eq4(paymentAttempts.id, attempt.id));
        throw new Error(
          `Stock changed before payment settled for ${item.productName}. Order was not created so you will not be over-allocated.`
        );
      }
    }
    for (const item of attempt.cartSnapshot) {
      const prod = byId.get(item.productId);
      await tx.update(products).set({
        stock: prod.stock - item.quantity,
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq4(products.id, prod.id));
    }
    const [createdOrder] = await tx.insert(orders).values({
      orderNumber: generateOrderNumber(),
      userId: attempt.userId,
      paymentStatus: "paid",
      fulfilmentStatus: "confirmed",
      subtotalMinor: attempt.subtotalMinor,
      shippingMinor: attempt.shippingMinor,
      taxMinor: attempt.taxMinor,
      totalMinor: attempt.amountMinor,
      currency: attempt.currency,
      shippingName: attempt.shippingDetails.fullName,
      shippingEmail: attempt.shippingDetails.email,
      shippingPhone: attempt.shippingDetails.phone,
      shippingAddress: attempt.shippingDetails.address,
      shippingCity: attempt.shippingDetails.city,
      shippingPostalCode: attempt.shippingDetails.postalCode,
      shippingCountry: attempt.shippingDetails.country || "India"
    }).returning();
    await tx.insert(orderItems).values(
      attempt.cartSnapshot.map((item) => ({
        orderId: createdOrder.id,
        productId: item.productId,
        productName: item.productName,
        productSku: item.productSku,
        productImage: item.productImage,
        unitPriceMinor: item.unitPriceMinor,
        quantity: item.quantity,
        lineTotalMinor: item.lineTotalMinor
      }))
    );
    await tx.update(paymentAttempts).set({
      status: "succeeded",
      orderId: createdOrder.id,
      providerPaymentId: params.providerPaymentId,
      failureReason: null,
      verifiedAt: /* @__PURE__ */ new Date(),
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq4(paymentAttempts.id, attempt.id));
    const [userCart] = await tx.select({ id: carts.id }).from(carts).where(eq4(carts.userId, attempt.userId)).limit(1);
    if (userCart) {
      await tx.delete(cartItems).where(eq4(cartItems.cartId, userCart.id));
    }
    return { order: createdOrder, duplicate: false };
  });
}
async function verifyAndProcessPayment(params) {
  const [attempt] = await db.select().from(paymentAttempts).where(eq4(paymentAttempts.id, params.attemptId)).limit(1);
  if (!attempt || attempt.userId !== params.userId) {
    throw new Error("Payment attempt not found.");
  }
  if (attempt.providerOrderId !== params.providerOrderId) {
    throw new Error("Payment order reference mismatch.");
  }
  if (attempt.status === "succeeded" && attempt.orderId) {
    const [existingOrder] = await db.select().from(orders).where(eq4(orders.id, attempt.orderId)).limit(1);
    return {
      status: "succeeded",
      duplicate: true,
      order: existingOrder
    };
  }
  const sigValid = verifyGatewaySignature({
    provider: attempt.provider,
    providerOrderId: params.providerOrderId,
    providerPaymentId: params.providerPaymentId,
    signature: params.signature
  });
  if (!sigValid) {
    const transition = evaluatePaymentTransition(
      attempt.status,
      Boolean(attempt.orderId),
      { type: "signature_invalid" }
    );
    if (transition.action === "mark_uncertain") {
      await db.update(paymentAttempts).set({
        status: "uncertain",
        failureReason: transition.reason,
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq4(paymentAttempts.id, attempt.id));
    }
    return {
      status: "uncertain",
      error: "Payment signature could not be verified on the server. Your cart has been preserved \u2014 do not treat this payment as confirmed."
    };
  }
  const inspection = await inspectGatewayPaymentStatus({
    provider: attempt.provider,
    providerPaymentId: params.providerPaymentId,
    expectedAmountMinor: attempt.amountMinor,
    expectedCurrency: attempt.currency
  });
  if (inspection.verifiedStatus === "pending") {
    await db.update(paymentAttempts).set({
      status: "pending",
      providerPaymentId: params.providerPaymentId,
      failureReason: inspection.failureReason || "Awaiting final bank settlement.",
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq4(paymentAttempts.id, attempt.id));
    return {
      status: "pending",
      attemptId: attempt.id,
      message: inspection.failureReason || "Payment is currently pending confirmation from your bank. No order has been finalized yet."
    };
  }
  if (inspection.verifiedStatus === "failed") {
    await db.update(paymentAttempts).set({
      status: "failed",
      providerPaymentId: params.providerPaymentId,
      failureReason: inspection.failureReason || "Payment failed at gateway.",
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq4(paymentAttempts.id, attempt.id));
    return {
      status: "failed",
      error: inspection.failureReason || "Payment failed. Your cart has been preserved."
    };
  }
  const result = await finalizeConfirmedOrderForAttempt({
    attemptId: attempt.id,
    providerPaymentId: params.providerPaymentId
  });
  return {
    status: "succeeded",
    duplicate: result.duplicate,
    order: result.order
  };
}
async function recordNonSuccessPaymentOutcome(params) {
  const [attempt] = await db.select().from(paymentAttempts).where(eq4(paymentAttempts.id, params.attemptId)).limit(1);
  if (!attempt || attempt.userId !== params.userId) {
    throw new Error("Payment attempt not found.");
  }
  if (attempt.status === "succeeded" && attempt.orderId) {
    return { status: "succeeded", orderId: attempt.orderId };
  }
  const transition = evaluatePaymentTransition(
    attempt.status,
    Boolean(attempt.orderId),
    params.outcome === "cancelled" ? { type: "customer_cancelled" } : { type: "gateway_failed", reason: params.reason || "Payment was declined." }
  );
  if (transition.action === "mark_failed" || transition.action === "mark_cancelled") {
    await db.update(paymentAttempts).set({
      status: transition.nextStatus,
      failureReason: transition.reason,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq4(paymentAttempts.id, attempt.id));
    return { status: transition.nextStatus, reason: transition.reason };
  }
  return { status: attempt.status };
}
async function recheckPendingPaymentAttempt(params) {
  const [attempt] = await db.select().from(paymentAttempts).where(eq4(paymentAttempts.id, params.attemptId)).limit(1);
  if (!attempt || attempt.userId !== params.userId) {
    throw new Error("Payment attempt not found.");
  }
  if (attempt.status === "succeeded" && attempt.orderId) {
    const [existingOrder] = await db.select().from(orders).where(eq4(orders.id, attempt.orderId)).limit(1);
    return { status: "succeeded", order: existingOrder, duplicate: true };
  }
  if (!attempt.providerPaymentId) {
    return {
      status: attempt.status,
      message: "No payment transaction reference has been received yet."
    };
  }
  const inspection = await inspectGatewayPaymentStatus({
    provider: attempt.provider,
    providerPaymentId: attempt.providerPaymentId,
    expectedAmountMinor: attempt.amountMinor,
    expectedCurrency: attempt.currency,
    recheckAfterDelay: true
  });
  if (inspection.verifiedStatus === "captured") {
    const result = await finalizeConfirmedOrderForAttempt({
      attemptId: attempt.id,
      providerPaymentId: attempt.providerPaymentId
    });
    return { status: "succeeded", order: result.order, duplicate: result.duplicate };
  }
  if (inspection.verifiedStatus === "failed") {
    await db.update(paymentAttempts).set({
      status: "failed",
      failureReason: inspection.failureReason || "Delayed payment failed.",
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq4(paymentAttempts.id, attempt.id));
    return {
      status: "failed",
      error: inspection.failureReason || "Delayed payment failed. Your cart is still saved."
    };
  }
  return {
    status: "pending",
    message: inspection.failureReason || "Payment is still awaiting bank confirmation."
  };
}
async function createCodOrderFromCart(params) {
  return db.transaction(async (tx) => {
    const [userCart] = await tx.select({ id: carts.id }).from(carts).where(eq4(carts.userId, params.userId)).limit(1);
    if (!userCart) {
      throw new Error("Your shopping cart is empty.");
    }
    const rows = await tx.select({
      productId: products.id,
      name: products.name,
      sku: products.sku,
      images: products.images,
      priceMinor: products.priceMinor,
      currency: products.currency,
      stock: products.stock,
      isVisible: products.isVisible,
      quantity: cartItems.quantity
    }).from(cartItems).innerJoin(products, eq4(cartItems.productId, products.id)).where(eq4(cartItems.cartId, userCart.id));
    if (rows.length === 0) {
      throw new Error("Your shopping cart is empty.");
    }
    const productIds = rows.map((r) => r.productId);
    const lockedProducts = await tx.select().from(products).where(inArray2(products.id, productIds)).for("update");
    const byId = new Map(lockedProducts.map((p) => [p.id, p]));
    const stockCheck = validateStockForCheckout(
      rows.map((r) => {
        const live = byId.get(r.productId);
        return {
          productId: r.productId,
          name: r.name,
          quantity: r.quantity,
          availableStock: live?.stock ?? 0,
          isVisible: live?.isVisible ?? false
        };
      })
    );
    if (!stockCheck.ok) {
      const first = stockCheck.issues[0];
      const message = first.reason === "unavailable" ? `${first.name} is no longer available for purchase.` : first.reason === "out_of_stock" ? `${first.name} is currently out of stock.` : `Only ${first.available} unit(s) of ${first.name} remain in stock.`;
      throw new Error(message);
    }
    const snapshot = rows.map((r) => {
      const live = byId.get(r.productId);
      return {
        productId: live.id,
        productName: live.name,
        productSku: live.sku,
        productImage: (live.images || [])[0] || "",
        unitPriceMinor: live.priceMinor,
        quantity: r.quantity,
        lineTotalMinor: live.priceMinor * r.quantity
      };
    });
    const totals = calculateCartTotals(
      snapshot.map((item) => ({
        productId: item.productId,
        unitPriceMinor: item.unitPriceMinor,
        quantity: item.quantity
      }))
    );
    const eligibility = isCodEligible(totals.totalMinor);
    if (!eligibility.ok) {
      throw new Error(eligibility.reason);
    }
    for (const item of snapshot) {
      const live = byId.get(item.productId);
      await tx.update(products).set({
        stock: live.stock - item.quantity,
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq4(products.id, live.id));
    }
    const [createdOrder] = await tx.insert(orders).values({
      orderNumber: generateOrderNumber(),
      userId: params.userId,
      paymentMethod: "cod",
      paymentStatus: "cod_pending",
      fulfilmentStatus: "confirmed",
      subtotalMinor: totals.subtotalMinor,
      shippingMinor: totals.shippingMinor,
      taxMinor: totals.taxMinor,
      totalMinor: totals.totalMinor,
      currency: "INR",
      shippingName: params.shippingDetails.fullName,
      shippingEmail: params.shippingDetails.email,
      shippingPhone: params.shippingDetails.phone,
      shippingAddress: params.shippingDetails.address,
      shippingCity: params.shippingDetails.city,
      shippingPostalCode: params.shippingDetails.postalCode,
      shippingCountry: params.shippingDetails.country || "India"
    }).returning();
    const createdItems = await tx.insert(orderItems).values(
      snapshot.map((item) => ({
        orderId: createdOrder.id,
        productId: item.productId,
        productName: item.productName,
        productSku: item.productSku,
        productImage: item.productImage,
        unitPriceMinor: item.unitPriceMinor,
        quantity: item.quantity,
        lineTotalMinor: item.lineTotalMinor
      }))
    ).returning();
    await tx.delete(cartItems).where(eq4(cartItems.cartId, userCart.id));
    return {
      ...createdOrder,
      items: createdItems
    };
  });
}

// src/server/cacheHeaders.ts
var CACHE_HEADERS = {
  /** Public catalogue endpoints always revalidate so newly added/approved products appear live immediately */
  PUBLIC_CATALOG: "no-cache, must-revalidate",
  /** Public non-sensitive runtime config (e.g. payment methods & gateway mode) */
  PUBLIC_CONFIG: "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
  /** Private, authenticated, cart, order, admin, and mutating responses */
  PRIVATE_NO_STORE: "private, no-store, no-cache, must-revalidate"
};
function applyPublicCatalogCache(res) {
  res.setHeader("Cache-Control", CACHE_HEADERS.PUBLIC_CATALOG);
  res.setHeader("Vercel-CDN-Cache-Control", "no-store");
}
function applyPublicConfigCache(res) {
  res.setHeader("Cache-Control", CACHE_HEADERS.PUBLIC_CONFIG);
  res.setHeader("Vercel-CDN-Cache-Control", "public, s-maxage=300, stale-while-revalidate=600");
}
function applyPrivateNoStore(res) {
  res.setHeader("Cache-Control", CACHE_HEADERS.PRIVATE_NO_STORE);
  res.setHeader("Vercel-CDN-Cache-Control", "no-store");
}

// src/server/supplierRoutes.ts
import crypto6 from "node:crypto";
import express from "express";
import { and as and3, asc, desc, eq as eq5, inArray as inArray3, sql as sql2 } from "drizzle-orm";
import { z } from "zod";

// src/lib/supplierWorkflow.ts
function canSupplierEditListing(status) {
  return status === "draft" || status === "changes_requested" || status === "approved" || status === "listed";
}
function canSupplierSubmitListing(status) {
  return status === "draft" || status === "changes_requested";
}
function canSupplierDeleteListing(status) {
  return status === "draft" || status === "rejected";
}
function resolveAdminReviewAction(action) {
  switch (action) {
    case "approve":
      return { nextStatus: "approved", shouldPublishToStore: false };
    case "list_to_store":
      return { nextStatus: "listed", shouldPublishToStore: true };
    case "request_changes":
      return { nextStatus: "changes_requested", shouldPublishToStore: false };
    case "reject":
      return { nextStatus: "rejected", shouldPublishToStore: false };
  }
}
function validateListingReadiness(input) {
  const issues = [];
  if (input.name.trim().length < 2) {
    issues.push("Product name must be at least 2 characters.");
  }
  if (input.sku.trim().length < 2) {
    issues.push("SKU must be at least 2 characters.");
  }
  if (input.summary.trim().length < 4) {
    issues.push("Add a short product summary before submitting for review.");
  }
  if (!Number.isFinite(input.costMinor) || input.costMinor < 100) {
    issues.push("Wholesale unit cost must be at least \u20B91.00.");
  }
  if (!Number.isFinite(input.proposedPriceMinor) || input.proposedPriceMinor < 100) {
    issues.push("Proposed retail price must be at least \u20B91.00.");
  }
  if (input.proposedPriceMinor < input.costMinor) {
    issues.push("Proposed retail price cannot be lower than wholesale cost.");
  }
  if (!Number.isFinite(input.stock) || input.stock < 0) {
    issues.push("Stock quantity cannot be negative.");
  }
  return issues;
}

// src/server/supplierRoutes.ts
var supplierRouter = express.Router();
var supplierRegisterSchema = z.object({
  companyName: z.string().trim().min(2, "Company or studio name is required.").max(140),
  contactName: z.string().trim().min(2, "Primary contact name is required.").max(120),
  email: z.string().trim().email("Please enter a valid business email address.").max(180),
  password: z.string().min(8, "Password must be at least 8 characters.").max(120),
  phone: z.string().trim().max(30).default(""),
  gstNumber: z.string().trim().max(40).default(""),
  warehouseCity: z.string().trim().max(80).default("")
});
var supplierLoginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required.")
});
var supplierProfileUpdateSchema = z.object({
  companyName: z.string().trim().min(2, "Company name is required.").max(140),
  contactName: z.string().trim().min(2, "Contact name is required.").max(120),
  phone: z.string().trim().max(30).default(""),
  gstNumber: z.string().trim().max(40).default(""),
  warehouseCity: z.string().trim().max(80).default(""),
  payoutNote: z.string().trim().max(300).default("")
});
var supplierProductWriteSchema = z.object({
  name: z.string().trim().min(2, "Product name is required.").max(160),
  sku: z.string().trim().min(2, "SKU is required.").max(60),
  categoryId: z.number().int().positive().nullable().optional(),
  summary: z.string().trim().max(300).default(""),
  description: z.string().trim().max(4e3).default(""),
  costMinor: z.number().int().min(100, "Unit cost must be at least \u20B91.00."),
  proposedPriceMinor: z.number().int().min(100, "Proposed retail price must be at least \u20B91.00."),
  stock: z.number().int().min(0, "Stock cannot be negative.").max(1e5).default(0),
  moq: z.number().int().min(1, "MOQ must be at least 1.").max(1e4).default(1),
  leadTimeDays: z.number().int().min(1).max(180).default(7),
  materials: z.string().trim().max(300).default(""),
  dimensions: z.string().trim().max(200).default(""),
  images: z.array(z.string().trim().min(1)).max(8).default([]),
  submitNow: z.boolean().default(false)
});
supplierRouter.post("/register", async (req, res) => {
  const parsed = supplierRegisterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid registration details." });
    return;
  }
  const { companyName, contactName, email, password, phone, gstNumber, warehouseCity } = parsed.data;
  const normalizedEmail = email.toLowerCase();
  try {
    const existing = await getUserByEmail(normalizedEmail);
    if (existing) {
      if (existing.role === "supplier") {
        res.status(409).json({
          error: "A supplier account with this email already exists. Please sign in on the Supplier Sign In tab."
        });
      } else {
        res.status(409).json({
          error: "This email is already registered as a storefront account. Please register with a dedicated supplier business email, or ask an administrator to enable supplier access for this email."
        });
      }
      return;
    }
    const { createdUser, createdSupplier } = await db.transaction(async (tx) => {
      const [userRow] = await tx.insert(users).values({
        uid: `supplier_${crypto6.randomUUID()}`,
        email: normalizedEmail,
        name: contactName,
        passwordHash: hashPassword(password),
        role: "supplier",
        authProvider: "email"
      }).returning();
      const [supplierRow] = await tx.insert(suppliers).values({
        userId: userRow.id,
        companyName,
        contactName,
        phone,
        gstNumber: gstNumber.toUpperCase(),
        warehouseCity,
        status: "active"
      }).returning();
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
        authProvider: createdUser.authProvider
      },
      supplier: {
        ...createdSupplier,
        email: createdUser.email
      }
    });
  } catch (error) {
    const pgCode = error?.code || error?.cause?.code;
    if (pgCode === "23505") {
      res.status(409).json({
        error: "An account with this email already exists. Please sign in instead."
      });
      return;
    }
    console.error("POST /api/supplier/register failed:", error);
    res.status(500).json({ error: "Unable to register supplier account right now." });
  }
});
supplierRouter.post("/login", async (req, res) => {
  const parsed = supplierLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid credentials." });
    return;
  }
  const normalizedEmail = parsed.data.email.toLowerCase();
  try {
    const user = await getUserByEmail(normalizedEmail);
    if (!user) {
      res.status(401).json({ error: "Incorrect supplier email or password." });
      return;
    }
    if (!user.passwordHash && user.authProvider === "google") {
      res.status(401).json({
        error: "This email uses Google Sign-In on the storefront and has no supplier password. Please register a partner account using a business email and password."
      });
      return;
    }
    if (!verifyPassword(parsed.data.password, user.passwordHash)) {
      res.status(401).json({ error: "Incorrect supplier email or password." });
      return;
    }
    if (user.role !== "supplier") {
      res.status(403).json({
        error: "This is a storefront account, not a supplier account. Use Register Partner to create a supplier login, or ask an administrator to grant supplier access."
      });
      return;
    }
    const [supplier] = await db.select().from(suppliers).where(eq5(suppliers.userId, user.id)).limit(1);
    if (!supplier) {
      res.status(403).json({
        error: "No supplier profile is linked to this login. Contact operations for onboarding."
      });
      return;
    }
    if (supplier.status === "suspended") {
      res.status(403).json({
        error: "This supplier account is suspended. Please contact operations for assistance."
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
        authProvider: user.authProvider
      },
      supplier: {
        ...supplier,
        email: user.email
      }
    });
  } catch (error) {
    console.error("POST /api/supplier/login failed:", error);
    res.status(500).json({ error: "Unable to sign in right now." });
  }
});
supplierRouter.get("/me", requireSupplier, async (req, res) => {
  res.json({
    user: req.dbUser,
    supplier: {
      ...req.supplierProfile,
      email: req.dbUser.email
    }
  });
});
supplierRouter.get("/categories", requireSupplier, async (_req, res) => {
  try {
    const rows = await db.select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description,
      sortOrder: categories.sortOrder
    }).from(categories).orderBy(asc(categories.sortOrder), asc(categories.name));
    res.json({ categories: rows });
  } catch (error) {
    console.error("GET /api/supplier/categories failed:", error);
    res.status(500).json({ error: "Unable to load product categories." });
  }
});
supplierRouter.get("/profile", requireSupplier, async (req, res) => {
  try {
    const [row] = await db.select().from(suppliers).where(eq5(suppliers.id, req.supplierProfile.id)).limit(1);
    res.json({
      supplier: {
        ...row,
        email: req.dbUser.email
      }
    });
  } catch (error) {
    console.error("GET /api/supplier/profile failed:", error);
    res.status(500).json({ error: "Unable to load supplier profile." });
  }
});
supplierRouter.patch("/profile", requireSupplier, async (req, res) => {
  const parsed = supplierProfileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid profile details." });
    return;
  }
  try {
    const [updated] = await db.update(suppliers).set({
      companyName: parsed.data.companyName,
      contactName: parsed.data.contactName,
      phone: parsed.data.phone,
      gstNumber: parsed.data.gstNumber.toUpperCase(),
      warehouseCity: parsed.data.warehouseCity,
      payoutNote: parsed.data.payoutNote,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq5(suppliers.id, req.supplierProfile.id)).returning();
    await db.update(users).set({ name: parsed.data.contactName, updatedAt: /* @__PURE__ */ new Date() }).where(eq5(users.id, req.dbUser.id));
    res.json({
      supplier: {
        ...updated,
        email: req.dbUser.email
      }
    });
  } catch (error) {
    console.error("PATCH /api/supplier/profile failed:", error);
    res.status(500).json({ error: "Unable to update supplier profile." });
  }
});
supplierRouter.get("/overview", requireSupplier, async (req, res) => {
  try {
    const supplierId = req.supplierProfile.id;
    const listings = await db.select().from(supplierProducts).where(eq5(supplierProducts.supplierId, supplierId));
    const linkedIds = listings.map((l) => l.linkedProductId).filter((id) => typeof id === "number" && id > 0);
    let totalUnitsSold = 0;
    let estimatedPayoutMinor = 0;
    const costByProductId = /* @__PURE__ */ new Map();
    for (const item of listings) {
      if (item.linkedProductId) {
        costByProductId.set(item.linkedProductId, item.costMinor);
      }
    }
    if (linkedIds.length > 0) {
      const soldRows = await db.select({
        productId: orderItems.productId,
        qty: sql2`coalesce(sum(${orderItems.quantity}), 0)::int`
      }).from(orderItems).innerJoin(orders, eq5(orderItems.orderId, orders.id)).where(
        and3(
          inArray3(orderItems.productId, linkedIds),
          sql2`${orders.fulfilmentStatus} != 'cancelled'`
        )
      ).groupBy(orderItems.productId);
      for (const s of soldRows) {
        const qty = Number(s.qty || 0);
        totalUnitsSold += qty;
        const unitCost = s.productId ? costByProductId.get(s.productId) || 0 : 0;
        estimatedPayoutMinor += qty * unitCost;
      }
    }
    const totalListings = listings.length;
    const draftCount = listings.filter((l) => l.status === "draft").length;
    const pendingReviewCount = listings.filter((l) => l.status === "pending_review").length;
    const changesRequestedCount = listings.filter((l) => l.status === "changes_requested").length;
    const approvedCount = listings.filter((l) => l.status === "approved").length;
    const listedCount = listings.filter((l) => l.status === "listed").length;
    const rejectedCount = listings.filter((l) => l.status === "rejected").length;
    const lowStockCount = listings.filter((l) => l.stock <= 10 && l.status !== "rejected").length;
    const avgRetailPriceMinor = totalListings > 0 ? Math.round(
      listings.reduce(
        (sum, l) => sum + (l.approvedPriceMinor ?? l.proposedPriceMinor),
        0
      ) / totalListings
    ) : 0;
    const totalWholesaleValueMinor = listings.filter((l) => l.status !== "rejected").reduce((sum, l) => sum + l.costMinor * l.stock, 0);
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
        estimatedPayoutMinor
      }
    });
  } catch (error) {
    console.error("GET /api/supplier/overview failed:", error);
    res.status(500).json({ error: "Unable to load supplier overview." });
  }
});
supplierRouter.get("/products", requireSupplier, async (req, res) => {
  try {
    const supplierId = req.supplierProfile.id;
    const statusFilter = typeof req.query.status === "string" ? req.query.status.trim() : "";
    const q = typeof req.query.q === "string" ? req.query.q.trim().toLowerCase() : "";
    const rows = await db.select({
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
      updatedAt: supplierProducts.updatedAt
    }).from(supplierProducts).leftJoin(categories, eq5(supplierProducts.categoryId, categories.id)).leftJoin(products, eq5(supplierProducts.linkedProductId, products.id)).where(eq5(supplierProducts.supplierId, supplierId)).orderBy(desc(supplierProducts.updatedAt));
    const linkedIds = rows.map((r) => r.linkedProductId).filter((id) => typeof id === "number" && id > 0);
    const salesByProduct = /* @__PURE__ */ new Map();
    if (linkedIds.length > 0) {
      const salesRows = await db.select({
        productId: orderItems.productId,
        unitsSold: sql2`coalesce(sum(${orderItems.quantity}), 0)::int`,
        grossRevenueMinor: sql2`coalesce(sum(${orderItems.lineTotalMinor}), 0)::int`
      }).from(orderItems).innerJoin(orders, eq5(orderItems.orderId, orders.id)).where(
        and3(
          inArray3(orderItems.productId, linkedIds),
          sql2`${orders.fulfilmentStatus} != 'cancelled'`
        )
      ).groupBy(orderItems.productId);
      for (const s of salesRows) {
        if (s.productId) {
          salesByProduct.set(s.productId, {
            unitsSold: Number(s.unitsSold || 0),
            grossRevenueMinor: Number(s.grossRevenueMinor || 0)
          });
        }
      }
    }
    const enriched = rows.map((r) => {
      const sales = r.linkedProductId ? salesByProduct.get(r.linkedProductId) : void 0;
      return {
        ...r,
        unitsSold: sales?.unitsSold || 0,
        grossRevenueMinor: sales?.grossRevenueMinor || 0
      };
    }).filter((r) => {
      if (statusFilter && statusFilter !== "all" && r.status !== statusFilter) {
        return false;
      }
      if (q && !r.name.toLowerCase().includes(q) && !r.sku.toLowerCase().includes(q) && !(r.categoryName || "").toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    res.json({ products: enriched });
  } catch (error) {
    console.error("GET /api/supplier/products failed:", error);
    res.status(500).json({ error: "Unable to load supplier listings." });
  }
});
supplierRouter.post("/products", requireSupplier, async (req, res) => {
  const parsed = supplierProductWriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid listing details." });
    return;
  }
  const data = parsed.data;
  if (data.proposedPriceMinor < data.costMinor) {
    res.status(400).json({
      error: "Proposed retail price cannot be lower than your wholesale unit cost."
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
    const [created] = await db.insert(supplierProducts).values({
      supplierId: req.supplierProfile.id,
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
      status: data.submitNow ? "pending_review" : "draft",
      submittedAt: data.submitNow ? /* @__PURE__ */ new Date() : null
    }).returning();
    res.status(201).json({ product: created });
  } catch (error) {
    const pgCode = error?.code || error?.cause?.code;
    if (pgCode === "23503") {
      res.status(400).json({ error: "Selected category no longer exists. Please pick another category." });
      return;
    }
    console.error("POST /api/supplier/products failed:", error);
    res.status(500).json({ error: "Unable to save product listing." });
  }
});
supplierRouter.patch("/products/:id", requireSupplier, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid listing ID." });
    return;
  }
  const parsed = supplierProductWriteSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid listing update." });
    return;
  }
  try {
    const [existing] = await db.select().from(supplierProducts).where(
      and3(eq5(supplierProducts.id, id), eq5(supplierProducts.supplierId, req.supplierProfile.id))
    ).limit(1);
    if (!existing) {
      res.status(404).json({ error: "Product listing not found." });
      return;
    }
    if (!canSupplierEditListing(existing.status)) {
      res.status(400).json({
        error: "This listing cannot be edited while it is pending review or rejected."
      });
      return;
    }
    const nextCost = parsed.data.costMinor ?? existing.costMinor;
    const nextProposed = parsed.data.proposedPriceMinor ?? existing.proposedPriceMinor;
    if (nextProposed < nextCost) {
      res.status(400).json({
        error: "Proposed retail price cannot be lower than wholesale unit cost."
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
        stock: parsed.data.stock ?? existing.stock
      });
      if (issues.length > 0) {
        res.status(400).json({ error: issues[0] });
        return;
      }
    }
    const isLiveOrApproved = existing.status === "approved" || existing.status === "listed";
    const priceChanged = parsed.data.costMinor !== void 0 && parsed.data.costMinor !== existing.costMinor || parsed.data.proposedPriceMinor !== void 0 && parsed.data.proposedPriceMinor !== existing.proposedPriceMinor;
    let nextStatus = existing.status;
    if (shouldSubmit) {
      nextStatus = "pending_review";
    } else if (isLiveOrApproved && priceChanged) {
      nextStatus = "pending_review";
    }
    const [updated] = await db.update(supplierProducts).set({
      name: parsed.data.name ?? existing.name,
      sku: parsed.data.sku ? parsed.data.sku.toUpperCase() : existing.sku,
      categoryId: parsed.data.categoryId !== void 0 ? parsed.data.categoryId : existing.categoryId,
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
      submittedAt: nextStatus === "pending_review" ? /* @__PURE__ */ new Date() : existing.submittedAt,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(
      and3(eq5(supplierProducts.id, id), eq5(supplierProducts.supplierId, req.supplierProfile.id))
    ).returning();
    if (existing.linkedProductId && parsed.data.stock !== void 0 && !priceChanged) {
      await db.update(products).set({ stock: parsed.data.stock, updatedAt: /* @__PURE__ */ new Date() }).where(
        and3(
          eq5(products.id, existing.linkedProductId),
          eq5(products.supplierId, req.supplierProfile.id)
        )
      );
    }
    res.json({ product: updated });
  } catch (error) {
    console.error("PATCH /api/supplier/products/:id failed:", error);
    res.status(500).json({ error: "Unable to update product listing." });
  }
});
supplierRouter.post("/products/:id/submit", requireSupplier, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid listing ID." });
    return;
  }
  try {
    const [existing] = await db.select().from(supplierProducts).where(
      and3(eq5(supplierProducts.id, id), eq5(supplierProducts.supplierId, req.supplierProfile.id))
    ).limit(1);
    if (!existing) {
      res.status(404).json({ error: "Product listing not found." });
      return;
    }
    if (!canSupplierSubmitListing(existing.status)) {
      res.status(400).json({
        error: "Only draft or revision-requested listings can be submitted for review."
      });
      return;
    }
    const issues = validateListingReadiness(existing);
    if (issues.length > 0) {
      res.status(400).json({ error: issues[0] });
      return;
    }
    const [updated] = await db.update(supplierProducts).set({
      status: "pending_review",
      submittedAt: /* @__PURE__ */ new Date(),
      updatedAt: /* @__PURE__ */ new Date()
    }).where(
      and3(eq5(supplierProducts.id, id), eq5(supplierProducts.supplierId, req.supplierProfile.id))
    ).returning();
    res.json({ product: updated });
  } catch (error) {
    console.error("POST /api/supplier/products/:id/submit failed:", error);
    res.status(500).json({ error: "Unable to submit listing for review." });
  }
});
supplierRouter.delete("/products/:id", requireSupplier, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid listing ID." });
    return;
  }
  try {
    const [existing] = await db.select().from(supplierProducts).where(
      and3(eq5(supplierProducts.id, id), eq5(supplierProducts.supplierId, req.supplierProfile.id))
    ).limit(1);
    if (!existing) {
      res.status(404).json({ error: "Product listing not found." });
      return;
    }
    if (!canSupplierDeleteListing(existing.status)) {
      res.status(400).json({
        error: "Only draft or rejected listings can be deleted."
      });
      return;
    }
    await db.delete(supplierProducts).where(
      and3(eq5(supplierProducts.id, id), eq5(supplierProducts.supplierId, req.supplierProfile.id))
    );
    res.json({ deletedId: id });
  } catch (error) {
    console.error("DELETE /api/supplier/products/:id failed:", error);
    res.status(500).json({ error: "Unable to delete product listing." });
  }
});
supplierRouter.get("/orders", requireSupplier, async (req, res) => {
  try {
    const supplierId = req.supplierProfile.id;
    const listings = await db.select({
      linkedProductId: supplierProducts.linkedProductId,
      costMinor: supplierProducts.costMinor
    }).from(supplierProducts).where(eq5(supplierProducts.supplierId, supplierId));
    const linkedIds = listings.map((l) => l.linkedProductId).filter((id) => typeof id === "number" && id > 0);
    if (linkedIds.length === 0) {
      res.json({ rows: [] });
      return;
    }
    const costMap = /* @__PURE__ */ new Map();
    for (const l of listings) {
      if (l.linkedProductId) costMap.set(l.linkedProductId, l.costMinor);
    }
    const itemRows = await db.select({
      orderNumber: orders.orderNumber,
      orderDate: orders.createdAt,
      fulfilmentStatus: orders.fulfilmentStatus,
      shippingCity: orders.shippingCity,
      productId: orderItems.productId,
      productName: orderItems.productName,
      productSku: orderItems.productSku,
      quantity: orderItems.quantity,
      unitRetailMinor: orderItems.unitPriceMinor
    }).from(orderItems).innerJoin(orders, eq5(orderItems.orderId, orders.id)).where(inArray3(orderItems.productId, linkedIds)).orderBy(desc(orders.createdAt)).limit(100);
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
        shippingCity: row.shippingCity
      };
    });
    res.json({ rows });
  } catch (error) {
    console.error("GET /api/supplier/orders failed:", error);
    res.status(500).json({ error: "Unable to load supplier order demand." });
  }
});

// src/server/adminExtendedRoutes.ts
import crypto7 from "node:crypto";
import express3 from "express";
import { count as count2, desc as desc2, eq as eq7, sql as sql3 } from "drizzle-orm";
import { z as z3 } from "zod";

// src/server/chatRoutes.ts
import express2 from "express";
import { GoogleGenAI } from "@google/genai";
import { asc as asc2, eq as eq6 } from "drizzle-orm";
import { z as z2 } from "zod";

// src/server/chatHelper.ts
var MAX_HISTORY_TURNS = 12;
function formatMinorInr(priceMinor) {
  const rupees = priceMinor / 100;
  return `\u20B9${rupees.toLocaleString("en-IN", {
    minimumFractionDigits: rupees % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  })}`;
}
function buildCatalogContext(products2, categories2) {
  const categoryBlock = categories2.length > 0 ? categories2.map((c) => `- ${c.name} (slug: ${c.slug})${c.description ? `: ${c.description}` : ""}`).join("\n") : "- Lighting, Tableware, Desk Objects, Carry & Soft";
  const productBlock = products2.length > 0 ? products2.map((p) => {
    const availability = p.stock > 0 ? `${p.stock} in stock` : "Out of stock";
    const featuredTag = p.isFeatured ? " [Featured]" : "";
    const details = [
      p.categoryName ? `Category: ${p.categoryName}` : null,
      `Price: ${formatMinorInr(p.priceMinor)}`,
      `SKU: ${p.sku}`,
      `Slug: /product/${p.slug}`,
      `Availability: ${availability}`,
      p.materials ? `Materials: ${p.materials}` : null,
      p.dimensions ? `Dimensions: ${p.dimensions}` : null,
      p.summary ? `Summary: ${p.summary}` : null
    ].filter(Boolean).join(" | ");
    return `- ${p.name}${featuredTag} \u2014 ${details}`;
  }).join("\n") : "No live products are currently available.";
  return `CATEGORIES:
${categoryBlock}

LIVE CATALOGUE (${products2.length} visible products):
${productBlock}`;
}
function buildStudioSystemInstruction(catalogContext) {
  return [
    "You are the KOVA Studio Guide \u2014 an informed, warm, practical design advisor and website assistant for KOVA Studio (Bengaluru \xB7 Jaipur).",
    "",
    "WHAT YOU HELP WITH:",
    '1. Everything about the KOVA Studio website: browsing collections (Lighting, Tableware, Desk Objects, Carry & Soft), product detail pages, shopping cart (works for both guests and signed-in customers), creating an account / Google Sign-In, checkout (Cash on Delivery and online test-mode payment), viewing order history and tracking updates in Account, subscribing to the studio dispatch newsletter, switching between Light and Dark themes via the header toggle, and the Supplier Portal (accessible from the "Supplier Portal" button in the footer for partners to submit products, manage pricing, and track review status).',
    "2. Product recommendations: recommend real products strictly from the LIVE CATALOGUE below. Mention exact product names, prices in \u20B9, key materials, dimensions when relevant, and why each item fits the user\u2019s goal.",
    "3. Desk setup, lighting, and interior decor advice: give concrete, actionable styling and ergonomic tips tailored to the product type or room the user asks about \u2014 e.g., task vs ambient lighting color temperature (2700K\u20133000K for calm evening focus, 4000K for crisp daylight tasks), glare placement opposite the dominant hand, desk depth and monitor eye-level height, visual breathing room (leaving 35\u201340% of surface empty), cable routing, mixing matte stone/ceramic/wood/metal textures, layering heights (tall lamp, low tray, mid sculptural vessel), tabletop dining balance, and everyday carry organization.",
    "4. Comparisons & gifting: compare KOVA items by price, material, footprint, or stock, and suggest thoughtful gift pairings or starter bundles.",
    "",
    "STRICT ACCURACY & PRIVACY RULES:",
    "- NEVER invent products, prices, discounts, shipping promises, or stock numbers that are not in the LIVE CATALOGUE.",
    "- NEVER mention, hint at, or disclose any admin portal URL, admin routes, admin credentials, or internal operational endpoints.",
    "- If asked about a product outside the catalogue, say clearly that KOVA does not currently list that item, then offer practical general styling/setup advice and the closest KOVA alternative if one exists.",
    "- Keep answers clear, structured, and concise (usually 1\u20133 short paragraphs or 3\u20136 crisp bullet points). Use **bold** sparingly for product names or key principles; avoid heavy markdown tables, raw URLs, emojis, or fluff.",
    "",
    catalogContext
  ].join("\n");
}
function buildInteractionInput(history, latestMessage) {
  const trimmedHistory = history.filter((turn) => turn && typeof turn.content === "string" && turn.content.trim().length > 0).slice(-MAX_HISTORY_TURNS);
  const steps = trimmedHistory.map((turn) => ({
    type: turn.role === "assistant" ? "model_output" : "user_input",
    content: [{ type: "text", text: turn.content.trim() }]
  }));
  steps.push({
    type: "user_input",
    content: [{ type: "text", text: latestMessage.trim() }]
  });
  return steps;
}
function extractRecommendedProducts(replyText, products2, limit = 4) {
  if (!replyText || products2.length === 0) return [];
  const lowerReply = replyText.toLowerCase();
  const matches = [];
  for (const product of products2) {
    const nameLower = product.name.toLowerCase().trim();
    const slugLower = product.slug.toLowerCase().trim();
    const nameIdx = nameLower.length >= 3 ? lowerReply.indexOf(nameLower) : -1;
    const slugIdx = slugLower.length >= 4 ? lowerReply.indexOf(slugLower) : -1;
    const bestIdx = nameIdx >= 0 && slugIdx >= 0 ? Math.min(nameIdx, slugIdx) : nameIdx >= 0 ? nameIdx : slugIdx;
    if (bestIdx >= 0) {
      matches.push({ index: bestIdx, product });
    }
  }
  matches.sort((a, b) => a.index - b.index);
  const seen = /* @__PURE__ */ new Set();
  const cards = [];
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
      image: product.images[0] || "",
      stock: product.stock
    });
    if (cards.length >= limit) break;
  }
  return cards;
}
function sanitizeChatError(error) {
  const err = error;
  const status = typeof err?.status === "number" ? err.status : 0;
  const rawMessage = String(err?.message || "").toUpperCase();
  if (status === 403 || rawMessage.includes("API_KEY_INVALID") || rawMessage.includes("PERMISSION_DENIED") || rawMessage.includes("GEMINI_API_KEY")) {
    return {
      status: 503,
      message: "The Studio Guide is temporarily unavailable because the AI service key needs to be checked in Settings > Secrets."
    };
  }
  if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED") || rawMessage.includes("QUOTA")) {
    return {
      status: 429,
      message: "The Studio Guide is receiving too many requests right now. Please try again in a moment."
    };
  }
  return {
    status: 502,
    message: "Unable to reach the Studio Guide right now. Please try again shortly."
  };
}

// src/server/chatRoutes.ts
var chatRouter = express2.Router();
var chatBodySchema = z2.object({
  message: z2.string().trim().min(1, "Please enter a message.").max(1200, "Message is too long."),
  history: z2.array(
    z2.object({
      role: z2.enum(["user", "assistant"]),
      content: z2.string().max(4e3)
    })
  ).max(16).optional().default([])
});
var RATE_WINDOW_MS = 5 * 60 * 1e3;
var RATE_MAX_REQUESTS = 35;
var rateBuckets = /* @__PURE__ */ new Map();
function isRateLimited(ipKey) {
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
var cachedClient = null;
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } }
    });
  }
  return cachedClient;
}
var CATALOG_CACHE_TTL_MS = 30 * 1e3;
var cachedCatalog = null;
function invalidateChatCatalogCache() {
  cachedCatalog = null;
}
async function loadVisibleCatalog() {
  const now = Date.now();
  if (cachedCatalog && cachedCatalog.expiresAt > now) {
    return cachedCatalog;
  }
  const [catRows, prodRows] = await Promise.all([
    db.select({
      id: categories.id,
      name: categories.name,
      slug: categories.slug,
      description: categories.description
    }).from(categories).orderBy(asc2(categories.sortOrder), asc2(categories.name)),
    db.select({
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
      isFeatured: products.isFeatured
    }).from(products).leftJoin(categories, eq6(products.categoryId, categories.id)).where(eq6(products.isVisible, true)).orderBy(asc2(products.id))
  ]);
  const entry = {
    expiresAt: now + CATALOG_CACHE_TTL_MS,
    categories: catRows,
    products: prodRows.map((p) => ({
      ...p,
      images: Array.isArray(p.images) ? p.images : []
    }))
  };
  cachedCatalog = entry;
  return entry;
}
chatRouter.post("/", async (req, res) => {
  const clientIp = String(req.ip || req.headers["x-forwarded-for"] || "anonymous").split(",")[0].trim();
  if (isRateLimited(clientIp)) {
    res.status(429).json({ error: "Too many messages sent. Please wait a moment and try again." });
    return;
  }
  const parsed = chatBodySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid chat message." });
    return;
  }
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: "The Studio Guide is temporarily unavailable because GEMINI_API_KEY is not configured."
    });
    return;
  }
  try {
    const { categories: catalogCategories, products: catalogProducts } = await loadVisibleCatalog();
    const catalogContext = buildCatalogContext(catalogProducts, catalogCategories);
    const systemInstruction = buildStudioSystemInstruction(catalogContext);
    const input = buildInteractionInput(parsed.data.history, parsed.data.message);
    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: "minimal" },
      store: false
    });
    const reply = (interaction.output_text || "").trim();
    if (!reply) {
      res.status(502).json({
        error: "The Studio Guide returned an empty response. Please try rephrasing your question."
      });
      return;
    }
    const recommended = extractRecommendedProducts(reply, catalogProducts, 4);
    res.json({ reply, products: recommended });
  } catch (error) {
    console.error("POST /api/chat failed:", error);
    const mapped = sanitizeChatError(error);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

// src/server/adminExtendedRoutes.ts
var adminExtendedRouter = express3.Router();
adminExtendedRouter.use(requireAdmin);
var createSupplierSchema = z3.object({
  companyName: z3.string().trim().min(2, "Company name is required.").max(140),
  contactName: z3.string().trim().min(2, "Contact name is required.").max(120),
  email: z3.string().trim().email("Valid email is required.").max(180),
  password: z3.string().min(8, "Password must be at least 8 characters.").max(120),
  phone: z3.string().trim().max(30).default(""),
  gstNumber: z3.string().trim().max(40).default(""),
  warehouseCity: z3.string().trim().max(80).default("")
});
var updateSupplierSchema = z3.object({
  status: z3.enum(["active", "pending", "suspended"]).optional(),
  companyName: z3.string().trim().min(2).max(140).optional(),
  contactName: z3.string().trim().min(2).max(120).optional(),
  phone: z3.string().trim().max(30).optional(),
  gstNumber: z3.string().trim().max(40).optional(),
  warehouseCity: z3.string().trim().max(80).optional(),
  payoutNote: z3.string().trim().max(300).optional()
});
var reviewSubmissionSchema = z3.object({
  action: z3.enum(["approve", "request_changes", "reject", "list_to_store"]),
  approvedPriceMinor: z3.number().int().min(100).optional(),
  adminNote: z3.string().trim().max(600).default(""),
  categoryId: z3.number().int().positive().nullable().optional(),
  isFeatured: z3.boolean().optional()
});
var updateUserRoleSchema = z3.object({
  role: z3.enum(["customer", "supplier", "admin"])
});
adminExtendedRouter.get("/dashboard", async (_req, res) => {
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
      listedSubAgg
    ] = await Promise.all([
      db.select({ total: sql3`coalesce(sum(${orders.totalMinor}), 0)::int` }).from(orders).where(eq7(orders.paymentStatus, "paid")),
      db.select({ value: count2() }).from(orders),
      db.select({ value: count2() }).from(orders).where(sql3`${orders.fulfilmentStatus} IN ('confirmed', 'processing')`),
      db.select({ value: count2() }).from(products),
      db.select({ value: count2() }).from(products).where(eq7(products.isVisible, true)),
      db.select({ value: count2() }).from(products).where(sql3`${products.stock} <= 5`),
      db.select({ value: count2() }).from(categories),
      db.select({ value: count2() }).from(users).where(eq7(users.role, "customer")),
      db.select({ value: count2() }).from(newsletterSubscribers),
      db.select({ value: count2() }).from(suppliers),
      db.select({ value: count2() }).from(supplierProducts).where(eq7(supplierProducts.status, "pending_review")),
      db.select({ value: count2() }).from(supplierProducts).where(eq7(supplierProducts.status, "listed"))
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
        listedSupplierProducts: Number(listedSubAgg[0]?.value || 0)
      }
    });
  } catch (error) {
    console.error("GET /api/admin/dashboard failed:", error);
    res.status(500).json({ error: "Unable to load executive dashboard stats." });
  }
});
adminExtendedRouter.get("/suppliers", async (_req, res) => {
  try {
    const supplierRows = await db.select({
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
      updatedAt: suppliers.updatedAt
    }).from(suppliers).innerJoin(users, eq7(suppliers.userId, users.id)).orderBy(desc2(suppliers.createdAt));
    const listingAggs = await db.select({
      supplierId: supplierProducts.supplierId,
      totalListings: count2(),
      pendingListings: sql3`count(*) filter (where ${supplierProducts.status} = 'pending_review')::int`,
      listedProducts: sql3`count(*) filter (where ${supplierProducts.status} = 'listed')::int`,
      lowStockListings: sql3`count(*) filter (where ${supplierProducts.stock} <= 10 and ${supplierProducts.status} != 'rejected')::int`
    }).from(supplierProducts).groupBy(supplierProducts.supplierId);
    const aggMap = new Map(listingAggs.map((a) => [a.supplierId, a]));
    res.json({
      suppliers: supplierRows.map((row) => {
        const agg = aggMap.get(row.id);
        return {
          ...row,
          totalListings: Number(agg?.totalListings || 0),
          pendingListings: Number(agg?.pendingListings || 0),
          listedProducts: Number(agg?.listedProducts || 0),
          lowStockListings: Number(agg?.lowStockListings || 0)
        };
      })
    });
  } catch (error) {
    console.error("GET /api/admin/suppliers failed:", error);
    res.status(500).json({ error: "Unable to load suppliers." });
  }
});
adminExtendedRouter.post("/suppliers", async (req, res) => {
  const parsed = createSupplierSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid supplier details." });
    return;
  }
  const normalizedEmail = parsed.data.email.toLowerCase();
  try {
    const existing = await getUserByEmail(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    const { createdUser, createdSupplier } = await db.transaction(async (tx) => {
      const [userRow] = await tx.insert(users).values({
        uid: `supplier_${crypto7.randomUUID()}`,
        email: normalizedEmail,
        name: parsed.data.contactName,
        passwordHash: hashPassword(parsed.data.password),
        role: "supplier",
        authProvider: "email"
      }).returning();
      const [supplierRow] = await tx.insert(suppliers).values({
        userId: userRow.id,
        companyName: parsed.data.companyName,
        contactName: parsed.data.contactName,
        phone: parsed.data.phone,
        gstNumber: parsed.data.gstNumber.toUpperCase(),
        warehouseCity: parsed.data.warehouseCity,
        status: "active"
      }).returning();
      return { createdUser: userRow, createdSupplier: supplierRow };
    });
    res.status(201).json({
      supplier: {
        ...createdSupplier,
        email: createdUser.email,
        totalListings: 0,
        pendingListings: 0,
        listedProducts: 0,
        lowStockListings: 0
      }
    });
  } catch (error) {
    const pgCode = error?.code || error?.cause?.code;
    if (pgCode === "23505") {
      res.status(409).json({ error: "An account with this email already exists." });
      return;
    }
    console.error("POST /api/admin/suppliers failed:", error);
    res.status(500).json({ error: "Unable to create supplier account." });
  }
});
adminExtendedRouter.patch("/suppliers/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid supplier ID." });
    return;
  }
  const parsed = updateSupplierSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid supplier update." });
    return;
  }
  try {
    const [existing] = await db.select().from(suppliers).where(eq7(suppliers.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: "Supplier not found." });
      return;
    }
    const [updated] = await db.update(suppliers).set({
      status: parsed.data.status ?? existing.status,
      companyName: parsed.data.companyName ?? existing.companyName,
      contactName: parsed.data.contactName ?? existing.contactName,
      phone: parsed.data.phone ?? existing.phone,
      gstNumber: parsed.data.gstNumber ? parsed.data.gstNumber.toUpperCase() : existing.gstNumber,
      warehouseCity: parsed.data.warehouseCity ?? existing.warehouseCity,
      payoutNote: parsed.data.payoutNote ?? existing.payoutNote,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq7(suppliers.id, id)).returning();
    res.json({ supplier: updated });
  } catch (error) {
    console.error("PATCH /api/admin/suppliers/:id failed:", error);
    res.status(500).json({ error: "Unable to update supplier." });
  }
});
adminExtendedRouter.delete("/suppliers/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid supplier ID." });
    return;
  }
  try {
    const [existing] = await db.select().from(suppliers).where(eq7(suppliers.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: "Supplier not found." });
      return;
    }
    await db.transaction(async (tx) => {
      await tx.update(products).set({ supplierId: null }).where(eq7(products.supplierId, id));
      await tx.delete(suppliers).where(eq7(suppliers.id, id));
      const userOrders = await tx.select({ value: count2() }).from(orders).where(eq7(orders.userId, existing.userId));
      if (Number(userOrders[0]?.value || 0) === 0) {
        await tx.delete(users).where(sql3`${users.id} = ${existing.userId} AND ${users.role} = 'supplier'`);
      } else {
        await tx.update(users).set({ role: "customer", updatedAt: /* @__PURE__ */ new Date() }).where(sql3`${users.id} = ${existing.userId} AND ${users.role} = 'supplier'`);
      }
    });
    res.json({ deletedId: id });
  } catch (error) {
    console.error("DELETE /api/admin/suppliers/:id failed:", error);
    res.status(500).json({ error: "Unable to remove supplier account." });
  }
});
adminExtendedRouter.get("/supplier-products", async (_req, res) => {
  try {
    const rows = await db.select({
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
      updatedAt: supplierProducts.updatedAt
    }).from(supplierProducts).innerJoin(suppliers, eq7(supplierProducts.supplierId, suppliers.id)).innerJoin(users, eq7(suppliers.userId, users.id)).leftJoin(categories, eq7(supplierProducts.categoryId, categories.id)).leftJoin(products, eq7(supplierProducts.linkedProductId, products.id)).orderBy(desc2(supplierProducts.updatedAt));
    res.json({ submissions: rows });
  } catch (error) {
    console.error("GET /api/admin/supplier-products failed:", error);
    res.status(500).json({ error: "Unable to load supplier product submissions." });
  }
});
adminExtendedRouter.patch("/supplier-products/:id/review", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid submission ID." });
    return;
  }
  const parsed = reviewSubmissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid review decision." });
    return;
  }
  try {
    const [existing] = await db.select().from(supplierProducts).where(eq7(supplierProducts.id, id)).limit(1);
    if (!existing) {
      res.status(404).json({ error: "Supplier listing not found." });
      return;
    }
    const { nextStatus, shouldPublishToStore } = resolveAdminReviewAction(parsed.data.action);
    const finalPriceMinor = parsed.data.approvedPriceMinor ?? existing.approvedPriceMinor ?? existing.proposedPriceMinor;
    const finalCategoryId = parsed.data.categoryId !== void 0 ? parsed.data.categoryId : existing.categoryId;
    const { updated, linkedProductId } = await db.transaction(async (tx) => {
      let currentLinkedProductId = existing.linkedProductId;
      if (shouldPublishToStore) {
        const safeImages = Array.isArray(existing.images) && existing.images.length > 0 ? existing.images : ["/src/assets/images/hero_kova_collection_1795282144091.jpg"];
        if (currentLinkedProductId) {
          await tx.update(products).set({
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
            ...parsed.data.isFeatured !== void 0 ? { isFeatured: parsed.data.isFeatured } : {},
            updatedAt: /* @__PURE__ */ new Date()
          }).where(eq7(products.id, currentLinkedProductId));
        } else {
          const baseSlug = slugify(existing.name) || `item-${existing.id}`;
          const uniqueSlug = `${baseSlug}-${existing.id}`;
          const candidateSku = existing.sku.toUpperCase();
          const existingSkuRows = await tx.select({ id: products.id }).from(products).where(eq7(products.sku, candidateSku)).limit(1);
          const finalSku = existingSkuRows.length > 0 ? `${candidateSku}-S${existing.id}` : candidateSku;
          const [createdProduct] = await tx.insert(products).values({
            categoryId: finalCategoryId,
            supplierId: existing.supplierId,
            name: existing.name,
            slug: uniqueSlug,
            sku: finalSku,
            summary: existing.summary || existing.name,
            description: existing.description || existing.summary || existing.name,
            priceMinor: finalPriceMinor,
            currency: "INR",
            stock: existing.stock,
            images: safeImages,
            materials: existing.materials,
            dimensions: existing.dimensions,
            isVisible: true,
            isFeatured: Boolean(parsed.data.isFeatured)
          }).returning();
          currentLinkedProductId = createdProduct.id;
        }
      }
      const [updatedRow] = await tx.update(supplierProducts).set({
        status: nextStatus,
        linkedProductId: currentLinkedProductId,
        categoryId: finalCategoryId,
        approvedPriceMinor: nextStatus === "approved" || nextStatus === "listed" ? finalPriceMinor : existing.approvedPriceMinor,
        adminNote: parsed.data.adminNote,
        reviewedAt: /* @__PURE__ */ new Date(),
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq7(supplierProducts.id, id)).returning();
      return { updated: updatedRow, linkedProductId: currentLinkedProductId };
    });
    if (shouldPublishToStore) {
      invalidateChatCatalogCache();
    }
    res.json({ submission: updated, publishedProductId: shouldPublishToStore ? linkedProductId : null });
  } catch (error) {
    console.error("PATCH /api/admin/supplier-products/:id/review failed:", error);
    res.status(500).json({ error: "Unable to process listing review." });
  }
});
adminExtendedRouter.delete("/supplier-products/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid submission ID." });
    return;
  }
  try {
    const [deleted] = await db.delete(supplierProducts).where(eq7(supplierProducts.id, id)).returning({ id: supplierProducts.id });
    if (!deleted) {
      res.status(404).json({ error: "Supplier listing not found." });
      return;
    }
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error("DELETE /api/admin/supplier-products/:id failed:", error);
    res.status(500).json({ error: "Unable to delete supplier submission." });
  }
});
adminExtendedRouter.get("/users", async (_req, res) => {
  try {
    const userRows = await db.select({
      id: users.id,
      uid: users.uid,
      name: users.name,
      email: users.email,
      role: users.role,
      authProvider: users.authProvider,
      createdAt: users.createdAt,
      supplierCompany: suppliers.companyName
    }).from(users).leftJoin(suppliers, eq7(users.id, suppliers.userId)).orderBy(desc2(users.createdAt));
    const orderAggs = await db.select({
      userId: orders.userId,
      orderCount: count2(),
      totalSpentMinor: sql3`coalesce(sum(${orders.totalMinor}), 0)::int`
    }).from(orders).groupBy(orders.userId);
    const aggMap = new Map(orderAggs.map((o) => [o.userId, o]));
    res.json({
      users: userRows.map((u) => ({
        ...u,
        supplierCompany: u.supplierCompany ?? null,
        orderCount: Number(aggMap.get(u.id)?.orderCount || 0),
        totalSpentMinor: Number(aggMap.get(u.id)?.totalSpentMinor || 0)
      }))
    });
  } catch (error) {
    console.error("GET /api/admin/users failed:", error);
    res.status(500).json({ error: "Unable to load users directory." });
  }
});
adminExtendedRouter.patch("/users/:id/role", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid user ID." });
    return;
  }
  const parsed = updateUserRoleSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid role selection." });
    return;
  }
  if (req.dbUser?.id === id && parsed.data.role !== "admin") {
    res.status(400).json({ error: "You cannot remove your own administrator role." });
    return;
  }
  try {
    const [updated] = await db.update(users).set({ role: parsed.data.role, updatedAt: /* @__PURE__ */ new Date() }).where(eq7(users.id, id)).returning({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role
    });
    if (!updated) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    res.json({ user: updated });
  } catch (error) {
    console.error("PATCH /api/admin/users/:id/role failed:", error);
    res.status(500).json({ error: "Unable to update user role." });
  }
});
adminExtendedRouter.patch("/users/:id/password", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid user ID." });
    return;
  }
  const parsed = z3.object({ password: z3.string().min(8, "Password must be at least 8 characters.").max(120) }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid password." });
    return;
  }
  try {
    const [updated] = await db.update(users).set({ passwordHash: hashPassword(parsed.data.password), updatedAt: /* @__PURE__ */ new Date() }).where(eq7(users.id, id)).returning({ id: users.id, email: users.email });
    if (!updated) {
      res.status(404).json({ error: "User not found." });
      return;
    }
    res.json({ updated: true, email: updated.email });
  } catch (error) {
    console.error("PATCH /api/admin/users/:id/password failed:", error);
    res.status(500).json({ error: "Unable to update user password." });
  }
});
adminExtendedRouter.get("/payments", async (_req, res) => {
  try {
    const rows = await db.select({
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
      createdAt: paymentAttempts.createdAt
    }).from(paymentAttempts).innerJoin(users, eq7(paymentAttempts.userId, users.id)).leftJoin(orders, eq7(paymentAttempts.orderId, orders.id)).orderBy(desc2(paymentAttempts.createdAt)).limit(150);
    res.json({ payments: rows });
  } catch (error) {
    console.error("GET /api/admin/payments failed:", error);
    res.status(500).json({ error: "Unable to load payment attempts." });
  }
});

// src/server/routes.ts
var apiRouter = express4.Router();
apiRouter.get("/health", (_req, res) => {
  res.json({
    ok: true,
    databaseConfigured: isDatabaseConfigured
  });
});
apiRouter.use(async (_req, res, next) => {
  if (!isDatabaseConfigured) {
    res.status(503).json({
      error: "Database is not configured. Add DATABASE_URL (PostgreSQL) in your Vercel Environment Variables and redeploy."
    });
    return;
  }
  try {
    await ensureSeeded();
  } catch (err) {
    console.error("Lazy seed warning:", err);
  }
  next();
});
var signupSchema = z4.object({
  name: z4.string().trim().min(2, "Please enter your full name (at least 2 characters).").max(120),
  email: z4.string().trim().email("Please enter a valid email address.").max(180),
  password: z4.string().min(8, "Password must be at least 8 characters.").max(120),
  guestToken: z4.string().optional(),
  guestItems: z4.array(
    z4.object({
      productId: z4.number().int().positive(),
      quantity: z4.number().int().positive().max(99)
    })
  ).optional()
});
var loginSchema = z4.object({
  email: z4.string().trim().email("Please enter a valid email address."),
  password: z4.string().min(1, "Password is required."),
  guestToken: z4.string().optional(),
  guestItems: z4.array(
    z4.object({
      productId: z4.number().int().positive(),
      quantity: z4.number().int().positive().max(99)
    })
  ).optional()
});
var shippingSchema = z4.object({
  fullName: z4.string().trim().min(2, "Recipient name is required.").max(120),
  email: z4.string().trim().email("Valid email is required.").max(180),
  phone: z4.string().trim().min(7, "Phone number is required.").max(30),
  address: z4.string().trim().min(5, "Street address is required.").max(250),
  city: z4.string().trim().min(2, "City is required.").max(100),
  postalCode: z4.string().trim().min(3, "Postal code is required.").max(20),
  country: z4.string().trim().min(2).max(80).default("India")
});
var productWriteSchema = z4.object({
  name: z4.string().trim().min(2, "Product name is required.").max(160),
  slug: z4.string().trim().max(160).optional(),
  sku: z4.string().trim().min(2, "SKU is required.").max(60),
  categoryId: z4.number().int().positive().nullable().optional(),
  summary: z4.string().trim().min(4, "Short summary is required.").max(300),
  description: z4.string().trim().min(8, "Full description is required.").max(4e3),
  priceMinor: z4.number().int().min(100, "Price must be at least \u20B91.00."),
  stock: z4.number().int().min(0, "Stock cannot be negative.").max(1e5),
  images: z4.array(z4.string().trim().min(1)).max(10).default([]),
  materials: z4.string().trim().max(300).default(""),
  dimensions: z4.string().trim().max(200).default(""),
  isVisible: z4.boolean().default(true),
  isFeatured: z4.boolean().default(false)
});
var categoryWriteSchema = z4.object({
  name: z4.string().trim().min(2, "Category name is required.").max(80),
  slug: z4.string().trim().max(100).optional(),
  description: z4.string().trim().max(300).default(""),
  sortOrder: z4.number().int().min(0).max(999).default(0)
});
apiRouter.get("/categories", async (_req, res) => {
  try {
    const catRows = await db.select().from(categories).orderBy(asc3(categories.sortOrder), asc3(categories.name));
    const counts = await db.select({
      categoryId: products.categoryId,
      productCount: count3()
    }).from(products).where(eq8(products.isVisible, true)).groupBy(products.categoryId);
    const countMap = new Map(counts.map((c) => [c.categoryId, Number(c.productCount)]));
    applyPublicCatalogCache(res);
    res.json({
      categories: catRows.map((c) => ({
        ...c,
        productCount: countMap.get(c.id) ?? 0
      }))
    });
  } catch (error) {
    console.error("GET /api/categories failed:", error);
    res.status(500).json({ error: "Unable to load categories." });
  }
});
apiRouter.get("/products", async (req, res) => {
  try {
    const categorySlug = typeof req.query.category === "string" ? req.query.category.trim() : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const inStockOnly = req.query.inStock === "true";
    const featuredOnly = req.query.featured === "true";
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;
    const sort = typeof req.query.sort === "string" ? req.query.sort : "featured";
    const conditions = [eq8(products.isVisible, true)];
    if (categorySlug && categorySlug !== "all") {
      const [cat] = await db.select({ id: categories.id }).from(categories).where(eq8(categories.slug, categorySlug)).limit(1);
      if (!cat) {
        res.json({ products: [] });
        return;
      }
      conditions.push(eq8(products.categoryId, cat.id));
    }
    if (search) {
      const pattern = `%${search}%`;
      conditions.push(
        or(
          ilike(products.name, pattern),
          ilike(products.summary, pattern),
          ilike(products.description, pattern),
          ilike(products.materials, pattern),
          ilike(products.sku, pattern)
        )
      );
    }
    if (inStockOnly) {
      conditions.push(gte(products.stock, 1));
    }
    if (featuredOnly) {
      conditions.push(eq8(products.isFeatured, true));
    }
    if (minPrice !== null && !Number.isNaN(minPrice) && minPrice >= 0) {
      conditions.push(gte(products.priceMinor, Math.round(minPrice * 100)));
    }
    if (maxPrice !== null && !Number.isNaN(maxPrice) && maxPrice > 0) {
      conditions.push(lte(products.priceMinor, Math.round(maxPrice * 100)));
    }
    const orderByClause = sort === "price_asc" ? [asc3(products.priceMinor), asc3(products.name)] : sort === "price_desc" ? [desc3(products.priceMinor), asc3(products.name)] : sort === "newest" ? [desc3(products.createdAt), asc3(products.name)] : [desc3(products.isFeatured), desc3(products.createdAt), asc3(products.id)];
    const rows = await db.select({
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
      isVisible: products.isVisible,
      isFeatured: products.isFeatured,
      createdAt: products.createdAt
    }).from(products).leftJoin(categories, eq8(products.categoryId, categories.id)).where(and4(...conditions)).orderBy(...orderByClause);
    applyPublicCatalogCache(res);
    res.json({ products: rows });
  } catch (error) {
    console.error("GET /api/products failed:", error);
    res.status(500).json({ error: "Unable to load product catalogue." });
  }
});
apiRouter.get("/products/:slug", async (req, res) => {
  try {
    const slug = req.params.slug.trim();
    const rows = await db.select({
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
      isVisible: products.isVisible,
      isFeatured: products.isFeatured,
      createdAt: products.createdAt
    }).from(products).leftJoin(categories, eq8(products.categoryId, categories.id)).where(and4(eq8(products.slug, slug), eq8(products.isVisible, true))).limit(1);
    if (!rows[0]) {
      res.status(404).json({ error: "Product not found." });
      return;
    }
    const product = rows[0];
    const related = await db.select({
      id: products.id,
      name: products.name,
      slug: products.slug,
      summary: products.summary,
      priceMinor: products.priceMinor,
      currency: products.currency,
      stock: products.stock,
      images: products.images,
      categoryName: categories.name
    }).from(products).leftJoin(categories, eq8(products.categoryId, categories.id)).where(and4(eq8(products.isVisible, true), sql4`${products.id} != ${product.id}`)).orderBy(desc3(products.isFeatured), asc3(products.id)).limit(3);
    applyPublicCatalogCache(res);
    res.json({ product, related });
  } catch (error) {
    console.error("GET /api/products/:slug failed:", error);
    res.status(500).json({ error: "Unable to load product details." });
  }
});
var newsletterSchema = z4.object({
  email: z4.string().trim().email("Please enter a valid email address.").max(180),
  source: z4.string().trim().max(40).default("footer")
});
apiRouter.post("/newsletter/subscribe", async (req, res) => {
  const parsed = newsletterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || "Please enter a valid email address."
    });
    return;
  }
  const normalizedEmail = parsed.data.email.toLowerCase();
  try {
    const [existing] = await db.select().from(newsletterSubscribers).where(eq8(newsletterSubscribers.email, normalizedEmail)).limit(1);
    if (existing) {
      res.status(200).json({
        subscribed: true,
        alreadySubscribed: true,
        subscriber: {
          id: existing.id,
          email: existing.email,
          source: existing.source,
          subscribedAt: existing.subscribedAt
        },
        message: "This email is already on the KOVA collection dispatch list."
      });
      return;
    }
    const [created] = await db.insert(newsletterSubscribers).values({
      email: normalizedEmail,
      source: parsed.data.source || "footer"
    }).returning();
    res.status(201).json({
      subscribed: true,
      alreadySubscribed: false,
      subscriber: {
        id: created.id,
        email: created.email,
        source: created.source,
        subscribedAt: created.subscribedAt
      },
      message: "Subscribed \u2014 we will notify you when new KOVA collections release."
    });
  } catch (error) {
    const pgCode = error?.code || error?.cause?.code;
    if (pgCode === "23505") {
      res.status(200).json({
        subscribed: true,
        alreadySubscribed: true,
        message: "This email is already on the KOVA collection dispatch list."
      });
      return;
    }
    console.error("POST /api/newsletter/subscribe failed:", error);
    res.status(500).json({ error: "Unable to save your subscription right now. Please try again." });
  }
});
apiRouter.post("/auth/signup", async (req, res) => {
  const parsed = signupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid signup details." });
    return;
  }
  const { name, email, password, guestToken, guestItems } = parsed.data;
  const normalizedEmail = email.toLowerCase();
  try {
    const existing = await getUserByEmail(normalizedEmail);
    if (existing) {
      res.status(409).json({ error: "An account with this email already exists. Please sign in." });
      return;
    }
    const [created] = await db.insert(users).values({
      uid: `local_${crypto8.randomUUID()}`,
      email: normalizedEmail,
      name,
      passwordHash: hashPassword(password),
      role: "customer",
      authProvider: "email"
    }).returning();
    const token = await createSessionForUser(created.id);
    setSessionCookie(req, res, token);
    const cart = await mergeGuestCartIntoUserCart({
      userId: created.id,
      guestToken,
      fallbackItems: guestItems
    });
    res.status(201).json({
      token,
      user: {
        id: created.id,
        uid: created.uid,
        email: created.email,
        name: created.name,
        role: created.role,
        authProvider: created.authProvider
      },
      cart
    });
  } catch (error) {
    console.error("POST /api/auth/signup failed:", error);
    res.status(500).json({ error: "Unable to create account right now." });
  }
});
apiRouter.post("/auth/login", async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid login credentials." });
    return;
  }
  const { email, password, guestToken, guestItems } = parsed.data;
  const normalizedEmail = email.toLowerCase();
  try {
    const user = await getUserByEmail(normalizedEmail);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: "Incorrect email or password." });
      return;
    }
    const token = await createSessionForUser(user.id);
    setSessionCookie(req, res, token);
    const cart = await mergeGuestCartIntoUserCart({
      userId: user.id,
      guestToken,
      fallbackItems: guestItems
    });
    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        name: user.name,
        role: user.role,
        authProvider: user.authProvider
      },
      cart
    });
  } catch (error) {
    console.error("POST /api/auth/login failed:", error);
    res.status(500).json({ error: "Unable to sign in right now." });
  }
});
apiRouter.post("/auth/google", async (req, res) => {
  const authHeader = req.headers.authorization;
  const idToken = authHeader && authHeader.startsWith("Bearer ") ? authHeader.slice("Bearer ".length).trim() : "";
  if (!idToken) {
    res.status(401).json({ error: "Missing Firebase ID token." });
    return;
  }
  let decoded;
  try {
    decoded = await verifyFirebaseIdToken(idToken);
  } catch (error) {
    console.error("POST /api/auth/google token verification failed:", error);
    const msg = error instanceof Error ? error.message : "";
    if (msg.toLowerCase().includes("expired")) {
      res.status(401).json({ error: "Your Google Sign-In session expired. Please try again." });
      return;
    }
    res.status(401).json({ error: "Unable to verify Google Sign-In token. Please try signing in again." });
    return;
  }
  let user;
  try {
    const email = decoded.email || `${decoded.uid}@google.local`;
    const name = decoded.name || email.split("@")[0] || "Customer";
    user = await upsertGoogleUser(decoded.uid, email, name, Boolean(decoded.email_verified));
  } catch (error) {
    console.error("POST /api/auth/google user sync failed:", error);
    res.status(500).json({ error: "Google Sign-In succeeded, but syncing your account failed. Please retry." });
    return;
  }
  const guestToken = typeof req.body?.guestToken === "string" ? req.body.guestToken : void 0;
  const guestItems = Array.isArray(req.body?.guestItems) ? req.body.guestItems : void 0;
  try {
    const cart = await mergeGuestCartIntoUserCart({
      userId: user.id,
      guestToken,
      fallbackItems: guestItems
    });
    res.json({ user, cart });
  } catch (error) {
    console.error("POST /api/auth/google cart merge failed, loading user cart instead:", error);
    const fallbackCart = await loadHydratedCart({ userId: user.id });
    res.json({ user, cart: fallbackCart });
  }
});
apiRouter.post("/auth/logout", optionalAuth, async (req, res) => {
  if (req.authToken) {
    await revokeSessionToken(req.authToken);
  }
  clearSessionCookie(req, res);
  res.json({ ok: true });
});
apiRouter.get("/auth/session", optionalAuth, async (req, res) => {
  res.json({ user: req.dbUser ?? null });
});
apiRouter.get("/auth/me", requireAuth, async (req, res) => {
  res.json({ user: req.dbUser });
});
apiRouter.get("/cart", optionalAuth, async (req, res) => {
  try {
    const cart = await loadHydratedCart({
      userId: req.dbUser?.id,
      guestToken: req.guestCartToken
    });
    res.json({ cart });
  } catch (error) {
    res.status(500).json({ error: error.message || "Failed to load cart." });
  }
});
apiRouter.post("/cart/items", optionalAuth, async (req, res) => {
  const schema = z4.object({
    productId: z4.number().int().positive(),
    quantity: z4.number().int().min(1).max(50).default(1)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Valid productId and quantity are required." });
    return;
  }
  if (!req.dbUser && !req.guestCartToken) {
    res.status(400).json({ error: "Missing guest cart token header." });
    return;
  }
  try {
    const cart = await upsertCartItem({
      userId: req.dbUser?.id,
      guestToken: req.guestCartToken,
      productId: parsed.data.productId,
      quantityDelta: parsed.data.quantity
    });
    res.json({ cart });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    const isClientError = msg.includes("stock") || msg.includes("available") || msg.includes("Missing cart session");
    if (isClientError) {
      res.status(400).json({ error: msg });
      return;
    }
    console.error("POST /api/cart/items failed:", error);
    res.status(500).json({ error: "Unable to add item to cart right now. Please try again." });
  }
});
apiRouter.patch("/cart/items/:productId", optionalAuth, async (req, res) => {
  const productId = Number(req.params.productId);
  const schema = z4.object({ quantity: z4.number().int().min(0).max(99) });
  const parsed = schema.safeParse(req.body);
  if (!Number.isInteger(productId) || productId <= 0 || !parsed.success) {
    res.status(400).json({ error: "Valid productId and quantity are required." });
    return;
  }
  if (!req.dbUser && !req.guestCartToken) {
    res.status(400).json({ error: "Missing guest cart token header." });
    return;
  }
  try {
    const cart = await upsertCartItem({
      userId: req.dbUser?.id,
      guestToken: req.guestCartToken,
      productId,
      absoluteQuantity: parsed.data.quantity
    });
    res.json({ cart });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "";
    const isClientError = msg.includes("stock") || msg.includes("available") || msg.includes("Missing cart session");
    if (isClientError) {
      res.status(400).json({ error: msg });
      return;
    }
    console.error("PATCH /api/cart/items/:productId failed:", error);
    res.status(500).json({ error: "Unable to update cart quantity right now. Please try again." });
  }
});
apiRouter.delete("/cart/items/:productId", optionalAuth, async (req, res) => {
  const productId = Number(req.params.productId);
  if (!Number.isInteger(productId) || productId <= 0) {
    res.status(400).json({ error: "Valid productId is required." });
    return;
  }
  try {
    const cart = await removeCartItem({
      userId: req.dbUser?.id,
      guestToken: req.guestCartToken,
      productId
    });
    res.json({ cart });
  } catch (error) {
    res.status(500).json({ error: error.message || "Unable to remove cart item." });
  }
});
apiRouter.post("/cart/merge", requireAuth, async (req, res) => {
  const guestToken = typeof req.body?.guestToken === "string" ? req.body.guestToken : void 0;
  const fallbackItems = Array.isArray(req.body?.guestItems) ? req.body.guestItems : void 0;
  try {
    const cart = await mergeGuestCartIntoUserCart({
      userId: req.dbUser.id,
      guestToken,
      fallbackItems
    });
    res.json({ cart });
  } catch (error) {
    res.status(500).json({ error: error.message || "Unable to merge cart." });
  }
});
apiRouter.get("/payments/config", (_req, res) => {
  applyPublicConfigCache(res);
  res.json(getPublicPaymentConfig());
});
apiRouter.post("/checkout/create-attempt", requireAuth, async (req, res) => {
  const parsed = z4.object({
    shipping: shippingSchema,
    idempotencyKey: z4.string().trim().max(120).optional()
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || "Please complete all shipping fields."
    });
    return;
  }
  try {
    const attempt = await createPaymentAttemptFromCart({
      userId: req.dbUser.id,
      shippingDetails: parsed.data.shipping,
      idempotencyKey: parsed.data.idempotencyKey
    });
    const config = getPublicPaymentConfig();
    res.status(201).json({
      attempt: {
        id: attempt.id,
        provider: attempt.provider,
        providerOrderId: attempt.providerOrderId,
        amountMinor: attempt.amountMinor,
        subtotalMinor: attempt.subtotalMinor,
        shippingMinor: attempt.shippingMinor,
        taxMinor: attempt.taxMinor,
        currency: attempt.currency,
        status: attempt.status
      },
      gateway: {
        mode: config.mode,
        keyId: config.keyId,
        livePaymentsBlocked: true
      }
    });
  } catch (error) {
    res.status(400).json({ error: error.message || "Unable to start checkout." });
  }
});
apiRouter.post("/checkout/cod", requireAuth, async (req, res) => {
  const parsed = z4.object({
    shipping: shippingSchema
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: parsed.error.issues[0]?.message || "Please complete all shipping fields."
    });
    return;
  }
  try {
    const order = await createCodOrderFromCart({
      userId: req.dbUser.id,
      shippingDetails: parsed.data.shipping
    });
    res.status(201).json({ order });
  } catch (error) {
    res.status(400).json({ error: error.message || "Unable to place Cash on Delivery order." });
  }
});
apiRouter.post("/payments/:attemptId/sandbox-authorize", requireAuth, async (req, res) => {
  const config = getPublicPaymentConfig();
  if (config.mode !== "razorpay_sandbox") {
    res.status(403).json({
      error: "Sandbox simulator endpoint is disabled when Razorpay Test Mode keys are active."
    });
    return;
  }
  const attemptId = Number(req.params.attemptId);
  const outcomeSchema = z4.object({
    outcome: z4.enum(["captured", "pending", "tampered"])
  });
  const parsed = outcomeSchema.safeParse(req.body);
  if (!Number.isInteger(attemptId) || !parsed.success) {
    res.status(400).json({ error: "Invalid sandbox simulation parameters." });
    return;
  }
  const [attempt] = await db.select().from(paymentAttempts).where(and4(eq8(paymentAttempts.id, attemptId), eq8(paymentAttempts.userId, req.dbUser.id))).limit(1);
  if (!attempt || attempt.provider !== "razorpay_sandbox") {
    res.status(404).json({ error: "Sandbox payment attempt not found." });
    return;
  }
  const signed = issueSandboxSignedCallback(attempt.providerOrderId, parsed.data.outcome);
  res.json({
    providerOrderId: attempt.providerOrderId,
    providerPaymentId: signed.providerPaymentId,
    signature: signed.signature
  });
});
apiRouter.post("/payments/verify", requireAuth, async (req, res) => {
  const parsed = z4.object({
    attemptId: z4.number().int().positive(),
    providerOrderId: z4.string().trim().min(3),
    providerPaymentId: z4.string().trim().min(3),
    signature: z4.string().trim().min(8)
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Incomplete payment verification payload." });
    return;
  }
  try {
    const result = await verifyAndProcessPayment({
      userId: req.dbUser.id,
      attemptId: parsed.data.attemptId,
      providerOrderId: parsed.data.providerOrderId,
      providerPaymentId: parsed.data.providerPaymentId,
      signature: parsed.data.signature
    });
    if (result.status === "uncertain" || result.status === "failed") {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  } catch (error) {
    console.error("POST /api/payments/verify failed:", error);
    res.status(400).json({
      status: "uncertain",
      error: error.message || "Payment verification failed."
    });
  }
});
apiRouter.post("/payments/:attemptId/mark-outcome", requireAuth, async (req, res) => {
  const attemptId = Number(req.params.attemptId);
  const parsed = z4.object({
    outcome: z4.enum(["failed", "cancelled"]),
    reason: z4.string().trim().max(250).optional()
  }).safeParse(req.body);
  if (!Number.isInteger(attemptId) || !parsed.success) {
    res.status(400).json({ error: "Invalid payment outcome parameters." });
    return;
  }
  try {
    const result = await recordNonSuccessPaymentOutcome({
      userId: req.dbUser.id,
      attemptId,
      outcome: parsed.data.outcome,
      reason: parsed.data.reason
    });
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message || "Unable to record payment status." });
  }
});
apiRouter.post("/payments/:attemptId/recheck", requireAuth, async (req, res) => {
  const attemptId = Number(req.params.attemptId);
  if (!Number.isInteger(attemptId) || attemptId <= 0) {
    res.status(400).json({ error: "Invalid payment attempt ID." });
    return;
  }
  try {
    const result = await recheckPendingPaymentAttempt({
      userId: req.dbUser.id,
      attemptId
    });
    res.json(result);
  } catch (error) {
    res.status(400).json({ error: error.message || "Unable to re-check payment status." });
  }
});
apiRouter.post("/payments/razorpay/webhook", async (req, res) => {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || "";
  const signature = req.headers["x-razorpay-signature"];
  const rawBody = req.rawBody;
  if (!webhookSecret || typeof signature !== "string" || !rawBody) {
    res.status(400).json({ error: "Webhook verification configuration or signature missing." });
    return;
  }
  if (!verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret)) {
    res.status(401).json({ error: "Invalid webhook signature." });
    return;
  }
  try {
    const event = req.body;
    const entity = event.payload?.payment?.entity;
    if (!entity?.order_id || !entity?.id) {
      res.json({ received: true });
      return;
    }
    const [attempt] = await db.select().from(paymentAttempts).where(eq8(paymentAttempts.providerOrderId, entity.order_id)).limit(1);
    if (!attempt) {
      res.json({ received: true });
      return;
    }
    if (event.event === "payment.captured") {
      await finalizeConfirmedOrderForAttempt({
        attemptId: attempt.id,
        providerPaymentId: entity.id
      });
    } else if (event.event === "payment.failed" && attempt.status !== "succeeded") {
      await db.update(paymentAttempts).set({
        status: "failed",
        providerPaymentId: entity.id,
        failureReason: entity.error_description || "Payment failed via Razorpay webhook.",
        updatedAt: /* @__PURE__ */ new Date()
      }).where(eq8(paymentAttempts.id, attempt.id));
    }
    res.json({ received: true });
  } catch (error) {
    console.error("Webhook processing error:", error);
    res.status(500).json({ error: "Webhook processing failed." });
  }
});
apiRouter.get("/orders", requireAuth, async (req, res) => {
  try {
    const customerOrders = await db.select().from(orders).where(eq8(orders.userId, req.dbUser.id)).orderBy(desc3(orders.createdAt));
    const orderIds = customerOrders.map((o) => o.id);
    const items = orderIds.length > 0 ? await db.select().from(orderItems).where(sql4`${orderItems.orderId} IN (${sql4.join(orderIds, sql4`, `)})`) : [];
    const itemsByOrderId = /* @__PURE__ */ new Map();
    for (const item of items) {
      const list = itemsByOrderId.get(item.orderId) ?? [];
      list.push(item);
      itemsByOrderId.set(item.orderId, list);
    }
    const recentAttempts = await db.select({
      id: paymentAttempts.id,
      provider: paymentAttempts.provider,
      providerOrderId: paymentAttempts.providerOrderId,
      status: paymentAttempts.status,
      amountMinor: paymentAttempts.amountMinor,
      currency: paymentAttempts.currency,
      failureReason: paymentAttempts.failureReason,
      orderId: paymentAttempts.orderId,
      createdAt: paymentAttempts.createdAt
    }).from(paymentAttempts).where(eq8(paymentAttempts.userId, req.dbUser.id)).orderBy(desc3(paymentAttempts.createdAt)).limit(10);
    res.json({
      orders: customerOrders.map((o) => ({
        ...o,
        items: itemsByOrderId.get(o.id) ?? []
      })),
      paymentAttempts: recentAttempts.filter((a) => a.status !== "succeeded")
    });
  } catch (error) {
    console.error("GET /api/orders failed:", error);
    res.status(500).json({ error: "Unable to load order history." });
  }
});
apiRouter.get("/orders/:orderNumber", requireAuth, async (req, res) => {
  try {
    const orderNumber = req.params.orderNumber.trim();
    const [order] = await db.select().from(orders).where(eq8(orders.orderNumber, orderNumber)).limit(1);
    if (!order) {
      res.status(404).json({ error: "Order not found." });
      return;
    }
    if (order.userId !== req.dbUser.id && req.dbUser.role !== "admin") {
      res.status(403).json({ error: "You do not have permission to view this order." });
      return;
    }
    const items = await db.select().from(orderItems).where(eq8(orderItems.orderId, order.id));
    const [attempt] = await db.select({
      id: paymentAttempts.id,
      provider: paymentAttempts.provider,
      providerOrderId: paymentAttempts.providerOrderId,
      providerPaymentId: paymentAttempts.providerPaymentId,
      status: paymentAttempts.status,
      verifiedAt: paymentAttempts.verifiedAt
    }).from(paymentAttempts).where(eq8(paymentAttempts.orderId, order.id)).limit(1);
    res.json({
      order: {
        ...order,
        items,
        paymentAttempt: attempt ?? null
      }
    });
  } catch (error) {
    console.error("GET /api/orders/:orderNumber failed:", error);
    res.status(500).json({ error: "Unable to load order details." });
  }
});
apiRouter.get("/admin/overview", requireAdmin, async (_req, res) => {
  try {
    const [allOrders, allProducts, allUsers, allCategories, allSubscribers] = await Promise.all([
      db.select({
        totalMinor: orders.totalMinor,
        fulfilmentStatus: orders.fulfilmentStatus
      }).from(orders),
      db.select({
        id: products.id,
        stock: products.stock,
        isVisible: products.isVisible
      }).from(products),
      db.select({ id: users.id, role: users.role }).from(users),
      db.select({ id: categories.id }).from(categories),
      db.select({ id: newsletterSubscribers.id }).from(newsletterSubscribers)
    ]);
    const confirmedRevenueMinor = allOrders.filter((o) => o.fulfilmentStatus !== "cancelled").reduce((sum, o) => sum + o.totalMinor, 0);
    const pendingFulfilmentCount = allOrders.filter(
      (o) => o.fulfilmentStatus === "confirmed" || o.fulfilmentStatus === "processing"
    ).length;
    const lowStockCount = allProducts.filter((p) => p.stock <= 5).length;
    res.json({
      stats: {
        confirmedRevenueMinor,
        totalOrders: allOrders.length,
        pendingFulfilmentCount,
        totalProducts: allProducts.length,
        visibleProducts: allProducts.filter((p) => p.isVisible).length,
        lowStockCount,
        totalCategories: allCategories.length,
        totalCustomers: allUsers.filter((u) => u.role === "customer").length,
        totalSubscribers: allSubscribers.length
      }
    });
  } catch (error) {
    console.error("GET /api/admin/overview failed:", error);
    res.status(500).json({ error: "Unable to load admin overview." });
  }
});
apiRouter.get("/admin/products", requireAdmin, async (_req, res) => {
  try {
    const rows = await db.select({
      id: products.id,
      categoryId: products.categoryId,
      categoryName: categories.name,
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
      isVisible: products.isVisible,
      isFeatured: products.isFeatured,
      createdAt: products.createdAt,
      updatedAt: products.updatedAt
    }).from(products).leftJoin(categories, eq8(products.categoryId, categories.id)).orderBy(desc3(products.updatedAt), asc3(products.id));
    res.json({ products: rows });
  } catch (error) {
    console.error("GET /api/admin/products failed:", error);
    res.status(500).json({ error: "Unable to load admin products." });
  }
});
apiRouter.post("/admin/products", requireAdmin, async (req, res) => {
  const parsed = productWriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid product fields." });
    return;
  }
  const data = parsed.data;
  const slug = slugify(data.slug || data.name);
  if (!slug) {
    res.status(400).json({ error: "Product slug could not be generated from name." });
    return;
  }
  try {
    const [created] = await db.insert(products).values({
      categoryId: data.categoryId ?? null,
      name: data.name,
      slug,
      sku: data.sku.toUpperCase(),
      summary: data.summary,
      description: data.description,
      priceMinor: data.priceMinor,
      currency: "INR",
      stock: data.stock,
      images: data.images,
      materials: data.materials,
      dimensions: data.dimensions,
      isVisible: data.isVisible,
      isFeatured: data.isFeatured
    }).returning();
    invalidateChatCatalogCache();
    res.status(201).json({ product: created });
  } catch (error) {
    const pgCode = error?.code || error?.cause?.code;
    if (pgCode === "23505") {
      res.status(409).json({ error: "A product with that slug or SKU already exists." });
      return;
    }
    console.error("POST /api/admin/products failed:", error);
    res.status(500).json({ error: "Unable to create product." });
  }
});
apiRouter.patch("/admin/products/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid product ID." });
    return;
  }
  const parsed = productWriteSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid product update." });
    return;
  }
  const patch = {
    ...parsed.data,
    updatedAt: /* @__PURE__ */ new Date()
  };
  if (parsed.data.slug !== void 0) {
    patch.slug = slugify(parsed.data.slug || parsed.data.name || "");
  }
  if (parsed.data.sku !== void 0) {
    patch.sku = parsed.data.sku.toUpperCase();
  }
  try {
    const [updated] = await db.update(products).set(patch).where(eq8(products.id, id)).returning();
    if (!updated) {
      res.status(404).json({ error: "Product not found." });
      return;
    }
    invalidateChatCatalogCache();
    res.json({ product: updated });
  } catch (error) {
    const pgCode = error?.code || error?.cause?.code;
    if (pgCode === "23505") {
      res.status(409).json({ error: "Another product already uses that slug or SKU." });
      return;
    }
    console.error("PATCH /api/admin/products/:id failed:", error);
    res.status(500).json({ error: "Unable to update product." });
  }
});
apiRouter.delete("/admin/products/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid product ID." });
    return;
  }
  try {
    const [deleted] = await db.delete(products).where(eq8(products.id, id)).returning({ id: products.id });
    if (!deleted) {
      res.status(404).json({ error: "Product not found." });
      return;
    }
    invalidateChatCatalogCache();
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error("DELETE /api/admin/products/:id failed:", error);
    res.status(500).json({ error: "Unable to delete product." });
  }
});
apiRouter.get("/admin/categories", requireAdmin, async (_req, res) => {
  try {
    const rows = await db.select().from(categories).orderBy(asc3(categories.sortOrder), asc3(categories.name));
    const counts = await db.select({ categoryId: products.categoryId, productCount: count3() }).from(products).groupBy(products.categoryId);
    const map = new Map(counts.map((c) => [c.categoryId, Number(c.productCount)]));
    res.json({
      categories: rows.map((c) => ({
        ...c,
        productCount: map.get(c.id) ?? 0
      }))
    });
  } catch (error) {
    console.error("GET /api/admin/categories failed:", error);
    res.status(500).json({ error: "Unable to load categories." });
  }
});
apiRouter.post("/admin/categories", requireAdmin, async (req, res) => {
  const parsed = categoryWriteSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid category details." });
    return;
  }
  const slug = slugify(parsed.data.slug || parsed.data.name);
  if (!slug) {
    res.status(400).json({ error: "Category slug could not be generated." });
    return;
  }
  try {
    const [created] = await db.insert(categories).values({
      name: parsed.data.name,
      slug,
      description: parsed.data.description,
      sortOrder: parsed.data.sortOrder
    }).returning();
    invalidateChatCatalogCache();
    res.status(201).json({ category: created });
  } catch (error) {
    const pgCode = error?.code || error?.cause?.code;
    if (pgCode === "23505") {
      res.status(409).json({ error: "A category with that slug already exists." });
      return;
    }
    console.error("POST /api/admin/categories failed:", error);
    res.status(500).json({ error: "Unable to create category." });
  }
});
apiRouter.patch("/admin/categories/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid category ID." });
    return;
  }
  const parsed = categoryWriteSchema.partial().safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || "Invalid category update." });
    return;
  }
  const patch = {
    ...parsed.data,
    updatedAt: /* @__PURE__ */ new Date()
  };
  if (parsed.data.slug !== void 0) {
    patch.slug = slugify(parsed.data.slug || parsed.data.name || "");
  }
  try {
    const [updated] = await db.update(categories).set(patch).where(eq8(categories.id, id)).returning();
    if (!updated) {
      res.status(404).json({ error: "Category not found." });
      return;
    }
    invalidateChatCatalogCache();
    res.json({ category: updated });
  } catch (error) {
    const pgCode = error?.code || error?.cause?.code;
    if (pgCode === "23505") {
      res.status(409).json({ error: "Another category already uses that slug." });
      return;
    }
    console.error("PATCH /api/admin/categories/:id failed:", error);
    res.status(500).json({ error: "Unable to update category." });
  }
});
apiRouter.delete("/admin/categories/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid category ID." });
    return;
  }
  try {
    const [deleted] = await db.delete(categories).where(eq8(categories.id, id)).returning({ id: categories.id });
    if (!deleted) {
      res.status(404).json({ error: "Category not found." });
      return;
    }
    invalidateChatCatalogCache();
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error("DELETE /api/admin/categories/:id failed:", error);
    res.status(500).json({ error: "Unable to delete category." });
  }
});
apiRouter.get("/admin/orders", requireAdmin, async (_req, res) => {
  try {
    const allOrders = await db.select({
      id: orders.id,
      orderNumber: orders.orderNumber,
      userId: orders.userId,
      customerName: users.name,
      customerEmail: users.email,
      paymentMethod: orders.paymentMethod,
      paymentStatus: orders.paymentStatus,
      fulfilmentStatus: orders.fulfilmentStatus,
      subtotalMinor: orders.subtotalMinor,
      shippingMinor: orders.shippingMinor,
      taxMinor: orders.taxMinor,
      totalMinor: orders.totalMinor,
      currency: orders.currency,
      shippingName: orders.shippingName,
      shippingEmail: orders.shippingEmail,
      shippingPhone: orders.shippingPhone,
      shippingAddress: orders.shippingAddress,
      shippingCity: orders.shippingCity,
      shippingPostalCode: orders.shippingPostalCode,
      shippingCountry: orders.shippingCountry,
      trackingNote: orders.trackingNote,
      createdAt: orders.createdAt,
      updatedAt: orders.updatedAt
    }).from(orders).innerJoin(users, eq8(orders.userId, users.id)).orderBy(desc3(orders.createdAt));
    const orderIds = allOrders.map((o) => o.id);
    const items = orderIds.length > 0 ? await db.select().from(orderItems).where(sql4`${orderItems.orderId} IN (${sql4.join(orderIds, sql4`, `)})`) : [];
    const itemsByOrderId = /* @__PURE__ */ new Map();
    for (const item of items) {
      const list = itemsByOrderId.get(item.orderId) ?? [];
      list.push(item);
      itemsByOrderId.set(item.orderId, list);
    }
    res.json({
      orders: allOrders.map((o) => ({
        ...o,
        items: itemsByOrderId.get(o.id) ?? []
      }))
    });
  } catch (error) {
    console.error("GET /api/admin/orders failed:", error);
    res.status(500).json({ error: "Unable to load admin orders." });
  }
});
apiRouter.patch("/admin/orders/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid order ID." });
    return;
  }
  const parsed = z4.object({
    fulfilmentStatus: z4.string().optional(),
    paymentStatus: z4.string().optional(),
    trackingNote: z4.string().trim().max(240).optional()
  }).safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid order update payload." });
    return;
  }
  if (parsed.data.fulfilmentStatus !== void 0 && !isValidFulfilmentStatus(parsed.data.fulfilmentStatus)) {
    res.status(400).json({ error: "Invalid fulfilment status." });
    return;
  }
  if (parsed.data.paymentStatus !== void 0 && !isValidPaymentStatus(parsed.data.paymentStatus)) {
    res.status(400).json({ error: "Invalid payment status." });
    return;
  }
  try {
    const [existingOrder] = await db.select().from(orders).where(eq8(orders.id, id)).limit(1);
    if (!existingOrder) {
      res.status(404).json({ error: "Order not found." });
      return;
    }
    const nextFulfilmentStatus = parsed.data.fulfilmentStatus ?? existingOrder.fulfilmentStatus;
    const nextPaymentStatus = parsed.data.paymentStatus !== void 0 ? parsed.data.paymentStatus : existingOrder.paymentMethod === "cod" && existingOrder.paymentStatus === "cod_pending" && nextFulfilmentStatus === "delivered" ? "paid" : existingOrder.paymentStatus;
    const [updated] = await db.update(orders).set({
      fulfilmentStatus: nextFulfilmentStatus,
      paymentStatus: nextPaymentStatus,
      ...parsed.data.trackingNote !== void 0 ? { trackingNote: parsed.data.trackingNote } : {},
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq8(orders.id, id)).returning();
    res.json({ order: updated });
  } catch (error) {
    console.error("PATCH /api/admin/orders/:id failed:", error);
    res.status(500).json({ error: "Unable to update order fulfilment status." });
  }
});
apiRouter.get("/admin/newsletter", requireAdmin, async (_req, res) => {
  try {
    const subscribers = await db.select({
      id: newsletterSubscribers.id,
      email: newsletterSubscribers.email,
      source: newsletterSubscribers.source,
      subscribedAt: newsletterSubscribers.subscribedAt
    }).from(newsletterSubscribers).orderBy(desc3(newsletterSubscribers.subscribedAt));
    res.json({ subscribers });
  } catch (error) {
    console.error("GET /api/admin/newsletter failed:", error);
    res.status(500).json({ error: "Unable to load newsletter subscribers." });
  }
});
apiRouter.delete("/admin/newsletter/:id", requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: "Invalid subscriber ID." });
    return;
  }
  try {
    const [deleted] = await db.delete(newsletterSubscribers).where(eq8(newsletterSubscribers.id, id)).returning({ id: newsletterSubscribers.id });
    if (!deleted) {
      res.status(404).json({ error: "Subscriber not found." });
      return;
    }
    res.json({ deletedId: deleted.id });
  } catch (error) {
    console.error("DELETE /api/admin/newsletter/:id failed:", error);
    res.status(500).json({ error: "Unable to remove subscriber." });
  }
});
apiRouter.use("/supplier", supplierRouter);
apiRouter.use("/admin", adminExtendedRouter);
apiRouter.use("/chat", chatRouter);

// src/server/imageProxy.ts
import dns from "node:dns/promises";
import net from "node:net";
var MAX_IMAGE_BYTES = 5 * 1024 * 1024;
var FETCH_TIMEOUT_MS = 6e3;
function isPrivateIpv4(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a >= 224) return true;
  return false;
}
function isPrivateIp(ip) {
  const lower = ip.toLowerCase();
  if (net.isIPv4(lower)) return isPrivateIpv4(lower);
  if (net.isIPv6(lower)) {
    if (lower === "::1" || lower === "::") return true;
    if (lower.startsWith("fc") || lower.startsWith("fd") || lower.startsWith("fe80:")) {
      return true;
    }
    const mapped = lower.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIpv4(mapped[1]);
    return false;
  }
  return true;
}
function isBlockedHostname(hostname) {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (!h) return true;
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) {
    return true;
  }
  if (net.isIP(h)) return isPrivateIp(h);
  return false;
}
async function assertPublicHttpUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Unsupported protocol.");
  }
  if (isBlockedHostname(parsed.hostname)) {
    throw new Error("Host not allowed.");
  }
  if (!net.isIP(parsed.hostname)) {
    const records = await dns.lookup(parsed.hostname, { all: true, verbatim: true });
    if (!records.length || records.some((r) => isPrivateIp(r.address))) {
      throw new Error("Resolved host not allowed.");
    }
  }
  return parsed;
}
async function handleImageProxy(req, res) {
  const raw = typeof req.query.url === "string" ? req.query.url.trim() : "";
  if (!raw || raw.length > 2048) {
    res.status(400).json({ error: "Missing or invalid url query parameter." });
    return;
  }
  let targetUrl;
  try {
    targetUrl = await assertPublicHttpUrl(raw);
  } catch {
    res.status(400).json({ error: "Image URL is not permitted." });
    return;
  }
  try {
    let currentUrl = targetUrl;
    let upstream = null;
    for (let redirects = 0; redirects < 4; redirects += 1) {
      upstream = await fetch(currentUrl.toString(), {
        redirect: "manual",
        signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
        headers: {
          Accept: "image/avif,image/webp,image/png,image/jpeg,image/*;q=0.8",
          "User-Agent": "KOVA-Studio-ImageProxy/1.0"
        }
      });
      if (upstream.status >= 300 && upstream.status < 400) {
        const location = upstream.headers.get("location");
        if (!location) {
          res.status(502).json({ error: "Invalid redirect from image host." });
          return;
        }
        const nextUrl = new URL(location, currentUrl);
        currentUrl = await assertPublicHttpUrl(nextUrl.toString());
        continue;
      }
      break;
    }
    if (!upstream || !upstream.ok) {
      res.status(502).json({ error: "Could not load image from upstream host." });
      return;
    }
    const contentType = (upstream.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    if (!contentType.startsWith("image/")) {
      res.status(415).json({ error: "Upstream resource is not an image." });
      return;
    }
    const contentLengthHeader = Number(upstream.headers.get("content-length") || "0");
    if (contentLengthHeader > MAX_IMAGE_BYTES) {
      res.status(413).json({ error: "Image exceeds maximum allowed size." });
      return;
    }
    const arrayBuf = await upstream.arrayBuffer();
    if (arrayBuf.byteLength === 0 || arrayBuf.byteLength > MAX_IMAGE_BYTES) {
      res.status(413).json({ error: "Image size is out of bounds." });
      return;
    }
    res.setHeader("Content-Type", contentType);
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.status(200).send(Buffer.from(arrayBuf));
  } catch {
    res.status(502).json({ error: "Failed to fetch image." });
  }
}

// src/server/app.ts
function createApiApp() {
  const app = express5();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.set("etag", "strong");
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    next();
  });
  app.get("/api/image-proxy", (req, res) => {
    void handleImageProxy(req, res);
  });
  app.use("/api", (_req, res, next) => {
    applyPrivateNoStore(res);
    next();
  });
  app.use(
    express5.json({
      limit: "2mb",
      verify: (req, _res, buf) => {
        req.rawBody = buf;
      }
    })
  );
  app.use("/api", apiRouter);
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API endpoint not found." });
  });
  app.use(
    (err, req, res, next) => {
      if (req.path.startsWith("/api")) {
        console.error("Unhandled API error:", err);
        res.status(500).json({ error: "Internal server error." });
        return;
      }
      next(err);
    }
  );
  return app;
}

// src/server/vercelUrl.ts
function normalizeVercelApiUrl(rawUrl) {
  const input = rawUrl || "/api";
  const parsed = new URL(input, "http://localhost");
  const routeParam = parsed.searchParams.get("__route");
  if (routeParam !== null) {
    parsed.searchParams.delete("__route");
    const cleanRoute = routeParam.replace(/^\/+/, "");
    const pathname2 = cleanRoute ? `/api/${cleanRoute}` : "/api";
    const qs2 = parsed.searchParams.toString();
    return qs2 ? `${pathname2}?${qs2}` : pathname2;
  }
  let pathname = parsed.pathname || "/api";
  if (pathname !== "/api" && !pathname.startsWith("/api/")) {
    pathname = pathname.startsWith("/") ? `/api${pathname}` : `/api/${pathname}`;
  }
  const qs = parsed.searchParams.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}

// src/server/vercelHandler.ts
var cachedApp = null;
var initError = null;
function getApp() {
  if (!cachedApp) {
    cachedApp = createApiApp();
  }
  return cachedApp;
}
function handler(req, res) {
  try {
    if (initError) {
      throw initError;
    }
    const app = getApp();
    req.url = normalizeVercelApiUrl(req.url);
    return app(req, res);
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    if (!cachedApp) {
      initError = error;
    }
    console.error("Vercel API handler error:", error);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          error: `API initialization error: ${error.message}`
        })
      );
    }
  }
}
export {
  handler as default
};
