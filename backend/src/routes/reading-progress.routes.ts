import { Router, Request, Response } from 'express'
import { createHash, randomBytes } from 'crypto'
import { GoogleGenerativeAI } from '@google/generative-ai'
import pool from '../../db.js'

const router = Router()
const AGE_BANDS = ['5-7', '8-10', '11-13', '14-18']
const DIFFICULTIES = ['easy', 'medium', 'hard']
const PREDICTION_WINDOW = 3

const hashKey = (key: string) => createHash('sha256').update(key).digest('hex')
const round2 = (n: number) => Math.round(n * 100) / 100
const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)

async function authorizeLearner(req: Request, res: Response) {
  const learnerId = req.params.learnerId
  const token = req.header('x-learner-access-token')
  if (!isUuid(learnerId) || !token || token.length > 200) {
    res.status(401).json({ error: 'Learner access is required' })
    return false
  }
  const result = await pool.query(
    'SELECT 1 FROM public.reading_learners WHERE learner_id = $1 AND access_key_hash = $2',
    [learnerId, hashKey(token)]
  )
  if (!result.rowCount) {
    res.status(401).json({ error: 'Learner access is invalid' })
    return false
  }
  return true
}

router.post('/learners', async (req: Request, res: Response) => {
  const ageBand = typeof req.body.age_band === 'string' ? req.body.age_band : ''
  const alias = typeof req.body.learner_alias === 'string' ? req.body.learner_alias.trim().slice(0, 40) : ''
  if (!AGE_BANDS.includes(ageBand)) {
    return res.status(400).json({ error: 'Choose a valid age band' })
  }
  if (req.body.guardian_consent !== true) {
    return res.status(400).json({ error: 'A parent or guardian must confirm consent before saving reading data' })
  }

  const accessToken = randomBytes(32).toString('base64url')
  try {
    const result = await pool.query(
      `INSERT INTO public.reading_learners (learner_alias, age_band, guardian_consent_at, access_key_hash)
       VALUES ($1, $2, CURRENT_TIMESTAMP, $3)
       RETURNING learner_id, learner_alias, age_band, created_at`,
      [alias || null, ageBand, hashKey(accessToken)]
    )
    return res.status(201).json({ learner: result.rows[0], access_token: accessToken })
  } catch (error) {
    console.error('Reading learner creation failed:', error instanceof Error ? error.message : error)
    return res.status(500).json({ error: 'Could not create the reading progress profile. Apply the reading progress database migration first.' })
  }
})

router.get('/learners/:learnerId/sessions', async (req: Request, res: Response) => {
  try {
    if (!(await authorizeLearner(req, res))) return
    const result = await pool.query(
      `SELECT session_id, practice_date, passage_difficulty, words_attempted, words_correct,
              reading_time_seconds, practice_minutes, accuracy_percent, correct_words_per_minute,
              predicted_next_accuracy, prediction_low, prediction_high, prediction_history_count,
              prediction_method, created_at
       FROM public.reading_practice_sessions
       WHERE learner_id = $1
       ORDER BY practice_date ASC, created_at ASC`,
      [req.params.learnerId]
    )
    return res.json({ sessions: result.rows })
  } catch (error) {
    console.error('Reading sessions lookup failed:', error instanceof Error ? error.message : error)
    return res.status(500).json({ error: 'Could not load reading sessions' })
  }
})

router.post('/learners/:learnerId/sessions', async (req: Request, res: Response) => {
  const { practice_date, passage_difficulty } = req.body
  const wordsAttempted = Number(req.body.words_attempted)
  const wordsCorrect = Number(req.body.words_correct)
  const readingTimeSeconds = Number(req.body.reading_time_seconds)
  const practiceMinutes = Number(req.body.practice_minutes)
  const guardianName = typeof req.body.guardian_name === 'string' ? req.body.guardian_name.trim().slice(0, 120) : ''
  const guardianEmail = typeof req.body.guardian_email === 'string' ? req.body.guardian_email.trim().slice(0, 254) : ''
  const guardianPhone = typeof req.body.guardian_phone === 'string' ? req.body.guardian_phone.trim().slice(0, 40) : ''
  if (!guardianName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail) || guardianPhone.replace(/\D/g, '').length < 7 || req.body.guardian_consent !== true) {
    return res.status(400).json({ error: 'A parent or guardian must provide contact details and consent before saving this session' })
  }
  if (
    typeof practice_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(practice_date) ||
    !DIFFICULTIES.includes(passage_difficulty) ||
    !Number.isInteger(wordsAttempted) || wordsAttempted < 1 || wordsAttempted > 5000 ||
    !Number.isInteger(wordsCorrect) || wordsCorrect < 0 || wordsCorrect > wordsAttempted ||
    !Number.isInteger(readingTimeSeconds) || readingTimeSeconds < 1 || readingTimeSeconds > 3600 ||
    !Number.isFinite(practiceMinutes) || practiceMinutes < 0.1 || practiceMinutes > 240
  ) {
    return res.status(400).json({ error: 'Enter a valid date, passage difficulty, word count, reading time, and practice duration' })
  }

  let client: any
  try {
    if (!(await authorizeLearner(req, res))) return
    client = await pool.connect()
    await client.query('BEGIN')
    const inserted = await client.query(
      `INSERT INTO public.reading_practice_sessions
         (learner_id, practice_date, passage_difficulty, words_attempted, words_correct, reading_time_seconds, practice_minutes,
          guardian_name, guardian_email, guardian_phone, guardian_consent_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP)
       RETURNING session_id, practice_date, passage_difficulty, words_attempted, words_correct,
                 reading_time_seconds, practice_minutes, accuracy_percent, correct_words_per_minute, created_at`,
      [req.params.learnerId, practice_date, passage_difficulty, wordsAttempted, wordsCorrect, readingTimeSeconds, practiceMinutes, guardianName, guardianEmail, guardianPhone]
    )
    const session = inserted.rows[0]
    const recent = await client.query(
      `SELECT accuracy_percent FROM public.reading_practice_sessions
       WHERE learner_id = $1 ORDER BY practice_date DESC, created_at DESC LIMIT $2`,
      [req.params.learnerId, PREDICTION_WINDOW]
    )
    let prediction: null | { estimate: number; observed_range: [number, number]; history_count: number; method: string } = null
    if (recent.rowCount === PREDICTION_WINDOW) {
      const values = recent.rows.map((row: { accuracy_percent: string | number }) => Number(row.accuracy_percent))
      const estimate = round2(values.reduce((sum: number, value: number) => sum + value, 0) / values.length)
      const low = round2(Math.min(...values))
      const high = round2(Math.max(...values))
      await client.query(
        `UPDATE public.reading_practice_sessions
         SET predicted_next_accuracy = $1, prediction_low = $2, prediction_high = $3,
             prediction_history_count = $4, prediction_method = 'recent_3_session_average'
         WHERE session_id = $5`,
        [estimate, low, high, values.length, session.session_id]
      )
      prediction = { estimate, observed_range: [low, high], history_count: values.length, method: 'recent_3_session_average' }
    }
    await client.query('COMMIT')
    return res.status(201).json({ session, prediction })
  } catch (error) {
    if (client) await client.query('ROLLBACK').catch(() => undefined)
    console.error('Reading session save failed:', error instanceof Error ? error.message : error)
    return res.status(500).json({ error: 'Could not save the reading session' })
  } finally {
    client?.release()
  }
})

router.post('/learners/:learnerId/explanation', async (req: Request, res: Response) => {
  try {
    if (!(await authorizeLearner(req, res))) return
    const modelName = process.env.GEMINI_MODEL || 'gemini-3.8-flash'
    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) return res.status(503).json({ error: 'Gemini is not configured' })

    const result = await pool.query(
      `SELECT passage_difficulty, words_attempted, words_correct, reading_time_seconds,
              practice_minutes, accuracy_percent, correct_words_per_minute,
              predicted_next_accuracy, prediction_low, prediction_high
       FROM public.reading_practice_sessions WHERE learner_id = $1
       ORDER BY practice_date DESC, created_at DESC LIMIT 8`,
      [req.params.learnerId]
    )
    if (!result.rowCount) return res.status(400).json({ error: 'Save at least one reading session first' })

    const sessions = [...result.rows].reverse().map((row) => ({
      difficulty: row.passage_difficulty,
      attempted: row.words_attempted,
      correct: row.words_correct,
      reading_seconds: row.reading_time_seconds,
      practice_minutes: Number(row.practice_minutes),
      accuracy_percent: Number(row.accuracy_percent),
      correct_words_per_minute: Number(row.correct_words_per_minute),
    }))
    const latestPrediction = result.rows[0].predicted_next_accuracy == null ? null : {
      estimate_accuracy_percent: Number(result.rows[0].predicted_next_accuracy),
      recent_observed_range: [Number(result.rows[0].prediction_low), Number(result.rows[0].prediction_high)],
    }
    const prompt = `You are a supportive reading-practice coach. Explain the learner's recorded practice metrics in 2 or 3 short, encouraging sentences and suggest one practical next practice activity. Use only the supplied measures; do not infer a condition, diagnose dyslexia, or compare the learner to age norms. Clearly call any forecast an estimate, not a promise. If the data is limited, say so. Do not request identifying information.\n\nData: ${JSON.stringify({ sessions, latest_prediction: latestPrediction })}`
    const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({ model: modelName })
    const generated = await model.generateContent(prompt)
    return res.json({ explanation: generated.response.text() })
  } catch (error) {
    console.error('Reading progress explanation failed:', error instanceof Error ? error.message : error)
    return res.status(502).json({ error: 'Gemini could not generate an explanation right now' })
  }
})

router.delete('/learners/:learnerId', async (req: Request, res: Response) => {
  try {
    if (!(await authorizeLearner(req, res))) return
    await pool.query('DELETE FROM public.reading_learners WHERE learner_id = $1', [req.params.learnerId])
    return res.status(204).end()
  } catch (error) {
    console.error('Reading learner deletion failed:', error instanceof Error ? error.message : error)
    return res.status(500).json({ error: 'Could not delete the reading progress data' })
  }
})

export default router
