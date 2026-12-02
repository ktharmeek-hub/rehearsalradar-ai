
import { supabase } from './supabaseClient'

export async function getBackendAuthHeaders():
  Promise<Record<string, string>> {

  const { data, error } = await supabase.auth.getSession()

  if (error || !data.session?.access_token) {
    throw new Error(
      'Your login session is unavailable. Please sign in again.'
    )
  }

  return {
    Authorization: `Bearer ${data.session.access_token}`,
  }
}
