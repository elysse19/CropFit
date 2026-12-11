import { redirect } from 'next/navigation'
import { AdminDashboard } from '@/components/AdminDashboard'
import { getAdminOrdersAction } from '@/app/(frontend)/checkout-actions'
import {
  getAdminListingsAction,
  getAdminSummaryAction,
  getAdminUsersAction,
} from '@/app/(frontend)/admin-actions'
import { appAuth } from '@/lib/app-auth'

export default async function AdminPage() {
  const user = await appAuth.currentUser()
  if (!user) redirect('/')
  if (user.accountStatus !== 'ACTIVE') redirect('/dashboard')
  if (!user.roles.includes('ADMIN')) redirect('/dashboard')

  const [summary, orders, users, listings] = await Promise.all([
    getAdminSummaryAction(),
    getAdminOrdersAction(),
    getAdminUsersAction(),
    getAdminListingsAction(),
  ])
  if (!summary.ok) return <AdminError message={summary.error} />
  if (!orders.ok) return <AdminError message={orders.error} />
  if (!users.ok) return <AdminError message={users.error} />
  if (!listings.ok) return <AdminError message={listings.error} />

  return (
    <AdminDashboard
      name={user.fullName}
      summary={summary.data}
      orders={orders.data}
      users={users.data}
      listings={listings.data}
    />
  )
}

function AdminError({ message }: { message: string }) {
  return (
    <main className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="font-serif text-3xl font-bold text-[#4E382F]">Admin console unavailable</h1>
      <p role="alert" className="mt-4 text-sm text-red-800">{message}</p>
    </main>
  )
}
