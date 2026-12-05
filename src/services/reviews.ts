import api from '@/lib/axios';

export type Review = {
  reviewId: number;
  businessId: number;
  userId: number;
  userName: string;
  rating: number;
  comment?: string | null;
  createdAt: string;
  updatedAt?: string | null;
};

export type BusinessReviews = {
  averageRating: number;
  reviewCount: number;
  /** keys "1".."5" */
  ratingBreakdown: Record<string, number>;
  myReview: Review | null;
  reviews: Review[];
};

type Envelope<T> = { success: boolean; message?: string; data?: T };

/** GET /businesses/{id}/reviews (public; token sent if logged in so myReview is filled) */
export async function getBusinessReviews(businessId: number): Promise<BusinessReviews | null> {
  const res = await api.get<Envelope<BusinessReviews>>(`/businesses/${businessId}/reviews`);
  return res.data?.data ?? null;
}

/** POST /businesses/{id}/reviews — one per user; posting again updates it */
export async function submitBusinessReview(businessId: number, rating: number, comment?: string) {
  const res = await api.post<Envelope<Review>>(`/businesses/${businessId}/reviews`, {
    rating,
    comment: comment?.trim() || undefined,
  });
  return res.data;
}

/** DELETE /businesses/{id}/reviews/mine */
export async function deleteMyBusinessReview(businessId: number) {
  const res = await api.delete<Envelope<unknown>>(`/businesses/${businessId}/reviews/mine`);
  return res.data;
}
