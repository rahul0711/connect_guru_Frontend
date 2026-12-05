import api from '@/lib/axios';

export type InquiryStatus = 'New' | 'Read' | 'Replied' | 'Closed';

export type Inquiry = {
  inquiryId: number;
  businessId: number;
  businessName: string;
  message: string;
  status: InquiryStatus | string;
  createdAt: string;
  updatedAt?: string | null;
  userId: number;
  userName: string;
  userCity?: string | null;
  /** null when contactLocked */
  userPhone?: string | null;
  /** null when contactLocked */
  userEmail?: string | null;
  /** true on the Free plan — contact details hidden */
  contactLocked: boolean;
};

type Envelope<T> = { success: boolean; message?: string; data?: T };

/** POST /businesses/{id}/inquiries — 400 empty/own business, 429 more than 3 per hour */
export async function sendInquiry(businessId: number, message: string) {
  const res = await api.post<Envelope<Inquiry>>(`/businesses/${businessId}/inquiries`, { message });
  return res.data;
}

/** GET /inquiries/my — inquiries I sent */
export async function getMyInquiries(): Promise<Inquiry[]> {
  const res = await api.get<Envelope<Inquiry[]>>('/inquiries/my');
  return res.data?.data ?? [];
}

/** GET /inquiries/received?status= — inquiries my business received */
export async function getReceivedInquiries(status?: InquiryStatus): Promise<Inquiry[]> {
  const res = await api.get<Envelope<Inquiry[]>>('/inquiries/received', {
    params: status ? { status } : undefined,
  });
  return res.data?.data ?? [];
}

/** PATCH /inquiries/{id}/status — 409 if already Closed */
export async function updateInquiryStatus(inquiryId: number, status: Exclude<InquiryStatus, 'New'>) {
  const res = await api.patch<Envelope<unknown>>(`/inquiries/${inquiryId}/status`, { status });
  return res.data;
}
