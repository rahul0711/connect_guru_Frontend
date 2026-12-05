import api from '@/lib/axios';
import type { Business } from '@/services/admin';

type Envelope<T> = { success: boolean; message?: string; data?: T };

// ── Saved businesses ────────────────────────────────────────

/** GET /saved-businesses */
export async function getSavedBusinesses(): Promise<Business[]> {
  const res = await api.get<Envelope<Business[]>>('/saved-businesses');
  return res.data?.data ?? [];
}

/** POST /saved-businesses/{id} (saving twice is fine) */
export async function saveBusiness(businessId: number) {
  const res = await api.post<Envelope<{ businessId: number; isSaved: boolean }>>(`/saved-businesses/${businessId}`);
  return res.data;
}

/** DELETE /saved-businesses/{id} */
export async function unsaveBusiness(businessId: number) {
  const res = await api.delete<Envelope<{ businessId: number; isSaved: boolean }>>(`/saved-businesses/${businessId}`);
  return res.data;
}

// ── Follow ──────────────────────────────────────────────────

/** POST /businesses/{id}/follow — 400 for your own business */
export async function followBusiness(businessId: number) {
  const res = await api.post<Envelope<{ businessId: number; isFollowing: boolean }>>(`/businesses/${businessId}/follow`);
  return res.data;
}

/** DELETE /businesses/{id}/follow */
export async function unfollowBusiness(businessId: number) {
  const res = await api.delete<Envelope<{ businessId: number; isFollowing: boolean }>>(`/businesses/${businessId}/follow`);
  return res.data;
}

/** GET /following */
export async function getFollowingBusinesses(): Promise<Business[]> {
  const res = await api.get<Envelope<Business[]>>('/following');
  return res.data?.data ?? [];
}
