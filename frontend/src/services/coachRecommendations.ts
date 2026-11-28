
import type { HistoryEntry } from './historyApi'
import { getHistory, listHistory } from './historyApi'
import { getPitchInsights } from './pitchInsights'

// One actionable coaching recommendation.
export interface CoachTip {
  id: string
  title: string
  reason: string
  exercise: string
}

// Data displayed in the personalized coach.
export interface CoachPlan {
  sessionsReviewed: number
  lastSessionAt: string | null
  tips: CoachTip[]
}

// Generate recommendations from saved analyses.
export function buildCoachPlan(
  history: HistoryEntry[]
): CoachPlan {
  const recent = [...history]
    .sort(
      (a, b) =>
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
    )
    .slice(0, 5)

  // No saved analyses yet.
  if (recent.length === 0) {
    return {
      sessionsReviewed: 0,
      lastSessionAt: null,
      tips: [
        {
          id: 'first-session',
          title: 'Complete Your First Analysis',
          reason: 'No singing analyses are saved yet.',
          exercise:
            'Record 15–30 seconds of clear solo singing, ' +
            'analyze it, and save the result.',
        },
      ],
    }
  }

  const tips: CoachTip[] = []
  const latest = recent[0]
  const singing = latest.singing

  // Handle recordings where pitch was not detected.
  if (
    singing.status !== 'success' ||
    !Array.isArray(singing.pitch_contour) ||
    singing.pitch_contour.length === 0
  ) {
    tips.push({
      id: 'clear-recording',
      title: 'Improve Recording Clarity',
      reason:
        'The latest recording did not provide enough ' +
        'usable pitch information.',
      exercise:
        'Record your voice without background music. ' +
        'Stay close to the microphone and sing a ' +
        'comfortable note for five seconds.',
    })
  } else {
    const insights = getPitchInsights(singing)

    // Rule 1: Pitch detection coverage.
    if (insights.reliablePitchPercent < 40) {
      tips.push({
        id: 'pitch-coverage',
        title: 'Improve Pitch Detection',
        reason:
          `Pitch was detected in ${insights.reliablePitchPercent}% ` +
          'of the latest recording.',
        exercise:
          'Try a quieter room, reduce background noise, ' +
          'and record a short solo-vocal phrase.',
      })
    } else {
      tips.push({
        id: 'pitch-awareness',
        title: 'Practise Pitch Awareness',
        reason:
          `Pitch estimates were available for ` +
          `${insights.reliablePitchPercent}% of the recording.`,
        exercise:
          'Choose a short phrase from your recording. ' +
          'Sing it again and compare the two pitch contours.',
      })
    }

    // Rule 2: Approximately steady vocal sections.
    if (insights.medianLocalVariationCents === null) {
      tips.push({
        id: 'sustained-notes',
        title: 'Practise Sustained Notes',
        reason:
          'There were not enough approximately steady ' +
          'sections to estimate local pitch variation.',
        exercise:
          'Hold a comfortable note for five seconds. ' +
          'Repeat three times and compare the recordings.',
      })
    } else if (
      insights.medianLocalVariationCents > 30
    ) {
      tips.push({
        id: 'pitch-control',
        title: 'Explore Pitch Control',
        reason:
          'Some approximately steady sections showed ' +
          `local pitch variation of about ` +
          `${insights.medianLocalVariationCents} cents. ` +
          'Natural vibrato can also contribute.',
        exercise:
          'Sing a comfortable sustained note with even ' +
          'breath support. Listen to each attempt and ' +
          'compare the pitch contours.',
      })
    } else {
      tips.push({
        id: 'note-transitions',
        title: 'Practise Note Transitions',
        reason:
          'The selected short sections showed relatively ' +
          'limited pitch fluctuation.',
        exercise:
          'Sing a comfortable note, then move to a nearby ' +
          'note and back. Record another attempt to compare.',
      })
    }
  }

  // Rule 3: Encourage repeatable practice.
  if (recent.length < 3) {
    tips.push({
      id: 'more-sessions',
      title: 'Build a Practice Routine',
      reason:
        `Only ${recent.length} recent saved ` +
        'session(s) are available for coaching.',
      exercise:
        'Record the same short vocal phrase across ' +
        'three practice sessions to make comparisons easier.',
    })
  } else {
    tips.push({
      id: 'consistent-practice',
      title: 'Review Your Recent Recordings',
      reason:
        `${recent.length} recent singing analyses ` +
        'are available for review.',
      exercise:
        'Choose recordings of the same phrase and ' +
        'compare pitch shapes, detected sections, and ' +
        'your own listening observations.',
    })
  }

  // Add a comparison-specific suggestion when relevant.
  if (
    recent.some(
      (entry) =>
        entry.mode === 'compare' &&
        entry.reference?.status === 'success'
    )
  ) {
    tips.push({
      id: 'reference-practice',
      title: 'Repeat Reference Comparison',
      reason:
        'Your recent history includes a reference comparison.',
      exercise:
        'Practise the same phrase at a similar tempo, ' +
        'then compare another take with the reference.',
    })
  }

  return {
    sessionsReviewed: recent.length,
    lastSessionAt: latest.created_at,
    tips,
  }
}

// Load only the signed-in user's recent Supabase records.
export async function loadPersonalCoachPlan(): Promise<CoachPlan> {
  const summaries = await listHistory()

  const latestFive = summaries.slice(0, 5)

  const details = await Promise.all(
    latestFive.map((summary) => getHistory(summary.id))
  )

  return buildCoachPlan(details)
}
