import api from '@/lib/axios';

export type NotificationType =
  | 'DemandResponse'
  | 'ResponseAccepted'
  | 'ResponseRejected'
  | 'Inquiry'
  | 'Review'
  | 'Comment'
  | 'Follow'
  | 'Like'
  | 'BusinessApproved'
  | 'BusinessRejected'
  | 'BusinessSuspended'
  | 'Payment'
  | string;

export type AppNotification = {
  notificationId: number;
  title: string;
  message: string;
  type: NotificationType;
  referenceType?: string | null;
  referenceId?: number | null;
  isRead: boolean;
  createdAt: string;
};

type Envelope<T> = { success: boolean; message?: string; data?: T };

/** GET /notifications?page=&pageSize=&unreadOnly= — newest first */
export async function getNotifications(page = 1, pageSize = 20, unreadOnly = false): Promise<AppNotification[]> {
  const res = await api.get<Envelope<AppNotification[]>>('/notifications', {
    params: { page, pageSize, unreadOnly },
  });
  return res.data?.data ?? [];
}

/** GET /notifications/unread-count */
export async function getUnreadNotificationCount(): Promise<number> {
  const res = await api.get<Envelope<{ unreadCount: number }>>('/notifications/unread-count');
  return res.data?.data?.unreadCount ?? 0;
}

/** PATCH /notifications/{id}/read */
export async function markNotificationRead(notificationId: number) {
  const res = await api.patch<Envelope<unknown>>(`/notifications/${notificationId}/read`);
  return res.data;
}

/** PATCH /notifications/read-all */
export async function markAllNotificationsRead() {
  const res = await api.patch<Envelope<unknown>>('/notifications/read-all');
  return res.data;
}
