-- Private, guardian-consented activity reports. This table stores learning-game
-- scores only and has no diagnostic status or risk score.
CREATE TABLE IF NOT EXISTS public.dyscalculia_learners (
  learner_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  age_band TEXT NOT NULL DEFAULT 'all'
    CHECK (age_band IN ('6-7', '8-9', '10-12', 'all')),
  guardian_consent_at TIMESTAMPTZ NOT NULL,
  access_key_hash CHAR(64) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.dyscalculia_assessment_reports (
  report_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id UUID NOT NULL REFERENCES public.dyscalculia_learners(learner_id) ON DELETE CASCADE,
  activity_results JSONB NOT NULL
    CHECK (jsonb_typeof(activity_results) = 'object'),
  correct_answers SMALLINT NOT NULL CHECK (correct_answers BETWEEN 0 AND 16),
  total_questions SMALLINT NOT NULL CHECK (total_questions BETWEEN 1 AND 16),
  ai_summary JSONB
    CHECK (ai_summary IS NULL OR jsonb_typeof(ai_summary) = 'object'),
  ai_summary_consent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (correct_answers <= total_questions),
  CHECK (ai_summary IS NULL OR ai_summary_consent)
);

CREATE INDEX IF NOT EXISTS dyscalculia_reports_learner_created_idx
  ON public.dyscalculia_assessment_reports (learner_id, created_at DESC);

ALTER TABLE public.dyscalculia_learners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dyscalculia_assessment_reports ENABLE ROW LEVEL SECURITY;

-- All access goes through the backend routes, which verify the one-time
-- learner access token. The exposed Data API must not allow direct access.
REVOKE ALL ON public.dyscalculia_learners FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.dyscalculia_assessment_reports FROM PUBLIC, anon, authenticated;
