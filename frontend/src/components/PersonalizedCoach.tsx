
import { useEffect, useState } from 'react'
import {
  loadPersonalCoachPlan,
  type CoachPlan,
} from '../services/coachRecommendations'
import './PersonalizedCoach.css'

export default function PersonalizedCoach() {
  const [plan, setPlan] = useState<CoachPlan | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)

  useEffect(() => {
    let active = true

    loadPersonalCoachPlan()
      .then((result) => {
        if (!active) return

        setPlan(result)
        setError('')
      })
      .catch((err: unknown) => {
        if (!active) return

        setError(
          err instanceof Error
            ? err.message
            : 'Unable to load your coaching plan.'
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [reload])

  function refreshPlan() {
    setLoading(true)
    setError('')
    setReload((value) => value + 1)
  }

  const lastSession =
    plan?.lastSessionAt
      ? new Date(plan.lastSessionAt).toLocaleDateString(
          'en-GB',
          {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }
        )
      : 'Not available'

  return (
    <section className="rr-coach">
      <div className="rr-coach-header">
        <div>
          <span className="rr-coach-label">
            YOUR PERSONAL PRACTICE GUIDE
          </span>

          <h2>🎯 Personalized Singing Coach</h2>

          <p>
            Practice recommendations based on your
            recent singing analyses.
          </p>
        </div>

        <button
          type="button"
          className="rr-coach-refresh"
          onClick={refreshPlan}
          disabled={loading}
        >
          {loading ? 'Loading...' : 'Refresh Coach'}
        </button>
      </div>

      {loading && (
        <div className="rr-coach-message" role="status">
          Analyzing your saved singing sessions...
        </div>
      )}

      {!loading && error && (
        <div className="rr-coach-error" role="alert">
          <strong>Unable to load coaching advice</strong>
          <p>{error}</p>
        </div>
      )}

      {!loading && !error && plan && (
        <>
          <div className="rr-coach-overview">
            <div className="rr-coach-overview-item">
              <span>Sessions Reviewed</span>
              <strong>{plan.sessionsReviewed}</strong>
            </div>

            <div className="rr-coach-overview-item">
              <span>Last Analysis</span>
              <strong>{lastSession}</strong>
            </div>

            <div className="rr-coach-overview-item">
              <span>Practice Suggestions</span>
              <strong>{plan.tips.length}</strong>
            </div>
          </div>

          <h3 className="rr-coach-subtitle">
            Your Recommended Practice Plan
          </h3>

          <div className="rr-coach-grid">
            {plan.tips.map((tip, index) => (
              <article
                key={tip.id}
                className="rr-coach-card"
              >
                <div className="rr-coach-card-top">
                  <span className="rr-coach-number">
                    {String(index + 1).padStart(2, '0')}
                  </span>

                  <span className="rr-coach-tag">
                    PRACTICE TIP
                  </span>
                </div>

                <h4>{tip.title}</h4>

                <div className="rr-coach-reason">
                  <strong>Why this is recommended</strong>
                  <p>{tip.reason}</p>
                </div>

                <div className="rr-coach-exercise">
                  <strong>🎵 Suggested Exercise</strong>
                  <p>{tip.exercise}</p>
                </div>
              </article>
            ))}
          </div>

          <div className="rr-coach-footer">
            <p>
              These suggestions use measured pitch
              patterns and saved session data.
              They are practice guidance, not a
              validated singing-quality score.
            </p>
          </div>
        </>
      )}
    </section>
  )
}
