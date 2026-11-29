
import { supabase } from './supabaseClient'
import {
  loadPracticeGoals,
  type PracticeGoals,
} from './practiceGoalsApi'

export interface WeeklyProgress {
  weekStart: string
  weekEnd: string
  sessionsCompleted: number
  analyzedMinutes: number
  sessionsTarget: number
  minutesTarget: number
  sessionsPercent: number
  minutesPercent: number
  sessionsRemaining: number
  minutesRemaining: number
}

// Calculate the current week:
// Monday 00:00 to next Monday 00:00 in local time.
function getCurrentWeekRange() {
  const now = new Date()
  const monday = new Date(now)

  const daysSinceMonday = (now.getDay() + 6) % 7

  monday.setHours(0, 0, 0, 0)
  monday.setDate(monday.getDate() - daysSinceMonday)

  const nextMonday = new Date(monday)
  nextMonday.setDate(monday.getDate() + 7)

  return {
    start: monday,
    end: nextMonday,
  }
}

function percentage(
  completed: number,
  target: number
): number {
  if (target <= 0) return 0

  return Math.min(
    100,
    Math.round((completed / target) * 100)
  )
}

// Retrieve all saved analyses from this week.
// Pagination avoids the existing 50-history-record limit.
async function getWeeklyHistory(): Promise<{
  sessions: number
  analyzedSeconds: number
  weekStart: string
  weekEnd: string
}> {
  const { data: auth, error: authError } =
    await supabase.auth.getUser()

  if (authError || !auth.user) {
    throw new Error(
      'Please log in to view your weekly progress.'
    )
  }

  const { start, end } = getCurrentWeekRange()

  let sessions = 0
  let analyzedSeconds = 0

  const pageSize = 1000
  let offset = 0

  while (true) {
    const { data, error } = await supabase
      .from('singing_history')
      .select('id, duration_seconds')
      .eq('user_id', auth.user.id)
      .gte('created_at', start.toISOString())
      .lt('created_at', end.toISOString())
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1)

    if (error) {
      throw new Error(
        `Unable to load weekly history: ${error.message}`
      )
    }

    const records = data ?? []

    sessions += records.length

    for (const record of records) {
      const seconds = Number(record.duration_seconds)

      if (Number.isFinite(seconds) && seconds > 0) {
        analyzedSeconds += seconds
      }
    }

    if (records.length < pageSize) {
      break
    }

    offset += pageSize
  }

  return {
    sessions,
    analyzedSeconds,
    weekStart: start.toISOString(),
    weekEnd: end.toISOString(),
  }
}

// Combine user goals with actual weekly activity.
export async function loadWeeklyProgress():
  Promise<WeeklyProgress> {
  const [goals, history] = await Promise.all([
    loadPracticeGoals(),
    getWeeklyHistory(),
  ])

  const settings: PracticeGoals = goals

  const sessionsTarget =
    settings.weekly_sessions_target

  const minutesTarget =
    settings.weekly_minutes_target

  const exactMinutes = history.analyzedSeconds / 60

  return {
    weekStart: history.weekStart,
    weekEnd: history.weekEnd,

    sessionsCompleted: history.sessions,

    analyzedMinutes:
      Math.round(exactMinutes * 10) / 10,

    sessionsTarget,
    minutesTarget,

    sessionsPercent: percentage(
      history.sessions,
      sessionsTarget
    ),

    minutesPercent: percentage(
      exactMinutes,
      minutesTarget
    ),

    sessionsRemaining: Math.max(
      0,
      sessionsTarget - history.sessions
    ),

    minutesRemaining: Math.max(
      0,
      Math.round(
        (minutesTarget - exactMinutes) * 10
      ) / 10
    ),
  }
}
