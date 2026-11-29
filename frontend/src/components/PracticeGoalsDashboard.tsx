
import { useEffect, useState, type FormEvent } from 'react'
import {
  DEFAULT_PRACTICE_GOALS,
  loadPracticeGoals,
  savePracticeGoals,
  type PracticeGoals,
} from '../services/practiceGoalsApi'
import {
  loadWeeklyProgress,
  type WeeklyProgress,
} from '../services/weeklyProgress'
import './PracticeGoalsDashboard.css'

export default function PracticeGoalsDashboard() {
  const [goals, setGoals] = useState<PracticeGoals>({
    ...DEFAULT_PRACTICE_GOALS,
  })

  const [progress, setProgress] =
    useState<WeeklyProgress | null>(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Load the signed-in user's saved goals and progress.
  useEffect(() => {
    let active = true

    Promise.all([
      loadPracticeGoals(),
      loadWeeklyProgress(),
    ])
      .then(([savedGoals, weekly]) => {
        if (!active) return

        setGoals(savedGoals)
        setProgress(weekly)
      })
      .catch((err: unknown) => {
        if (!active) return

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load practice goals.'
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  // Save the goals to Supabase.
  async function handleSave(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (
      !Number.isInteger(goals.weekly_sessions_target) ||
      goals.weekly_sessions_target < 1 ||
      goals.weekly_sessions_target > 21 ||
      !Number.isInteger(goals.weekly_minutes_target) ||
      goals.weekly_minutes_target < 1 ||
      goals.weekly_minutes_target > 600
    ) {
      setError(
        'Enter 1–21 sessions and 1–600 minutes.'
      )
      return
    }

    setSaving(true)

    try {
      const saved = await savePracticeGoals(goals)
      setGoals(saved)

      const updated = await loadWeeklyProgress()
      setProgress(updated)

      setSuccess('Your weekly goals have been saved!')
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save your goals.'
      )
    } finally {
      setSaving(false)
    }
  }

  // Refresh from the database.
  async function handleRefresh() {
    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const [savedGoals, updated] = await Promise.all([
        loadPracticeGoals(),
        loadWeeklyProgress(),
      ])

      setGoals(savedGoals)
      setProgress(updated)
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to refresh progress.'
      )
    } finally {
      setLoading(false)
    }
  }

  const weekLabel = progress
    ? new Date(progress.weekStart).toLocaleDateString(
        'en-GB',
        { day: 'numeric', month: 'short' }
      ) +
      ' – ' +
      new Date(
        new Date(progress.weekEnd).getTime() - 1000
      ).toLocaleDateString(
        'en-GB',
        { day: 'numeric', month: 'short', year: 'numeric' }
      )
    : ''

  const suggestedMinutes = progress
    ? Math.ceil(
        progress.minutesTarget /
        progress.sessionsTarget
      )
    : 0

  return (
    <section className="rr-goals">
      <div className="rr-goals-header">
        <div>
          <span className="rr-goals-eyebrow">
            YOUR WEEKLY PRACTICE PLAN
          </span>

          <h2>🎯 My Singing Practice Goals</h2>

          <p>
            Set personal goals and track your
            weekly singing analysis activity.
          </p>
        </div>

        <button
          type="button"
          className="rr-goals-refresh"
          onClick={handleRefresh}
          disabled={loading || saving}
        >
          {loading ? 'Loading...' : 'Refresh Progress'}
        </button>
      </div>

      {error && (
        <div className="rr-goals-error" role="alert">
          {error}
        </div>
      )}

      {success && (
        <div className="rr-goals-success" role="status">
          {success}
        </div>
      )}

      {loading ? (
        <p className="rr-goals-message" role="status">
          Loading your weekly practice goals...
        </p>
      ) : (
        <>
          <form
            className="rr-goals-form"
            onSubmit={handleSave}
          >
            <div className="rr-goals-input-group">
              <label htmlFor="weekly-sessions">
                Weekly Sessions Target
              </label>

              <input
                id="weekly-sessions"
                type="number"
                min="1"
                max="21"
                step="1"
                required
                value={goals.weekly_sessions_target}
                onChange={(event) =>
                  setGoals((previous) => ({
                    ...previous,
                    weekly_sessions_target:
                      Number(event.target.value),
                  }))
                }
              />

              <small>
                Choose 1 to 21 analysis sessions.
              </small>
            </div>

            <div className="rr-goals-input-group">
              <label htmlFor="weekly-minutes">
                Weekly Analyzed Minutes Target
              </label>

              <input
                id="weekly-minutes"
                type="number"
                min="1"
                max="600"
                step="1"
                required
                value={goals.weekly_minutes_target}
                onChange={(event) =>
                  setGoals((previous) => ({
                    ...previous,
                    weekly_minutes_target:
                      Number(event.target.value),
                  }))
                }
              />

              <small>
                Choose 1 to 600 analyzed minutes.
              </small>
            </div>

            <button
              type="submit"
              className="rr-goals-save"
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save Goals'}
            </button>
          </form>

          {progress && (
            <>
              <div className="rr-goals-week">
                <span>Current Week</span>
                <strong>{weekLabel}</strong>
              </div>

              <div className="rr-goals-progress-grid">
                <article className="rr-goals-card">
                  <span>🎤 Singing Sessions</span>

                  <h3>
                    {progress.sessionsCompleted}
                    <small>
                      {' / '}{progress.sessionsTarget}
                    </small>
                  </h3>

                  <div
                    className="rr-goals-progress-bar"
                    role="progressbar"
                    aria-label="Weekly sessions goal"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress.sessionsPercent}
                  >
                    <div
                      className="rr-goals-progress-fill"
                      style={{
                        width:
                          `${progress.sessionsPercent}%`,
                      }}
                    />
                  </div>

                  <p>
                    {progress.sessionsPercent}% completed
                  </p>

                  <small>
                    {progress.sessionsRemaining === 0
                      ? 'Weekly sessions goal reached!'
                      : `${progress.sessionsRemaining} more sessions needed`}
                  </small>
                </article>

                <article className="rr-goals-card">
                  <span>⏱️ Analyzed Practice Minutes</span>

                  <h3>
                    {progress.analyzedMinutes}
                    <small>
                      {' / '}{progress.minutesTarget} min
                    </small>
                  </h3>

                  <div
                    className="rr-goals-progress-bar"
                    role="progressbar"
                    aria-label="Weekly analyzed minutes goal"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progress.minutesPercent}
                  >
                    <div
                      className="rr-goals-progress-fill"
                      style={{
                        width:
                          `${progress.minutesPercent}%`,
                      }}
                    />
                  </div>

                  <p>
                    {progress.minutesPercent}% completed
                  </p>

                  <small>
                    {progress.minutesRemaining === 0
                      ? 'Weekly minutes goal reached!'
                      : `${progress.minutesRemaining} more analyzed minutes needed`}
                  </small>
                </article>
              </div>

              <div className="rr-goals-plan">
                <h3>📅 Suggested Practice Plan</h3>

                <p>
                  Aim for approximately {suggestedMinutes}
                  {' '}minutes of analyzed audio per
                  target session, across your week.
                </p>

                <div className="rr-goals-plan-grid">
                  <div>
                    <strong>1. Vocal Warm-up</strong>
                    <span>
                      Gentle humming and comfortable notes.
                    </span>
                  </div>

                  <div>
                    <strong>2. Pitch Control</strong>
                    <span>
                      Practise sustained notes and
                      smooth note transitions.
                    </span>
                  </div>

                  <div>
                    <strong>3. Song Practice</strong>
                    <span>
                      Repeat a short singing phrase
                      and record your attempt.
                    </span>
                  </div>

                  <div>
                    <strong>4. Review Progress</strong>
                    <span>
                      Analyze your recording and
                      compare your previous results.
                    </span>
                  </div>
                </div>
              </div>

              <p className="rr-goals-footnote">
                Progress is calculated from saved analyses
                during the current Monday–Sunday week.
                Analyzed minutes do not represent all
                time spent practising.
              </p>
            </>
          )}
        </>
      )}
    </section>
  )
}
