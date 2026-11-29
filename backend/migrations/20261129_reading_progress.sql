-- Dyslexia section: reading progress tracking, not diagnostic data.
CREATE TABLE IF NOT EXISTS public.reading_learners (
  learner_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_alias TEXT,
  age_band TEXT NOT NULL CHECK (age_band IN ('5-7', '8-10', '11-13', '14-18')),
  guardian_consent_at TIMESTAMPTZ NOT NULL,
  access_key_hash CHAR(64) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.reading_practice_sessions (
  session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  learner_id UUID NOT NULL REFERENCES public.reading_learners(learner_id) ON DELETE CASCADE,
  practice_date DATE NOT NULL,
  passage_difficulty TEXT NOT NULL CHECK (passage_difficulty IN ('easy', 'medium', 'hard')),
  words_attempted INTEGER NOT NULL CHECK (words_attempted BETWEEN 1 AND 5000),
  words_correct INTEGER NOT NULL CHECK (words_correct BETWEEN 0 AND words_attempted),
  reading_time_seconds INTEGER NOT NULL CHECK (reading_time_seconds BETWEEN 1 AND 3600),
  practice_minutes NUMERIC(5, 1) NOT NULL CHECK (practice_minutes BETWEEN 0.1 AND 240),
  accuracy_percent NUMERIC(5, 2) GENERATED ALWAYS AS
    (round(words_correct::numeric * 100 / words_attempted, 2)) STORED,
  correct_words_per_minute NUMERIC(8, 2) GENERATED ALWAYS AS
    (round(words_correct::numeric * 60 / reading_time_seconds, 2)) STORED,
  predicted_next_accuracy NUMERIC(5, 2) CHECK (predicted_next_accuracy BETWEEN 0 AND 100),
  prediction_low NUMERIC(5, 2) CHECK (prediction_low BETWEEN 0 AND 100),
  prediction_high NUMERIC(5, 2) CHECK (prediction_high BETWEEN 0 AND 100),
  prediction_history_count SMALLINT CHECK (prediction_history_count >= 0),
  prediction_method TEXT CHECK (prediction_method IS NULL OR prediction_method = 'recent_3_session_average'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS reading_practice_sessions_learner_date_idx
  ON public.reading_practice_sessions (learner_id, practice_date DESC, created_at DESC);

ALTER TABLE public.reading_learners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reading_practice_sessions ENABLE ROW LEVEL SECURITY;
