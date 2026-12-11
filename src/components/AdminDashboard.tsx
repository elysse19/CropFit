'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { logoutAction } from '@/app/(frontend)/auth-actions'
import {
  setAdminOrderStatusAction,
} from '@/app/(frontend)/checkout-actions'
import {
  setAdminListingStatusAction,
  setAdminUserRoleAction,
  setAdminUserStatusAction,
  type AdminListing,
  type AdminSummary,
  type AdminUser,
} from '@/app/(frontend)/admin-actions'
import type { AdminPurchaseOrder } from '@/app/(frontend)/checkout-actions'

type AdminTab = 'overview' | 'orders' | 'users' | 'listings'

const peso = (value: number) =>
  new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(value)

const date = (value: string) => new Date(value).toLocaleDateString('en-PH')

export function AdminDashboard({
  name,
  summary,
  orders,
  users,
  listings,
}: {
  name: string
  summary: AdminSummary
  orders: AdminPurchaseOrder[]
  users: AdminUser[]
  listings: AdminListing[]
}) {
  const [tab, setTab] = useState<AdminTab>('overview')
  const [pending, startTransition] = useTransition()
  const [message, setMessage] = useState('')
  const [customRoleNames, setCustomRoleNames] = useState<Record<number, string>>({})
  const router = useRouter()

  const updateOrder = (orderId: number, status: string) =>
    startTransition(async () => {
      setMessage('')
      const result = await setAdminOrderStatusAction(orderId, status)
      if (!result.ok) {
        setMessage(result.error ?? 'Could not update this order.')
        return
      }
      setMessage(`Order #${orderId} updated.`)
      router.refresh()
    })

  const updateUser = (userId: number, status: string) =>
    startTransition(async () => {
      setMessage('')
      const result = await setAdminUserStatusAction(userId, status)
      if (!result.ok) {
        setMessage(result.error ?? 'Could not update this account.')
        return
      }
      setMessage('Account status updated.')
      router.refresh()
    })

  const updateUserRole = (
    user: AdminUser,
    role: string,
    action: 'ADD' | 'REMOVE',
    isCustom = false,
  ) =>
    startTransition(async () => {
      setMessage('')
      const rpcAction = isCustom
        ? action === 'ADD' ? 'ADD_CUSTOM' : 'REMOVE_CUSTOM'
        : action
      const result = await setAdminUserRoleAction(user.id, role, rpcAction)
      if (!result.ok) {
        setMessage(result.error ?? 'Could not update the user role.')
        return
      }
      if (isCustom && action === 'ADD') {
        setCustomRoleNames((current) => ({ ...current, [user.id]: '' }))
      }
      setMessage(`${role} role ${action === 'ADD' ? 'added to' : 'removed from'} ${user.name}.`)
      router.refresh()
    })

  const updateListing = (listingId: number, status: string) =>
    startTransition(async () => {
      setMessage('')
      const result = await setAdminListingStatusAction(listingId, status)
      if (!result.ok) {
        setMessage(result.error ?? 'Could not update this listing.')
        return
      }
      setMessage('Listing status updated.')
      router.refresh()
    })

  return (
    <main className="mx-auto min-h-screen max-w-[1440px] px-5 py-10 lg:px-8">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[.2em] text-[#6A8B5E]">
            CropFit administration
          </p>
          <h1 className="mt-2 font-serif text-3xl font-bold text-[#4E382F]">Admin console</h1>
          <p className="mt-2 text-sm text-[#776E67]">Signed in as {name}</p>
        </div>
        <button
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              await logoutAction()
              router.push('/')
              router.refresh()
            })
          }
          className="btn-secondary"
        >
          Log out
        </button>
      </header>

      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Admin sections">
        {(
          [
            ['overview', 'Overview'],
            ['orders', 'Orders'],
            ['users', 'Users'],
            ['listings', 'Listings'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setTab(value)}
            aria-pressed={tab === value}
            className={`rounded-lg px-4 py-2 text-xs font-bold ${
              tab === value ? 'bg-[#2D5A27] text-white' : 'border border-[#DED6CC] bg-white text-[#5C4033]'
            }`}
          >
            {label}
          </button>
        ))}
      </nav>

      {message && (
        <p
          role="status"
          className="mb-4 rounded-lg border border-[#D5E2CF] bg-[#F4F8F1] p-3 text-sm text-[#2D5A27]"
        >
          {message}
        </p>
      )}

      {tab === 'overview' && (
        <section>
          <h2 className="mb-4 font-serif text-xl font-bold text-[#4E382F]">Platform overview</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="User accounts" value={summary.totalUsers} detail={`${summary.suspendedUsers} suspended`} />
            <MetricCard label="Crop listings" value={summary.totalListings} detail={`${summary.activeListings} active`} />
            <MetricCard label="Orders" value={summary.totalOrders} detail={`${summary.pendingOrders} pending`} />
            <MetricCard label="Unpaid COD" value={peso(summary.codOutstanding)} detail="Excludes cancelled orders" />
          </div>
          <p className="mt-5 text-xs leading-5 text-[#81776F]">
            Review orders, moderate listings, and manage account access from the sections above.
            Passwords and authentication credentials are not available in the admin console.
          </p>
        </section>
      )}

      {tab === 'orders' && (
        <section>
          <h2 className="mb-4 font-serif text-xl font-bold text-[#4E382F]">COD orders</h2>
          <div className="overflow-x-auto rounded-2xl border border-[#DED6CC] bg-white">
            {orders.length === 0 ? (
              <p className="p-10 text-center text-sm text-[#776E67]">No orders have been placed yet.</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Buyer</th>
                    <th>Item</th>
                    <th>Quantity</th>
                    <th>Total due</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th>Update</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => {
                    const nextStatuses =
                      order.orderStatus === 'PENDING'
                        ? ['CONFIRMED', 'CANCELLED']
                        : order.orderStatus === 'CONFIRMED'
                          ? ['DELIVERED', 'CANCELLED']
                          : order.orderStatus === 'DELIVERED'
                            ? ['COMPLETED']
                            : []
                    return (
                      <tr key={order.id}>
                        <td><b>#{order.id}</b><span>{date(order.createdAt)}</span></td>
                        <td>
                          <b>{order.buyerName}</b>
                          <span>{order.buyerEmail}</span>
                          {order.buyerPhone && <span>{order.buyerPhone}</span>}
                        </td>
                        <td>
                          <b>{order.listingTitle}</b>
                          <span>{order.cropName} · {order.sellerName}</span>
                        </td>
                        <td>{order.quantity} {order.unitCode}</td>
                        <td><b>{peso(order.totalAmount)}</b></td>
                        <td>{order.paymentStatus} · COD</td>
                        <td><Status value={order.orderStatus} /></td>
                        <td>
                          {nextStatuses.length > 0 && (
                            <select
                              disabled={pending}
                              value=""
                              onChange={(event) => {
                                if (event.target.value) updateOrder(order.id, event.target.value)
                              }}
                              aria-label={`Update order ${order.id}`}
                              className="field-sm"
                            >
                              <option value="">Change status</option>
                              {nextStatuses.map((status) => (
                                <option key={status} value={status}>{status}</option>
                              ))}
                            </select>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
          <p className="mt-4 text-xs text-[#81776F]">
            Completing an order records the COD payment as received; cancelling restores its stock.
          </p>
        </section>
      )}

      {tab === 'users' && (
        <section>
          <h2 className="mb-4 font-serif text-xl font-bold text-[#4E382F]">User accounts</h2>
          <div className="overflow-x-auto rounded-2xl border border-[#DED6CC] bg-white">
            {users.length === 0 ? (
              <p className="p-10 text-center text-sm text-[#776E67]">No user accounts found.</p>
            ) : (
              <table>
                <thead>
                  <tr><th>Account</th><th>Roles / labels</th><th>Status</th><th>Joined</th><th>Access</th></tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td><b>{user.name}</b><span>{user.email}</span></td>
                      <td>
                        <div className="flex flex-wrap gap-2">
                          {user.roles.length ? user.roles.map((role) => (
                            <span
                              key={role.code}
                              className="inline-flex items-center gap-1 rounded-full bg-[#F3EFE9] px-2.5 py-1 text-[10px] font-bold text-[#5C4033]"
                            >
                              {role.label}
                              <button
                                disabled={pending}
                                onClick={() =>
                                  updateUserRole(
                                    user,
                                    role.isCustom ? role.label : role.code,
                                    'REMOVE',
                                    role.isCustom,
                                  )
                                }
                                aria-label={`Remove ${role.label} role from ${user.name}`}
                                className="rounded-full px-1 text-[#8E4034] hover:bg-[#E8C9C0]"
                              >
                                ×
                              </button>
                            </span>
                          )) : <span className="text-xs text-[#81776F]">No role</span>}
                        </div>
                        <div className="mt-2 flex flex-wrap gap-1">
                          {(['BUYER', 'SELLER', 'ADMIN'] as const)
                            .filter((role) => !user.roles.some((userRole) => userRole.code === role))
                            .filter((role) =>
                              role === 'BUYER'
                                ? user.hasBuyerProfile
                                : role === 'SELLER'
                                  ? user.hasSellerProfile
                                  : true,
                            )
                            .map((role) => (
                              <button
                                key={role}
                                disabled={pending}
                                onClick={() => updateUserRole(user, role, 'ADD')}
                                aria-label={`Add ${role} role to ${user.name}`}
                                className="table-action"
                              >
                                + {role}
                              </button>
                            ))}
                        </div>
                        <div className="mt-2 flex gap-1">
                          <input
                            value={customRoleNames[user.id] ?? ''}
                            onChange={(event) =>
                              setCustomRoleNames((current) => ({
                                ...current,
                                [user.id]: event.target.value,
                              }))
                            }
                            maxLength={80}
                            aria-label={`Custom role label for ${user.name}`}
                            placeholder="Custom role label"
                            className="field-sm min-w-0"
                          />
                          <button
                            disabled={pending || !customRoleNames[user.id]?.trim()}
                            onClick={() =>
                              updateUserRole(user, customRoleNames[user.id].trim(), 'ADD', true)
                            }
                            className="table-action whitespace-nowrap"
                          >
                            Add label
                          </button>
                        </div>
                      </td>
                      <td><Status value={user.status} /></td>
                      <td>{date(user.createdAt)}</td>
                      <td>
                        <button
                          disabled={pending}
                          onClick={() => updateUser(user.id, user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE')}
                          className="table-action"
                        >
                          {user.status === 'ACTIVE' ? 'Suspend' : 'Restore'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <p className="mt-4 text-xs text-[#81776F]">
            The active admin account and the last active admin cannot be suspended or lose their ADMIN role.
            BUYER and SELLER roles need matching profiles. Custom role labels are for identification only and grant no app permissions.
          </p>
        </section>
      )}

      {tab === 'listings' && (
        <section>
          <h2 className="mb-4 font-serif text-xl font-bold text-[#4E382F]">Crop listings</h2>
          <div className="overflow-x-auto rounded-2xl border border-[#DED6CC] bg-white">
            {listings.length === 0 ? (
              <p className="p-10 text-center text-sm text-[#776E67]">No crop listings found.</p>
            ) : (
              <table>
                <thead>
                  <tr><th>Listing</th><th>Seller</th><th>Stock</th><th>Price</th><th>Status</th><th>Moderation</th></tr>
                </thead>
                <tbody>
                  {listings.map((listing) => (
                    <tr key={listing.id}>
                      <td><b>{listing.title}</b><span>{listing.crop} · #{listing.id}</span></td>
                      <td>{listing.seller}</td>
                      <td>{listing.quantity} {listing.unitCode}</td>
                      <td><b>{peso(listing.price)}</b> / {listing.unitCode}</td>
                      <td><Status value={listing.status} /></td>
                      <td>
                        {listing.status === 'ACTIVE' && (
                          <button
                            disabled={pending}
                            onClick={() => updateListing(listing.id, 'SUSPENDED')}
                            className="table-action"
                          >
                            Suspend listing
                          </button>
                        )}
                        {listing.status === 'SUSPENDED' && (
                          <button
                            disabled={pending}
                            onClick={() => updateListing(listing.id, 'ACTIVE')}
                            className="table-action"
                          >
                            Restore listing
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <p className="mt-4 text-xs text-[#81776F]">
            Suspended listings are hidden from buyers. Sellers cannot reactivate listings suspended by an admin.
          </p>
        </section>
      )}
    </main>
  )
}

function MetricCard({ label, value, detail }: { label: string; value: string | number; detail: string }) {
  return (
    <div className="rounded-2xl border border-[#DED6CC] bg-white p-5">
      <p className="text-[10px] font-bold uppercase tracking-widest text-[#81776F]">{label}</p>
      <p className="mt-2 font-serif text-3xl font-bold text-[#2D5A27]">{value}</p>
      <p className="mt-1 text-xs text-[#81776F]">{detail}</p>
    </div>
  )
}

function Status({ value }: { value: string }) {
  return <span className={`status ${value.toLowerCase()}`}>{value}</span>
}
