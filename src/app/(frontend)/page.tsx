//main page route 
//web address that displays the main page of your website.

import { redirect } from 'next/navigation'
import { LoginView } from '@/components/AuthExperience'
import { appAuth } from '@/lib/app-auth'

export default async function HomePage() {
  const user = await appAuth.currentUser()
  if (user) redirect('/dashboard')
  return <LoginView />
}
