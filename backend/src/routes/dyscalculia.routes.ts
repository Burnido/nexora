import { Router, Request, Response } from 'express'
import { createHash, randomBytes } from 'crypto'
import { GoogleGenerativeAI } from '@google/generative-ai'
import pool from '../../db.js'

const router = Router()
const AGE_BANDS = ['6-7', '8-9', '10-12', 'all']
const ACTIVITY_NAMES: Record<string, string> = {
  'dot-counting': 'Quick Count Challenge',
  'number-comparison': 'Which Is More?',
  'pattern-completion': 'Pattern Detective',
  'symbol-confusion': 'Symbol Detective',
  'place-value': 'Place Value Puzzle',
  'word-problem': 'Math Story Time',
  conversational: 'Math Chat Adventure',
  'clock-reading': 'Clock Reading',
}

type ActivityResult = { correct: number; total: number }
type ActivityResults = Record<string, ActivityResult>
type AISummary = { observations: string[]; practice_ideas: string[] }

const hashKey = (key: string) => createHash('sha256').update(key).digest('hex')
const isUuid = (value: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)

function validateActivityResults(value: unknown) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const entries = Object.entries(value as Record<string, unknown>)
  if (!entries.length || entries.length > 8) return null

  const normalized: ActivityResults = {}
  let correctAnswers = 0
  let totalQuestions = 0

  for (const [id, raw] of entries) {
    if (!Object.prototype.hasOwnProperty.call(ACTIVITY_NAMES, id)) return null
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
    const result = raw as Partial<ActivityResult>
    if (!Number.isInteger(result.correct) || !Number.isInteger(result.total)) return null
    if ((result.correct as number) < 0 || (result.total as number) < 1 || (result.correct as number) > (result.total as number) || (result.total as number) > 2) return null

    normalized[id] = { correct: result.correct as number, total: result.total as number }
    correctAnswers += result.correct as number
    totalQuestions += result.total as number
  }

  if (totalQuestions < 1 || totalQuestions > 16) return null
  return { results: normalized, correctAnswers, totalQuestions }
}

function readStringList(value: unknown) {
  if (!Array.isArray(value)) return null
  const strings = value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, 240))
    .filter(Boolean)
  return strings.length >= 1 && strings.length <= 3 ? strings : null
}

async function generateNonDiagnosticSummary(results: ActivityResults): Promise<AISummary> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) throw new Error('AI summary is not configured')

  const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({
    model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  })

  const scoreSummary = Object.entries(results).map(([id, result]) => ({
    activity: ACTIVITY_NAMES[id],
    correct: result.correct,
    total: result.total,
  }))
  const prompt = `Write a short, supportive learning activity summary from these game scores: ${JSON.stringify(scoreSummary)}.

The input contains no name, exact age, or free-text responses. Return JSON with exactly two keys: "observations" (1-3 short factual observations about the activities completed) and "practice_ideas" (1-3 simple, practical learning activities for home or class).

Safety rules: Do not assess, diagnose, predict, or imply whether the learner has, may have, or is unlikely to have dyscalculia or any disability. Do not provide probabilities, risk levels, age comparisons, or clinical conclusions. Scores are only a small sample from these games. Use plain, encouraging language and base observations only on the supplied counts.`

  const response = await model.generateContent(prompt)
  const raw = response.response.text().trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  const parsed = JSON.parse(raw) as Record<string, unknown>
  const observations = readStringList(parsed.observations)
  const practiceIdeas = readStringList(parsed.practice_ideas)
  const generatedText = JSON.stringify({ observations, practiceIdeas })

  if (!observations || !practiceIdeas || /dyscalculia|diagnos|disabilit|disorder|likely|possible|probabilit|risk|screening|clinical|weakness|deficit|impairment|struggl/i.test(generatedText)) {
    throw new Error('The AI response did not meet the report safety format')
  }

  return { observations, practice_ideas: practiceIdeas }
}

async function authorizeLearner(req: Request, res: Response) {
  const learnerId = req.params.learnerId
  const token = req.header('x-learner-access-token')
  if (!isUuid(learnerId) || !token || token.length > 200) {
    res.status(401).json({ error: 'Learner access is required' })
    return false
  }

  const result = await pool.query(
    'SELECT 1 FROM public.dyscalculia_learners WHERE learner_id = $1 AND access_key_hash = $2',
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
  if (!AGE_BANDS.includes(ageBand)) {
    return res.status(400).json({ error: 'Choose a valid age group' })
  }
  if (req.body.guardian_consent !== true) {
    return res.status(400).json({ error: 'A parent or guardian must consent before saving assessment data' })
  }

  const accessToken = randomBytes(32).toString('base64url')
  try {
    const result = await pool.query(
      `INSERT INTO public.dyscalculia_learners (age_band, guardian_consent_at, access_key_hash)
       VALUES ($1, CURRENT_TIMESTAMP, $2)
       RETURNING learner_id, age_band, created_at`,
      [ageBand, hashKey(accessToken)]
    )
    return res.status(201).json({ learner: result.rows[0], access_token: accessToken })
  } catch (error) {
    console.error('Dyscalculia learner creation failed:', error instanceof Error ? error.message : error)
    return res.status(500).json({ error: 'Could not create a private assessment profile. Apply the dyscalculia assessment migration first.' })
  }
})

router.get('/learners/:learnerId/reports', async (req: Request, res: Response) => {
  try {
    if (!(await authorizeLearner(req, res))) return
    const result = await pool.query(
      `SELECT report_id, activity_results, correct_answers, total_questions,
              ai_summary, ai_summary_consent, created_at
       FROM public.dyscalculia_assessment_reports
       WHERE learner_id = $1
       ORDER BY created_at DESC
       LIMIT 50`,
      [req.params.learnerId]
    )
    return res.json({ reports: result.rows })
  } catch (error) {
    console.error('Dyscalculia report lookup failed:', error instanceof Error ? error.message : error)
    return res.status(500).json({ error: 'Could not load saved activity reports' })
  }
})

router.post('/learners/:learnerId/reports', async (req: Request, res: Response) => {
  try {
    if (!(await authorizeLearner(req, res))) return
    const guardianName = typeof req.body.guardian_name === 'string' ? req.body.guardian_name.trim().slice(0, 120) : ''
    const guardianEmail = typeof req.body.guardian_email === 'string' ? req.body.guardian_email.trim().slice(0, 254) : ''
    const guardianPhone = typeof req.body.guardian_phone === 'string' ? req.body.guardian_phone.trim().slice(0, 40) : ''
    if (!guardianName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail) || guardianPhone.replace(/\D/g, '').length < 7) {
      return res.status(400).json({ error: 'Enter a guardian name, valid email, and phone number' })
    }
    if (req.body.guardian_consent !== true) {
      return res.status(400).json({ error: 'A parent or guardian must consent before saving this report' })
    }
    const validated = validateActivityResults(req.body.activity_results)
    if (!validated) {
      return res.status(400).json({ error: 'Activity scores are invalid' })
    }
    if (typeof req.body.ai_summary_consent !== 'boolean') {
      return res.status(400).json({ error: 'Choose whether to share anonymized activity scores for an AI summary' })
    }

    let aiSummary: AISummary | null = null
    let aiSummaryUnavailable = false
    if (req.body.ai_summary_consent) {
      try {
        aiSummary = await generateNonDiagnosticSummary(validated.results)
      } catch (error) {
        aiSummaryUnavailable = true
        console.error('Non-diagnostic AI summary unavailable:', error instanceof Error ? error.message : error)
      }
    }

    const saved = await pool.query(
      `INSERT INTO public.dyscalculia_assessment_reports
         (learner_id, activity_results, correct_answers, total_questions, ai_summary, ai_summary_consent,
          guardian_name, guardian_email, guardian_phone, guardian_consent_at)
       VALUES ($1, $2::jsonb, $3, $4, $5::jsonb, $6, $7, $8, $9, CURRENT_TIMESTAMP)
       RETURNING report_id, activity_results, correct_answers, total_questions,
                 ai_summary, ai_summary_consent, created_at`,
      [
        req.params.learnerId,
        JSON.stringify(validated.results),
        validated.correctAnswers,
        validated.totalQuestions,
        aiSummary ? JSON.stringify(aiSummary) : null,
        req.body.ai_summary_consent,
        guardianName,
        guardianEmail,
        guardianPhone,
      ]
    )

    return res.status(201).json({ report: saved.rows[0], ai_summary_unavailable: aiSummaryUnavailable })
  } catch (error) {
    console.error('Dyscalculia report save failed:', error instanceof Error ? error.message : error)
    return res.status(500).json({ error: 'Could not save the activity report' })
  }
})

router.delete('/learners/:learnerId', async (req: Request, res: Response) => {
  try {
    if (!(await authorizeLearner(req, res))) return
    await pool.query(
      'DELETE FROM public.dyscalculia_learners WHERE learner_id = $1',
      [req.params.learnerId]
    )
    return res.status(204).send()
  } catch (error) {
    console.error('Dyscalculia profile deletion failed:', error instanceof Error ? error.message : error)
    return res.status(500).json({ error: 'Could not delete saved assessment data' })
  }
})

export default router
