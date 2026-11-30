
import { supabase } from './supabaseClient'
import {
  loadPracticeGoals,
  type PracticeGoals,
} from './practiceGoalsApi'

// Statistics for one calendar week.
export interface WeekStats {
  weekStart: string
  weekEnd: string
  sessions: number
  analyzedMinutes: number
  activeDays: number
}

// Achievement badge shown on the Dashboard.
export interface Achievement {
  id: string
  title: string
  description: string
  icon: string
  unlocked: boolean
}

export interface WeeklyReview {
  currentWeek: WeekStats
  previousWeek: WeekStats
  sessionChange: number
  minutesChange: number
  goals: PracticeGoals
  achievements: Achievement[]
}

// Information required from each saved analysis.
interface HistoryRecord {
  id: number
  created_at: string
  duration_seconds: number
}

// Local calendar date, e.g. 2026-11-30.
function localDateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

// Calculate Monday-based calendar week boundaries.
function getWeekBoundaries() {
  const now = new Date()

  const currentMonday = new Date(now)
  currentMonday.setHours(0, 0, 0, 0)

  const daysSinceMonday = (now.getDay() + 6) % 7
  currentMonday.setDate(
    currentMonday.getDate() - daysSinceMonday
  )

  const previousMonday = new Date(currentMonday)
  previousMonday.setDate(
    previousMonday.getDate() - 7
  )

  const nextMonday = new Date(currentMonday)
  nextMonday.setDate(
    nextMonday.getDate() + 7
  )

  return {
    previousMonday,
    currentMonday,
    nextMonday,
  }
}

// Retrieve the last two weeks of personal history.
// Pagination avoids the default Supabase row limit.
async function fetchRecentHistory(
  userId: string,
  start: Date,
  end: Date
): Promise<HistoryRecord[]> {
  const allRecords: HistoryRecord[] = []
  const pageSize = 500
  let offset = 0

  while (true) {
    const { data, error } = await supabase
      .from('singing_history')
      .select('id, created_at, duration_seconds')
      .eq('user_id', userId)
      .gte('created_at', start.toISOString())
      .lt('created_at', end.toISOString())
      .order('id', { ascending: true })
      .range(offset, offset + pageSize - 1)

    if (error) {
      throw new Error(
        `Unable to load singing history: ${error.message}`
      )
    }

    const batch = data ?? []

    allRecords.push(...batch)

    if (batch.length < pageSize) {
      break
    }

    offset += pageSize
  }

  return allRecords
}

// Calculate sessions, minutes and active days.
function calculateWeekStats(
  records: HistoryRecord[],
  start: Date,
  end: Date
): WeekStats {
  const weeklyRecords = records.filter((record) => {
    const time = new Date(record.created_at).getTime()

    return (
      Number.isFinite(time) &&
      time >= start.getTime() &&
      time < end.getTime()
    )
  })

  const totalSeconds = weeklyRecords.reduce(
    (sum, record) => {
      const seconds = Number(record.duration_seconds)

      return sum + (
        Number.isFinite(seconds) && seconds > 0
          ? seconds
          : 0
      )
    },
    0
  )

  const activeDays = new Set(
    weeklyRecords.map((record) =>
      localDateKey(new Date(record.created_at))
    )
  ).size

  return {
    weekStart: start.toISOString(),
    weekEnd: end.toISOString(),
    sessions: weeklyRecords.length,
    analyzedMinutes:
      Math.round((totalSeconds / 60) * 10) / 10,
    activeDays,
  }
}

// Generate achievement badges using actual data.
function buildAchievements(
  totalSavedSessions: number,
  current: WeekStats,
  goals: PracticeGoals
): Achievement[] {
  return [
    {
      id: 'first-recording',
      title: 'First Step',
      description: 'Complete your first singing analysis.',
      icon: '🎤',
      unlocked: totalSavedSessions >= 1,
    },
    {
      id: 'three-active-days',
      title: 'Practice Consistency',
      description:
        'Save singing analyses on 3 different days ' +
        'during the same week.',
      icon: '📅',
      unlocked: current.activeDays >= 3,
    },
    {
      id: 'session-goal',
      title: 'Session Goal Reached',
      description:
        'Complete your weekly analysis sessions target.',
      icon: '🎯',
      unlocked:
        current.sessions >= goals.weekly_sessions_target,
    },
    {
      id: 'minutes-goal',
      title: 'Minutes Goal Reached',
      description:
        'Reach your weekly analyzed minutes target.',
      icon: '🏆',
      unlocked:
        current.analyzedMinutes >=
        goals.weekly_minutes_target,
    },
  ]
}

// Load the personalized weekly review.
export async function loadWeeklyReview():
  Promise<WeeklyReview> {
  const { data: auth, error: authError } =
    await supabase.auth.getUser()

  if (authError || !auth.user) {
    throw new Error(
      'Please log in to view your weekly review.'
    )
  }

  const {
    previousMonday,
    currentMonday,
    nextMonday,
  } = getWeekBoundaries()

  // Load goals, history and all-time session count.
  const [goals, records, countResult] =
    await Promise.all([
      loadPracticeGoals(),

      fetchRecentHistory(
        auth.user.id,
        previousMonday,
        nextMonday
      ),

      supabase
        .from('singing_history')
        .select('id', {
          count: 'exact',
          head: true,
        })
        .eq('user_id', auth.user.id),
    ])

  if (countResult.error) {
    throw new Error(
      `Unable to count saved analyses: ` +
      countResult.error.message
    )
  }

  const currentWeek = calculateWeekStats(
    records,
    currentMonday,
    nextMonday
  )

  const previousWeek = calculateWeekStats(
    records,
    previousMonday,
    currentMonday
  )

  const sessionChange =
    currentWeek.sessions - previousWeek.sessions

  const minutesChange =
    Math.round(
      (
        currentWeek.analyzedMinutes -
        previousWeek.analyzedMinutes
      ) * 10
    ) / 10

  const achievements = buildAchievements(
    countResult.count ?? 0,
    currentWeek,
    goals
  )

  return {
    currentWeek,
    previousWeek,
    sessionChange,
    minutesChange,
    goals,
    achievements,
  }
}
