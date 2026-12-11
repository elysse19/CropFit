import { redirect } from 'next/navigation'
import CropFitApp from '@/components/CropFitApp'
import { SuspendedView } from '@/components/SuspendedView'
import { appAuth } from '@/lib/app-auth'

export default async function DashboardPage() {
  const user = await appAuth.currentUser()
  if (!user) redirect('/')
  if (user.accountStatus === 'SUSPENDED') {
    return <SuspendedView name={user.fullName} email={user.email} />
  }
  if (user.roles.includes('ADMIN')) redirect('/admin')

  return (
    <CropFitApp
      user={{
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        roles: user.roles,
        sellerName: user.sellerProfile?.displayName ?? 'Seller account',
        buyerName: user.buyerProfile?.businessName || 'Buyer account',
        sellerType: user.sellerProfile?.sellerType ?? undefined,
        buyerType: user.buyerProfile?.buyerType ?? undefined,
      }}
    />
  )
}
