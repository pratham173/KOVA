export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: 'customer' | 'admin' | string;
  authProvider: string;
  photoURL?: string;
  emailVerified?: boolean;
  firebaseSynced?: boolean;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  productCount: number;
}

export interface Product {
  id: number;
  categoryId: number | null;
  categoryName: string | null;
  categorySlug?: string | null;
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
  isVisible: boolean;
  isFeatured: boolean;
  supplierId?: number | null;
  supplierName?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CartItem {
  productId: number;
  slug: string;
  name: string;
  sku: string;
  categoryName: string;
  image: string;
  unitPriceMinor: number;
  currency: string;
  stock: number;
  isVisible: boolean;
  quantity: number;
  lineTotalMinor: number;
}

export interface CartTotals {
  subtotalMinor: number;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  freeShippingThresholdMinor: number;
  remainingForFreeShippingMinor: number;
}

export interface CartState {
  items: CartItem[];
  itemCount: number;
  totals: CartTotals;
  currency: string;
  adjustments: string[];
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number | null;
  productName: string;
  productSku: string;
  productImage: string;
  unitPriceMinor: number;
  quantity: number;
  lineTotalMinor: number;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  userId: number;
  customerName?: string;
  customerEmail?: string;
  paymentMethod?: 'online' | 'cod' | string;
  paymentStatus: string;
  fulfilmentStatus: string;
  subtotalMinor: number;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  currency: string;
  shippingName: string;
  shippingEmail: string;
  shippingPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPostalCode: string;
  shippingCountry: string;
  trackingNote: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
  paymentAttempt?: {
    id: number;
    provider: string;
    providerOrderId: string;
    providerPaymentId: string | null;
    status: string;
    verifiedAt: string | null;
  } | null;
}

export interface PaymentAttemptSummary {
  id: number;
  provider: string;
  providerOrderId: string;
  status: string;
  amountMinor: number;
  currency: string;
  failureReason: string | null;
  orderId: number | null;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: number;
  email: string;
  source: string;
  subscribedAt: string;
}

export interface AdminStats {
  confirmedRevenueMinor: number;
  totalOrders: number;
  pendingFulfilmentCount: number;
  totalProducts: number;
  visibleProducts: number;
  lowStockCount: number;
  totalCategories: number;
  totalCustomers: number;
  totalSubscribers?: number;
  totalSuppliers?: number;
  pendingSubmissions?: number;
  listedSupplierProducts?: number;
}

export type SupplierStatus = 'active' | 'pending' | 'suspended';

export type SupplierListingStatus =
  | 'draft'
  | 'pending_review'
  | 'changes_requested'
  | 'approved'
  | 'listed'
  | 'rejected';

export interface SupplierProfile {
  id: number;
  userId: number;
  companyName: string;
  contactName: string;
  email: string;
  phone: string;
  gstNumber: string;
  warehouseCity: string;
  payoutNote: string;
  status: SupplierStatus | string;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierProduct {
  id: number;
  supplierId: number;
  supplierCompany?: string;
  supplierEmail?: string;
  linkedProductId: number | null;
  linkedProductSlug?: string | null;
  linkedProductPriceMinor?: number | null;
  linkedProductStock?: number | null;
  linkedProductVisible?: boolean | null;
  categoryId: number | null;
  categoryName: string | null;
  name: string;
  sku: string;
  summary: string;
  description: string;
  costMinor: number;
  proposedPriceMinor: number;
  approvedPriceMinor: number | null;
  stock: number;
  moq: number;
  leadTimeDays: number;
  materials: string;
  dimensions: string;
  images: string[];
  status: SupplierListingStatus | string;
  adminNote: string;
  submittedAt: string | null;
  reviewedAt: string | null;
  unitsSold?: number;
  grossRevenueMinor?: number;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierOverviewStats {
  totalListings: number;
  draftCount: number;
  pendingReviewCount: number;
  changesRequestedCount: number;
  approvedCount: number;
  listedCount: number;
  rejectedCount: number;
  lowStockCount: number;
  avgRetailPriceMinor: number;
  totalWholesaleValueMinor: number;
  totalUnitsSold: number;
  estimatedPayoutMinor: number;
}

export interface SupplierDemandRow {
  orderNumber: string;
  orderDate: string;
  fulfilmentStatus: string;
  productName: string;
  productSku: string;
  quantity: number;
  unitRetailMinor: number;
  unitCostMinor: number;
  estimatedPayoutMinor: number;
  shippingCity: string;
}

export interface AdminSupplierSummary extends SupplierProfile {
  totalListings: number;
  pendingListings: number;
  listedProducts: number;
  lowStockListings: number;
}

export interface AdminUserSummary {
  id: number;
  uid: string;
  name: string;
  email: string;
  role: 'customer' | 'supplier' | 'admin' | string;
  authProvider: string;
  orderCount: number;
  totalSpentMinor: number;
  supplierCompany: string | null;
  createdAt: string;
}

export interface AdminPaymentAttempt {
  id: number;
  provider: string;
  providerOrderId: string;
  providerPaymentId: string | null;
  status: string;
  amountMinor: number;
  currency: string;
  customerName: string;
  customerEmail: string;
  orderNumber: string | null;
  failureReason: string | null;
  verifiedAt: string | null;
  createdAt: string;
}

