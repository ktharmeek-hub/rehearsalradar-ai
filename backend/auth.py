
import json
import os
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from fastapi import Depends, HTTPException
from fastapi.security import (
    HTTPAuthorizationCredentials,
    HTTPBearer,
)


# Read Supabase configuration from frontend/.env.local
# as a fallback for local development.
def read_local_supabase_config(variable_name: str) -> str:
    """Read a Vite environment variable for local development."""

    env_path = (
        Path(__file__).resolve().parent.parent
        / "frontend"
        / ".env.local"
    )

    if not env_path.is_file():
        return ""

    try:
        lines = env_path.read_text(
            encoding="utf-8-sig"
        ).splitlines()
    except OSError:
        return ""

    for line in lines:
        name, separator, value = line.partition("=")

        if separator and name.strip() == variable_name:
            return value.strip().strip('"').strip("'")

    return ""


# Load the Supabase URL and publishable key.
# Backend environment variables take priority.
def get_supabase_config() -> tuple[str, str]:
    """Load Supabase configuration securely."""

    supabase_url = (
        os.environ.get("SUPABASE_URL", "").strip()
        or read_local_supabase_config(
            "VITE_SUPABASE_URL"
        )
    ).rstrip("/")

    publishable_key = (
        os.environ.get(
            "SUPABASE_PUBLISHABLE_KEY", ""
        ).strip()
        or read_local_supabase_config(
            "VITE_SUPABASE_PUBLISHABLE_KEY"
        )
    )

    return supabase_url, publishable_key


# Extract the Bearer token from the Authorization header.
bearer_scheme = HTTPBearer(auto_error=False)


def require_user(
    credentials: HTTPAuthorizationCredentials | None =
        Depends(bearer_scheme),
) -> dict[str, Any]:
    """
    Verify the Supabase access token.

    Missing token: 401
    Invalid or expired token: 401
    Configuration/service unavailable: 503
    Valid token: Return authenticated user details.
    """

    # Step 1: Check whether a token was provided.
    if credentials is None or not credentials.credentials:
        raise HTTPException(
            status_code=401,
            detail="Authentication required. Please log in.",
            headers={
                "WWW-Authenticate": "Bearer"
            },
        )

    # Step 2: Load Supabase configuration.
    supabase_url, publishable_key = get_supabase_config()

    if (
        not supabase_url.startswith("https://")
        or not publishable_key
    ):
        raise HTTPException(
            status_code=503,
            detail="Backend authentication is not configured.",
        )

    # Step 3: Send the access token to Supabase Auth.
    request = Request(
        url=f"{supabase_url}/auth/v1/user",
        headers={
            "apikey": publishable_key,
            "Authorization": (
                f"Bearer {credentials.credentials}"
            ),
            "Accept": "application/json",
        },
        method="GET",
    )

    try:
        with urlopen(request, timeout=8) as response:
            user = json.load(response)

    # Step 4: Reject invalid or expired tokens.
    except HTTPError as exc:
        if exc.code in (400, 401, 403):
            raise HTTPException(
                status_code=401,
                detail=(
                    "Invalid or expired session. "
                    "Please log in again."
                ),
                headers={
                    "WWW-Authenticate": "Bearer"
                },
            ) from exc

        raise HTTPException(
            status_code=503,
            detail="Authentication service unavailable.",
        ) from exc

    # Step 5: Handle network or verification failures.
    except (
        URLError,
        TimeoutError,
        OSError,
        ValueError,
    ) as exc:
        raise HTTPException(
            status_code=503,
            detail="Unable to verify authentication.",
        ) from exc

    # Step 6: Validate the returned user information.
    if (
        not isinstance(user, dict)
        or not isinstance(user.get("id"), str)
        or not user["id"]
    ):
        raise HTTPException(
            status_code=401,
            detail="Invalid user session.",
        )

    # Authentication successful.
    return user
