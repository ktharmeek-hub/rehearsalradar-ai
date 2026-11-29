
-- Day 10: Personal Weekly Singing Practice Goals
-- Each authenticated user can manage only their own goals.

CREATE TABLE IF NOT EXISTS public.practice_goals (
    user_id UUID PRIMARY KEY
        REFERENCES auth.users(id) ON DELETE CASCADE,

    weekly_sessions_target INTEGER NOT NULL DEFAULT 3
        CHECK (weekly_sessions_target BETWEEN 1 AND 21),

    weekly_minutes_target INTEGER NOT NULL DEFAULT 30
        CHECK (weekly_minutes_target BETWEEN 1 AND 600),

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security.
ALTER TABLE public.practice_goals
ENABLE ROW LEVEL SECURITY;

-- Prevent anonymous access.
REVOKE ALL ON TABLE public.practice_goals
FROM anon, authenticated;

-- Allow authenticated users to manage goals through RLS.
GRANT SELECT, INSERT, UPDATE, DELETE
ON TABLE public.practice_goals
TO authenticated;

-- Remove existing policies if this migration is rerun.
DROP POLICY IF EXISTS goals_select_own
ON public.practice_goals;

DROP POLICY IF EXISTS goals_insert_own
ON public.practice_goals;

DROP POLICY IF EXISTS goals_update_own
ON public.practice_goals;

DROP POLICY IF EXISTS goals_delete_own
ON public.practice_goals;

-- Users can read only their own goals.
CREATE POLICY goals_select_own
ON public.practice_goals
FOR SELECT
TO authenticated
USING ((SELECT auth.uid()) = user_id);

-- Users can create goals only for themselves.
CREATE POLICY goals_insert_own
ON public.practice_goals
FOR INSERT
TO authenticated
WITH CHECK ((SELECT auth.uid()) = user_id);

-- Users can update only their own goals.
CREATE POLICY goals_update_own
ON public.practice_goals
FOR UPDATE
TO authenticated
USING ((SELECT auth.uid()) = user_id)
WITH CHECK ((SELECT auth.uid()) = user_id);

-- Users can delete only their own goals.
CREATE POLICY goals_delete_own
ON public.practice_goals
FOR DELETE
TO authenticated
USING ((SELECT auth.uid()) = user_id);

