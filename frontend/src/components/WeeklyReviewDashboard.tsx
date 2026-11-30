
import { useEffect, useState } from 'react'
import {
  loadWeeklyReview,
  type WeeklyReview,
} from '../services/weeklyReview'
import './WeeklyReviewDashboard.css'

function formatWeek(start: string, end: string): string {
  const firstDay = new Date(start)
  const lastDay = new Date(new Date(end).getTime() - 1)

  const options: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }

  return (
    firstDay.toLocaleDateString('en-GB', options) +
    ' – ' +
    lastDay.toLocaleDateString('en-GB', options)
  )
}

function formatDifference(value: number, unit: string) {
  const prefix = value > 0 ? '+' : ''
  return `${prefix}${value} ${unit}`
}

export default function WeeklyReviewDashboard() {
  const [review, setReview] = useState<WeeklyReview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true

    loadWeeklyReview()
      .then((result) => {
        if (!active) return
        setReview(result)
        setError('')
      })
      .catch((err: unknown) => {
        if (!active) return

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load your weekly review.'
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [reload])

  function refreshReview() {
    setLoading(true)
    setError('')
    setReload((previous) => previous + 1)
  }

  const unlockedCount =
    review?.achievements.filter(
      (achievement) => achievement.unlocked
    ).length ?? 0

  const maxSessions = review
    ? Math.max(
        1,
        review.currentWeek.sessions,
        review.previousWeek.sessions
      )
    : 1

  return (
    <section className="rr-review">
      <div className="rr-review-header">
        <div>
          <span className="rr-review-eyebrow">
            YOUR SINGING JOURNEY
          </span>

          <h2>🏆 My Weekly Singing Review</h2>

          <p>
            Review your practice activity, compare weeks,
            and discover your achievements.
          </p>
        </div>

        <button
          type="button"
          className="rr-review-refresh"
          onClick={refreshReview}
          disabled={loading}
        >
          {loading ? 'Loading...' : 'Refresh Review'}
        </button>
      </div>

      {loading && (
        <p className="rr-review-message" role="status">
          Loading your weekly singing review...
        </p>
      )}

      {!loading && error && (
        <div className="rr-review-error" role="alert">
          <strong>Unable to load weekly review</strong>
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && review && (
        <>
          <div className="rr-review-week-grid">
            <article className="rr-review-card">
              <span className="rr-review-card-label">
                THIS WEEK
              </span>

              <h3>{review.currentWeek.sessions}</h3>
              <strong>Saved analyses</strong>

              <p>
                {review.currentWeek.analyzedMinutes}
                {' '}analyzed minutes
              </p>

              <small>
                {formatWeek(
                  review.currentWeek.weekStart,
                  review.currentWeek.weekEnd
                )}
              </small>
            </article>

            <article className="rr-review-card">
              <span className="rr-review-card-label">
                PREVIOUS WEEK
              </span>

              <h3>{review.previousWeek.sessions}</h3>
              <strong>Saved analyses</strong>

              <p>
                {review.previousWeek.analyzedMinutes}
                {' '}analyzed minutes
              </p>

              <small>
                {formatWeek(
                  review.previousWeek.weekStart,
                  review.previousWeek.weekEnd
                )}
              </small>
            </article>

            <article className="rr-review-card">
              <span className="rr-review-card-label">
                ACTIVE DAYS THIS WEEK
              </span>

              <h3>{review.currentWeek.activeDays}</h3>
              <strong>Days with saved analyses</strong>

              <p>
                Last week: {review.previousWeek.activeDays}
                {' '}active days
              </p>
            </article>
          </div>

          <div className="rr-review-comparison">
            <h3>📊 Weekly Activity Comparison</h3>

            <p>
              Compare the number of saved singing
              analyses between the two weeks.
            </p>

            <div className="rr-review-compare-row">
              <span>Previous Week</span>

              <div className="rr-review-track">
                <div
                  className="rr-review-fill rr-review-fill-old"
                  style={{
                    width:
                      `${
                        (review.previousWeek.sessions /
                          maxSessions) * 100
                      }%`,
                  }}
                />
              </div>

              <strong>{review.previousWeek.sessions}</strong>
            </div>

            <div className="rr-review-compare-row">
              <span>This Week</span>

              <div className="rr-review-track">
                <div
                  className="rr-review-fill"
                  style={{
                    width:
                      `${
                        (review.currentWeek.sessions /
                          maxSessions) * 100
                      }%`,
                  }}
                />
              </div>

              <strong>{review.currentWeek.sessions}</strong>
            </div>

            <div className="rr-review-differences">
              <div>
                <span>Session Difference</span>
                <strong>
                  {formatDifference(
                    review.sessionChange,
                    'sessions'
                  )}
                </strong>
              </div>

              <div>
                <span>Analyzed Time Difference</span>
                <strong>
                  {formatDifference(
                    review.minutesChange,
                    'min'
                  )}
                </strong>
              </div>
            </div>

            <p className="rr-review-note">
              The current week may still be in progress.
              More sessions do not necessarily mean
              better singing quality.
            </p>
          </div>

          <div className="rr-review-achievements">
            <div className="rr-review-achievements-heading">
              <div>
                <h3>🏅 My Achievements</h3>
                <p>
                  Unlock badges by reaching practice
                  milestones.
                </p>
              </div>

              <span className="rr-review-badge-count">
                {unlockedCount} / {review.achievements.length}
                {' '}unlocked
              </span>
            </div>

            <div className="rr-review-badge-grid">
              {review.achievements.map((achievement) => (
                <article
                  key={achievement.id}
                  className={
                    'rr-review-badge ' +
                    (achievement.unlocked
                      ? 'rr-review-badge-unlocked'
                      : 'rr-review-badge-locked')
                  }
                >
                  <span className="rr-review-badge-icon">
                    {achievement.icon}
                  </span>

                  <h4>{achievement.title}</h4>

                  <p>{achievement.description}</p>

                  <span className="rr-review-badge-status">
                    {achievement.unlocked
                      ? '✓ Unlocked'
                      : '🔒 Not unlocked'}
                  </span>
                </article>
              ))}
            </div>
          </div>

          <p className="rr-review-footnote">
            Weekly review uses saved analyses from your
            account. Activity is counted from Monday to
            Sunday using your browser's local timezone.
            Achievements are calculated from available
            records and current goal settings.
          </p>
        </>
      )}
    </section>
  )
}
