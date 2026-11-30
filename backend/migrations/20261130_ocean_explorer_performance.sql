CREATE TABLE IF NOT EXISTS public.ocean_explorer_performance_sessions (
  session_id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id UUID NOT NULL REFERENCES public.student(student_id) ON DELETE CASCADE,
  score SMALLINT NOT NULL CHECK (score BETWEEN 0 AND 10),
  correct_answers SMALLINT NOT NULL CHECK (correct_answers BETWEEN 0 AND 10),
  average_correct_response_time_ms NUMERIC(10, 2)
    CHECK (average_correct_response_time_ms IS NULL OR average_correct_response_time_ms >= 0),
  round_data JSONB
    CHECK (round_data IS NULL OR (jsonb_typeof(round_data) = 'array' AND jsonb_array_length(round_data) = 10)),
  predicted_next_score NUMERIC(5, 2) CHECK (predicted_next_score BETWEEN 0 AND 10),
  predicted_next_response_time_ms NUMERIC(10, 2)
    CHECK (predicted_next_response_time_ms IS NULL OR predicted_next_response_time_ms >= 0),
  prediction_history_count SMALLINT CHECK (prediction_history_count IS NULL OR prediction_history_count >= 0),
  prediction_method TEXT CHECK (prediction_method IS NULL OR prediction_method = 'recent_3_session_average'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS ocean_explorer_performance_student_created_idx
  ON public.ocean_explorer_performance_sessions (student_id, created_at DESC);

ALTER TABLE public.ocean_explorer_performance_sessions ENABLE ROW LEVEL SECURITY;
