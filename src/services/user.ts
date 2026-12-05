import api from '@/lib/axios';
import { Category, Business, resolveBusinessImageUrl, resolveBusinessCategoryName, resolveBusinessId } from '@/services/admin';

export type PublicCategoriesResponse = {
  success: boolean;
  message?: string;
  data: Category[];
};

export type PublicBusinessesResponse = {
  success: boolean;
  message?: string;
  data: Business[];
};

export type PublicBusinessSingleResponse = {
  success: boolean;
  message?: string;
  data: Business;
};

export type Demand = {
  demandId?: number;
  id?: number;
  userId?: number;
  categoryId?: number;
  title: string;
  description?: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
  status: string;
  category?: Category;
  createdAt?: string;
  updatedAt?: string;
  userName?: string;
  userCity?: string;
  inquiriesCount?: number;
  detailsLocked?: boolean;
  viewCount?: number;
  // Newer backend fields
  budget?: number | null;
  images?: DemandImage[];
  likeCount?: number;
  commentCount?: number;
  isLiked?: boolean;
};

export type DemandImage = {
  demandImageId: number;
  imageUrl: string;
  displayOrder?: number;
};

export type DemandComment = {
  commentId: number;
  demandId: number;
  userId: number;
  userName: string;
  comment: string;
  createdAt: string;
  isMine: boolean;
};

export type CreateDemandPayload = {
  categoryId: number;
  title: string;
  description: string;
  address: string;
  city: string;
  state: string;
  country: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
  budget?: number;
};

export type UpdateDemandPayload = {
  title?: string;
  description?: string;
  categoryId?: number;
  budget?: number | null;
};

export type DemandSingleResponse = {
  success: boolean;
  message?: string;
  data: Demand;
};

export type DemandListResponse = {
  success: boolean;
  message?: string;
  data: Demand[];
};

/** Get all public active categories */
export async function getPublicCategories(): Promise<PublicCategoriesResponse> {
  const res = await api.get<PublicCategoriesResponse>('/categories');
  return res.data;
}

/** Get all public approved businesses */
export async function getPublicBusinesses(): Promise<PublicBusinessesResponse> {
  const res = await api.get<PublicBusinessesResponse>('/businesses');
  return res.data;
}

/** Get public business details by ID (Endpoint: GET /businesses/{id}) */
export async function getPublicBusinessDetail(id: number): Promise<PublicBusinessSingleResponse> {
  const res = await api.get<PublicBusinessSingleResponse>(`/businesses/${id}`);
  return res.data;
}

/** Create a new demand (Endpoint: POST /Demands) */
export async function createDemand(payload: CreateDemandPayload): Promise<DemandSingleResponse> {
  const res = await api.post<DemandSingleResponse>('/Demands', payload);
  return res.data;
}

/** Get the logged-in user's demands (Endpoint: GET /Demands/my) */
export async function getMyDemands(): Promise<DemandListResponse> {
  const res = await api.get<DemandListResponse>('/Demands/my');
  return res.data;
}

/** Get demand details by ID (Endpoint: GET /Demands/{id}) */
export async function getDemandById(id: number): Promise<DemandSingleResponse> {
  const res = await api.get<DemandSingleResponse>(`/Demands/${id}`);
  return res.data;
}

/** Update a demand (Endpoint: PUT /Demands/{id}) */
export async function updateDemand(id: number, payload: UpdateDemandPayload): Promise<DemandSingleResponse> {
  const res = await api.patch<DemandSingleResponse>(`/Demands/${id}`, payload);
  return res.data;
}

/** Close a demand (Endpoint: PATCH /Demands/{id}/close) */
export async function closeDemand(id: number): Promise<{ success: boolean; message?: string }> {
  const res = await api.patch<{ success: boolean; message?: string }>(`/Demands/${id}/close`);
  return res.data;
}

/** Cancel a demand (Endpoint: PATCH /Demands/{id}/cancel) */
export async function cancelDemand(id: number): Promise<{ success: boolean; message?: string }> {
  const res = await api.patch<{ success: boolean; message?: string }>(`/Demands/${id}/cancel`);
  return res.data;
}

/** Get all open demands (Endpoint: GET /Demands/open) */
export async function getOpenDemands(): Promise<DemandListResponse> {
  const res = await api.get<DemandListResponse>('/Demands/open');
  return res.data;
}

// ── Demand photos / likes / comments ─────────────────────────

/** A picked image, as returned by expo-image-picker. */
export type PickedImage = { uri: string; mimeType?: string | null; fileName?: string | null };

/** POST /Demands/{id}/images — multipart, field name `images` (max 5 per demand in total) */
export async function uploadDemandImages(demandId: number, files: PickedImage[]): Promise<DemandImage[]> {
  const formData = new FormData();
  files.forEach((f, i) => {
    formData.append('images', {
      uri: f.uri,
      type: f.mimeType || 'image/jpeg',
      name: f.fileName || `demand_${demandId}_${i}.jpg`,
    } as any);
  });
  const res = await api.post<{ success: boolean; message?: string; data?: DemandImage[] }>(
    `/Demands/${demandId}/images`,
    formData,
    { headers: { 'Content-Type': 'multipart/form-data' } },
  );
  return res.data?.data ?? [];
}

/** DELETE /Demands/{id}/images/{demandImageId} */
export async function deleteDemandImage(demandId: number, demandImageId: number) {
  const res = await api.delete<{ success: boolean; message?: string }>(`/Demands/${demandId}/images/${demandImageId}`);
  return res.data;
}

export type DemandLikeState = { demandId: number; isLiked: boolean; likeCount: number };

/** POST /Demands/{id}/like */
export async function likeDemand(demandId: number): Promise<DemandLikeState | undefined> {
  const res = await api.post<{ success: boolean; data?: DemandLikeState }>(`/Demands/${demandId}/like`);
  return res.data?.data;
}

/** DELETE /Demands/{id}/like */
export async function unlikeDemand(demandId: number): Promise<DemandLikeState | undefined> {
  const res = await api.delete<{ success: boolean; data?: DemandLikeState }>(`/Demands/${demandId}/like`);
  return res.data?.data;
}

/** GET /Demands/{id}/comments — oldest first */
export async function getDemandComments(demandId: number): Promise<DemandComment[]> {
  const res = await api.get<{ success: boolean; data?: DemandComment[] }>(`/Demands/${demandId}/comments`);
  return res.data?.data ?? [];
}

/** POST /Demands/{id}/comments — max 1000 chars */
export async function addDemandComment(demandId: number, comment: string): Promise<DemandComment | undefined> {
  const res = await api.post<{ success: boolean; data?: DemandComment }>(`/Demands/${demandId}/comments`, { comment });
  return res.data?.data;
}

/** DELETE /Demands/comments/{commentId} */
export async function deleteDemandComment(commentId: number) {
  const res = await api.delete<{ success: boolean; message?: string }>(`/Demands/comments/${commentId}`);
  return res.data;
}

// ─────────────────────────────────────────────────────────────
// USER PROFILE TYPES & APIs
// ─────────────────────────────────────────────────────────────
export type UserProfile = {
  userId?: number;
  id?: number;
  fullName?: string;
  name?: string;
  email?: string;
  phoneNumber?: string;
  mobileNumber?: string;
  dateOfBirth?: string;
  gender?: string;
  role?: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  pincode?: string | null;
};

export type UpdateUserProfilePayload = {
  fullName?: string;
  phoneNumber?: string;
  mobileNumber?: string;
  email?: string;
  dateOfBirth?: string;
};

export type UserProfileResponse = {
  success: boolean;
  message?: string;
  data?: UserProfile;
};

/** Get user profile (Endpoint: GET /User/profile) */
export async function getUserProfile(): Promise<UserProfileResponse> {
  const res = await api.get<UserProfileResponse>('/User/profile');
  return res.data;
}

/** Update user profile (Endpoint: PATCH /api/User/profile) - fullName, phoneNumber, email, dateOfBirth */
export async function updateUserProfile(payload: UpdateUserProfilePayload): Promise<UserProfileResponse> {
  const res = await api.patch<UserProfileResponse>('/User/profile', payload);
  return res.data;
}

export { resolveBusinessImageUrl, resolveBusinessCategoryName, resolveBusinessId };

