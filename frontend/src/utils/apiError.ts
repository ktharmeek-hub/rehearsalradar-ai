
/**
 * RehearsalRadar AI
 * Shared API error handling utilities.
 */

export async function getApiErrorMessage(
  response: Response
): Promise<string> {
  let detail = ''

  try {
    const data: unknown = await response.json()

    if (typeof data === 'object' && data !== null) {
      const body = data as { detail?: unknown }

      if (typeof body.detail === 'string') {
        detail = body.detail
      }
    }
  } catch {
    // Some failed responses do not contain JSON.
  }

  switch (response.status) {
    case 400:
      return detail || 'Invalid request. Please check your input.'

    case 401:
      return 'Your login session is invalid or expired. Please sign in again.'

    case 403:
      return 'You do not have permission to perform this action.'

    case 404:
      return 'The requested resource was not found or has expired.'

    case 413:
      return 'Your audio file is too large. Please select a smaller file.'

    case 422:
      return detail || 'The uploaded audio could not be processed.'

    case 429:
      return 'Too many requests. Please try again later.'

    case 502:
    case 503:
    case 504:
      return 'The AI service is temporarily unavailable. Please try again later.'

    default:
      if (response.status >= 500) {
        return 'Something went wrong on the server. Please try again.'
      }

      return detail || `Request failed (HTTP ${response.status}).`
  }
}


/**
 * Convert unexpected JavaScript errors into
 * readable messages for the user.
 */
export function getFriendlyErrorMessage(
  error: unknown
): string {
  if (error instanceof Error) {
    if (error.name === 'AbortError') {
      return 'The request was cancelled.'
    }

    if (error instanceof TypeError) {
      return 'Cannot connect to the server. Check your internet connection and make sure the backend is running.'
    }

    return error.message
  }

  return 'An unexpected error occurred. Please try again.'
}
