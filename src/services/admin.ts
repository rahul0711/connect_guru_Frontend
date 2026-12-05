import api from '@/lib/axios';
import { resolveImageUrl } from '@/lib/image-url';

// ─────────────────────────────────────────────────────────────
// CATEGORY TYPES
// ─────────────────────────────────────────────────────────────
export type Category = {
  id?: number;          // some endpoints return 'id'
  categoryId?: number;  // some endpoints return 'categoryId'
  categoryName: string;
  description?: string;
  imageUrl?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  /** Number of approved businesses in this category (newer backend). */
  businessCount?: number;
};

/** Safely resolve the category's primary key regardless of field name */
export function resolveCategoryId(cat: Category): number {
  const resolved = cat.categoryId ?? cat.id;
  if (!resolved) throw new Error('Category has no valid id or categoryId');
  return resolved;
}

export type CategoriesResponse = {
  success: boolean;
  message?: string;
  data: Category[];
  totalCount?: number;
};

// ─────────────────────────────────────────────────────────────
// BUSINESS TYPES
// ─────────────────────────────────────────────────────────────
export type BusinessStatus = 'Pending' | 'Approved' | 'Rejected' | 'Suspended';

export type BusinessServiceItem = {
  serviceId: number;
  serviceName: string;
  description?: string;
  price?: number | null;
  isActive: boolean;
};

export type BusinessProduct = {
  productId: number;
  businessId?: number;
  productName: string;
  description?: string | null;
  price?: number | null;
  imageUrl?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
};

export type BusinessImageItem = {
  businessImageId: number;
  imageUrl: string;
  displayOrder?: number;
};

export type Business = {
  id?: number;
  businessId?: number;
  ownerUserId?: number;
  businessName: string;
  email?: string;
  phoneNumber?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
  description?: string;
  status: BusinessStatus;
  rejectionReason?: string | null;
  approvedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  submittedOn?: string;
  categories?: Category[];
  services?: BusinessServiceItem[];
  images?: BusinessImageItem[];

  // Newer backend fields (absent on older deployments — always treat as optional)
  ownerName?: string;
  website?: string | null;
  whatsAppNumber?: string | null;
  /** "HH:mm" 24-hour */
  openingTime?: string | null;
  /** "HH:mm" 24-hour */
  closingTime?: string | null;
  /** Comma-separated: "Mon,Tue,Wed" */
  workingDays?: string | null;
  /** null when the business has not set hours */
  isOpenNow?: boolean | null;
  averageRating?: number | null;
  reviewCount?: number;
  followerCount?: number;
  isSaved?: boolean;
  isFollowing?: boolean;
  products?: BusinessProduct[];

  // Legacy / flat fallbacks:
  category?: string;
  imageUrl?: string;
};

export function resolveBusinessId(b: Business): number {
  const resolved = b.businessId ?? b.id;
  if (!resolved) throw new Error('Business has no valid businessId or id');
  return resolved;
}

export function resolveBusinessImageUrl(b: Business): string | undefined {
  if (b.imageUrl) return resolveImageUrl(b.imageUrl);
  if (b.images && b.images.length > 0 && b.images[0].imageUrl) {
    return resolveImageUrl(b.images[0].imageUrl);
  }
  return undefined;
}

export function resolveBusinessCategoryName(b: Business): string {
  if (b.categories && b.categories.length > 0) {
    return b.categories.map(c => c.categoryName).join(', ');
  }
  if (b.category) return b.category;
  return 'General Service';
}

export type BusinessListResponse = {
  success: boolean;
  message?: string;
  data: Business[];
};

export type BusinessDetailResponse = {
  success: boolean;
  message?: string;
  data: Business;
};

// ─────────────────────────────────────────────────────────────
// CATEGORY APIs
// ─────────────────────────────────────────────────────────────
export async function getCategories(): Promise<CategoriesResponse> {
  const res = await api.get<CategoriesResponse>('/categories');
  return res.data;
}

export async function createCategory(formData: FormData): Promise<any> {
  const res = await api.post('/categories', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
}

export async function updateCategory(id: number, formData: FormData): Promise<any> {
  const res = await api.patch(`/categories/${id}`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return res.data;
}

export async function setCategoryStatus(id: number, isActive: boolean): Promise<any> {
  const res = await api.patch(`/categories/${id}/status`, { isActive });
  return res.data;
}

export async function deleteCategory(id: number): Promise<any> {
  const res = await api.delete(`/categories/${id}`);
  return res.data;
}

// ─────────────────────────────────────────────────────────────
// BUSINESS APIs (Admin)
// ─────────────────────────────────────────────────────────────

/** Get all businesses (Admin endpoint: /businesses/admin/all) */
export async function getAllBusinessesAdmin(): Promise<BusinessListResponse> {
  const res = await api.get<BusinessListResponse>('/businesses/admin/all');
  return res.data;
}

/** Get pending businesses waiting for review */
export async function getPendingBusinesses(): Promise<BusinessListResponse> {
  const res = await api.get<BusinessListResponse>('/businesses/admin/pending');
  return res.data;
}

/** Get details of any business by ID */
export async function getAdminBusinessDetail(id: number): Promise<BusinessDetailResponse> {
  const res = await api.get<BusinessDetailResponse>(`/businesses/admin/${id}`);
  return res.data;
}

/** Approve business */
export async function approveBusiness(id: number): Promise<any> {
  const res = await api.patch(`/businesses/admin/${id}/approve`);
  return res.data;
}

/** Reject business with reason */
export async function rejectBusiness(id: number, rejectionReason: string): Promise<any> {
  const res = await api.patch(`/businesses/admin/${id}/reject`, { rejectionReason });
  return res.data;
}

/** Suspend business */
export async function suspendBusiness(id: number): Promise<any> {
  const res = await api.patch(`/businesses/admin/${id}/suspend`);
  return res.data;
}
