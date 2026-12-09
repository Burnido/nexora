-- Add parent contact details to new assessment records without changing or
-- removing any existing records. Application routes require consent before
-- inserting records with contact information.
ALTER TABLE IF EXISTS public.dyscalculia_assessment_reports
  ADD COLUMN IF NOT EXISTS guardian_name TEXT,
  ADD COLUMN IF NOT EXISTS guardian_email TEXT,
  ADD COLUMN IF NOT EXISTS guardian_phone TEXT,
  ADD COLUMN IF NOT EXISTS guardian_consent_at TIMESTAMPTZ;

ALTER TABLE IF EXISTS public.reading_practice_sessions
  ADD COLUMN IF NOT EXISTS guardian_name TEXT,
  ADD COLUMN IF NOT EXISTS guardian_email TEXT,
  ADD COLUMN IF NOT EXISTS guardian_phone TEXT,
  ADD COLUMN IF NOT EXISTS guardian_consent_at TIMESTAMPTZ;

ALTER TABLE IF EXISTS public.student
  ADD COLUMN IF NOT EXISTS guardian_name TEXT,
  ADD COLUMN IF NOT EXISTS guardian_email TEXT,
  ADD COLUMN IF NOT EXISTS guardian_phone TEXT,
  ADD COLUMN IF NOT EXISTS guardian_consent_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS public.adhd_assessment_reports (
  report_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  age_years SMALLINT NOT NULL CHECK (age_years BETWEEN 4 AND 17),
  activity_results JSONB NOT NULL CHECK (jsonb_typeof(activity_results) = 'object'),
  correct_answers SMALLINT NOT NULL CHECK (correct_answers >= 0),
  total_questions SMALLINT NOT NULL CHECK (total_questions > 0),
  guardian_name TEXT NOT NULL,
  guardian_email TEXT NOT NULL,
  guardian_phone TEXT NOT NULL,
  guardian_consent_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (correct_answers <= total_questions)
);

ALTER TABLE public.adhd_assessment_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.adhd_assessment_reports FROM PUBLIC, anon, authenticated;
