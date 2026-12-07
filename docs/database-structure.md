# Database structure

Supabase project: Nexora (`public` schema)

This is a map of the current tables, not a direction to delete empty or older tables. Several tables contain existing application data, and tables without current route references may still support workflows outside the active backend.

## Table groups

| Group | Tables | Purpose / relationships |
| --- | --- | --- |
| People and organizations | `system_user`, `student`, `school`, `specialist` | `student.parent_id` and `specialist.user_id` reference `system_user`; `student.school_id` references `school`. |
| Screening and care | `screening_test`, `therapy_session` | Screening rows reference `student`; therapy rows reference both `student` and `specialist`. |
| Dyslexia reading progress | `reading_learners`, `reading_practice_sessions` | A learner has many practice sessions. Sessions store measured reading performance and an optional next-session estimate; these are learning metrics, not a diagnosis. |
| Ocean Explorer game | `ocean_explorer_performance_sessions` | Performance rows reference `student` and store score, correct answers, response-time metrics, and round data. |

## Maintenance notes

- Keep new schema changes in `backend/migrations/` and apply the matching migration to Supabase.
- Existing tables have data; do not drop, truncate, or rename them as a general cleanup step.
- RLS is enabled on the tables. `student` and `screening_test` currently have broad insert policies; review these against the deployed backend/auth design before changing access.
- The Supabase advisor identified six foreign keys without supporting indexes. Migration `20261130_foreign_key_indexes.sql` adds those indexes.
- The advisor may report newly created indexes as unused until real query traffic uses them. Recheck after normal workload before considering removal.
- `reading_practice_sessions_learner_date_idx` was reported unused. The reading-progress route uses the learner/date access pattern, so retain it unless usage evidence after deployment shows it is unnecessary.
- `ocean_explorer_sessions` is checked conditionally by the game route, but it is not among the current public tables. The route skips that legacy write when the table is absent.
