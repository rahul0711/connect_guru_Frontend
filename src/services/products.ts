import api from '@/lib/axios';
import type { BusinessProduct } from '@/services/admin';

export type { BusinessProduct };

type Envelope<T> = { success: boolean; message?: string; data?: T };
const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

/** GET /businesses/{id}/products — active products (public) */
export async function getBusinessProducts(businessId: number): Promise<BusinessProduct[]> {
  const res = await api.get<Envelope<BusinessProduct[]>>(`/businesses/${businessId}/products`);
  return res.data?.data ?? [];
}

/** GET /businesses/my/products — all own products incl. inactive */
export async function getMyProducts(): Promise<BusinessProduct[]> {
  const res = await api.get<Envelope<BusinessProduct[]>>('/businesses/my/products');
  return res.data?.data ?? [];
}

/** POST /businesses/my/products — multipart: ProductName (req), Description, Price, Image */
export async function createProduct(formData: FormData) {
  const res = await api.post<Envelope<BusinessProduct>>('/businesses/my/products', formData, multipart);
  return res.data;
}

/** PATCH /businesses/my/products/{id} — multipart, all optional; IsActive, RemoveImage */
export async function updateProduct(productId: number, formData: FormData) {
  const res = await api.patch<Envelope<BusinessProduct>>(`/businesses/my/products/${productId}`, formData, multipart);
  return res.data;
}

/** DELETE /businesses/my/products/{id} */
export async function deleteProduct(productId: number) {
  const res = await api.delete<Envelope<unknown>>(`/businesses/my/products/${productId}`);
  return res.data;
}
