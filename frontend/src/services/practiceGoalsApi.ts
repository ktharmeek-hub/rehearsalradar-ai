
import { supabase } from './supabaseClient'

// Weekly goal settings for one user.
export interface PracticeGoals {
  weekly_sessions_target: number
  weekly_minutes_target: number
}

// Default settings before a user saves their own goals.
export const DEFAULT_PRACTICE_GOALS: PracticeGoals = {
  weekly_sessions_target: 3,
  weekly_minutes_target: 30,
}

// Get the authenticated Supabase user's ID.
async function getCurrentUserId(): Promise<string> {
  const { data, error } = await supabase.auth.getUser()

  if (error || !data.user) {
    throw new Error(
      'Please log in to manage your practice goals.'
    )
  }

  return data.user.id
}

// Load goals belonging to the signed-in user.
export async function loadPracticeGoals(): Promise<PracticeGoals> {
  const userId = await getCurrentUserId()

  const { data, error } = await supabase
    .from('practice_goals')
    .select('weekly_sessions_target, weekly_minutes_target')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) {
    throw new Error(
      `Unable to load practice goals: ${error.message}`
    )
  }

  // New users start with default values.
  // This does not insert a database record.
  if (!data) {
    return { ...DEFAULT_PRACTICE_GOALS }
  }

  return {
    weekly_sessions_target: data.weekly_sessions_target,
    weekly_minutes_target: data.weekly_minutes_target,
  }
}

// Validate and save weekly practice targets.
export async function savePracticeGoals(
  goals: PracticeGoals
): Promise<PracticeGoals> {
  const sessions = goals.weekly_sessions_target
  const minutes = goals.weekly_minutes_target

  if (
    !Number.isInteger(sessions) ||
    sessions < 1 ||
    sessions > 21
  ) {
    throw new Error(
      'Weekly sessions target must be between 1 and 21.'
    )
  }

  if (
    !Number.isInteger(minutes) ||
    minutes < 1 ||
    minutes > 600
  ) {
    throw new Error(
      'Weekly minutes target must be between 1 and 600.'
    )
  }

  const userId = await getCurrentUserId()

  const { data, error } = await supabase
    .from('practice_goals')
    .upsert(
      {
        user_id: userId,
        weekly_sessions_target: sessions,
        weekly_minutes_target: minutes,
        updated_at: new Date().toISOString(),
      },
      {
        onConflict: 'user_id',
      }
    )
    .select('weekly_sessions_target, weekly_minutes_target')
    .single()

  if (error) {
    throw new Error(
      `Unable to save practice goals: ${error.message}`
    )
  }

  if (!data) {
    throw new Error('Practice goals could not be saved.')
  }

  return {
    weekly_sessions_target: data.weekly_sessions_target,
    weekly_minutes_target: data.weekly_minutes_target,
  }
}
