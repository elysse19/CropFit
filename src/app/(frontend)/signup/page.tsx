//Registration page route /signup

import { redirect } from 'next/navigation'
import { SignupView } from '@/components/AuthExperience'
import { appAuth } from '@/lib/app-auth'

export default async function SignupPage() {
  const user = await appAuth.currentUser()
  if (user) redirect('/dashboard')
  return <SignupView />
}
