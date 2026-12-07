/**
 * Customers — every user, with role tabs and search.
 */
import { useRouter } from 'expo-router';

import { AdminScreen, Avatar, day, ListCard, PagedList, StatusPill } from '@/components/admin/kit';
import { getCustomers, type UserRow } from '@/services/adminPortal';

export default function CustomersScreen() {
  const router = useRouter();
  return (
    <AdminScreen title="Customers" subtitle="All users">
      <PagedList<UserRow>
        fetcher={getCustomers}
        keyOf={u => u.userId}
        tabParam="role"
        tabs={[
          { key: '', label: 'All' },
          { key: 'User', label: 'Customers' },
          { key: 'Business', label: 'Business owners' },
          { key: 'Admin', label: 'Admins' },
        ]}
        pageSize={24}
        searchPlaceholder="Name, email or phone"
        emptyTitle="No users yet"
        emptyIcon="people-outline"
        renderItem={u => (
          <ListCard
            leading={<Avatar name={u.fullName} />}
            title={u.fullName || 'Unnamed user'}
            subtitle={[u.phoneNumber, u.email].filter(Boolean).join(' · ')}
            meta={[u.businessName ? `Owns ${u.businessName}` : null, u.city, `Joined ${day(u.createdAt)}`].filter(Boolean).join(' · ')}
            right={
              <>
                <StatusPill status={u.status} />
                {u.role !== 'User' && <StatusPill status={u.role} tone="navy" />}
              </>
            }
            onPress={() => router.push({ pathname: '/admin/customers/[id]', params: { id: String(u.userId) } })}
          />
        )}
      />
    </AdminScreen>
  );
}
