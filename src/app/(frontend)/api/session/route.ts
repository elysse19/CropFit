import { appAuth } from '@/lib/app-auth'

export async function GET() {
  const user = await appAuth.currentUser()
  return Response.json(
    user
      ? {
          authenticated: true,
          user: {
            email: user.email,
            fullName: user.fullName,
            roles: user.roles,
            accountStatus: user.accountStatus,
          },
        }
      : { authenticated: false },
  )
}
