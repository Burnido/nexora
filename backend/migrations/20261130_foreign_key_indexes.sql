-- Add indexes for existing foreign keys used in joins and parent-row updates/deletes.
-- These indexes do not change or remove any application data.
CREATE INDEX IF NOT EXISTS idx_screening_test_student_id
  ON public.screening_test (student_id);

CREATE INDEX IF NOT EXISTS idx_specialist_user_id
  ON public.specialist (user_id);

CREATE INDEX IF NOT EXISTS idx_student_parent_id
  ON public.student (parent_id);

CREATE INDEX IF NOT EXISTS idx_student_school_id
  ON public.student (school_id);

CREATE INDEX IF NOT EXISTS idx_therapy_session_specialist_id
  ON public.therapy_session (specialist_id);

CREATE INDEX IF NOT EXISTS idx_therapy_session_student_id
  ON public.therapy_session (student_id);
