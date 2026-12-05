import api from '@/lib/axios';

export type AdPlacement = 'Home' | 'Business' | 'Sidebar';

export type Advertisement = {
  advertisementId: number;
  title: string;
  bannerImageUrl: string;
  placement: AdPlacement | string;
  targetUrl?: string | null;
  displayOrder?: number;
  isActive: boolean;
  startDate?: string | null;
  endDate?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export const AD_PLACEMENT_LABELS: Record<AdPlacement, string> = {
  Home: 'Home Banner',
  Business: 'Business Banner',
  Sidebar: 'Sidebar Banner',
};

type Envelope<T> = { success: boolean; message?: string; data?: T };
const multipart = { headers: { 'Content-Type': 'multipart/form-data' } };

/** GET /advertisements?placement= — live ads only (public) */
export async function getLiveAds(placement: AdPlacement): Promise<Advertisement[]> {
  const res = await api.get<Envelope<Advertisement[]>>('/advertisements', { params: { placement } });
  return res.data?.data ?? [];
}

/** GET /advertisements/admin/all?placement= — Admin */
export async function getAllAdsAdmin(placement?: AdPlacement): Promise<Advertisement[]> {
  const res = await api.get<Envelope<Advertisement[]>>('/advertisements/admin/all', {
    params: placement ? { placement } : undefined,
  });
  return res.data?.data ?? [];
}

/** POST /advertisements — multipart: Title, Placement, Image (req); TargetUrl, DisplayOrder, IsActive, StartDate, EndDate */
export async function createAd(formData: FormData) {
  const res = await api.post<Envelope<Advertisement>>('/advertisements', formData, multipart);
  return res.data;
}

/** PATCH /advertisements/{id} — multipart, all optional; ClearSchedule=true removes dates */
export async function updateAd(id: number, formData: FormData) {
  const res = await api.patch<Envelope<Advertisement>>(`/advertisements/${id}`, formData, multipart);
  return res.data;
}

/** PATCH /advertisements/{id}/status */
export async function setAdStatus(id: number, isActive: boolean) {
  const res = await api.patch<Envelope<unknown>>(`/advertisements/${id}/status`, { isActive });
  return res.data;
}

/** DELETE /advertisements/{id} */
export async function deleteAd(id: number) {
  const res = await api.delete<Envelope<unknown>>(`/advertisements/${id}`);
  return res.data;
}
