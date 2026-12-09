import { Router, Request, Response } from 'express'
import { GoogleGenerativeAI } from '@google/generative-ai'
import pool from '../../db.js'

const router = Router()
const GAME_IDS = ['wack-a-alien', 'go-wait', 'galactic-guard']

router.post('/insights', async (req: Request, res: Response) => {
  if (req.body.guardian_ai_consent !== true) {
    return res.status(400).json({ error: 'A parent or guardian must consent before sending activity metrics to Gemini' })
  }

  const source = req.body.activity_results
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return res.status(400).json({ error: 'Activity results are invalid' })
  }

  const entries = Object.entries(source as Record<string, unknown>)
  if (!entries.length || entries.length > GAME_IDS.length) {
    return res.status(400).json({ error: 'Complete an activity before requesting an AI summary' })
  }

  const activityResults: Record<string, { correct: number; total: number; averageMs: number | null }> = {}
  for (const [id, raw] of entries) {
    if (!GAME_IDS.includes(id) || !raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return res.status(400).json({ error: 'Activity results are invalid' })
    }
    const result = raw as { correct?: unknown; total?: unknown; averageMs?: unknown }
    if (!Number.isInteger(result.correct) || !Number.isInteger(result.total) || Number(result.correct) < 0 || Number(result.total) < 1 || Number(result.correct) > Number(result.total) || Number(result.total) > 30) {
      return res.status(400).json({ error: 'Activity scores are invalid' })
    }
    if (result.averageMs !== null && result.averageMs !== undefined && (typeof result.averageMs !== 'number' || !Number.isFinite(result.averageMs) || result.averageMs < 0 || result.averageMs > 600000)) {
      return res.status(400).json({ error: 'Activity response times are invalid' })
    }
    activityResults[id] = { correct: Number(result.correct), total: Number(result.total), averageMs: typeof result.averageMs === 'number' ? result.averageMs : null }
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return res.status(503).json({ error: 'Gemini is not configured' })

  try {
    const gameDetails: Record<string, { name: string; skill_area: string }> = {
      'wack-a-alien': { name: 'Wack-a-Alien', skill_area: 'visual target selection' },
      'go-wait': { name: 'Wait for the Signal', skill_area: 'responding to go and wait cues' },
      'galactic-guard': { name: 'Galactic Defender', skill_area: 'timed responses to visual cues' },
    }
    const geminiInput = Object.entries(activityResults).map(([id, result]) => ({
      game: gameDetails[id].name,
      skill_area: gameDetails[id].skill_area,
      correct: result.correct,
      total: result.total,
      average_response_time_ms: result.averageMs,
    }))
    const model = new GoogleGenerativeAI(apiKey).getGenerativeModel({
      model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
    })
    const prompt = `Assessment type: ADHD attention and response activities. Summarize this child's game session as activity performance only. The submitted data names the games and practice skills and contains counts and response times, with no name, age, contact details, or free text: ${JSON.stringify(geminiInput)}.

Return JSON with exactly two keys: "observations" (1-3 concise, factual statements about the recorded game performance) and "practice_ideas" (1-2 gentle, practical game or learning activities). Mention response time only as a session observation; do not compare it to other children or age norms.

Do not say or imply that the child has, may have, or is unlikely to have ADHD or any condition. Do not provide likelihoods, risk levels, probabilities, diagnostic conclusions, or medical advice. State only what is directly supported by the supplied game metrics. If the data is too limited, say that the session is too short to draw a pattern.`
    const generated = await model.generateContent(prompt)
    const raw = generated.response.text().trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const readList = (value: unknown) => Array.isArray(value)
      ? value.filter((item): item is string => typeof item === 'string').map((item) => item.trim().slice(0, 240)).filter(Boolean)
      : []
    const observations = readList(parsed.observations)
    const practiceIdeas = readList(parsed.practice_ideas)
    const combined = JSON.stringify([observations, practiceIdeas])
    if (!observations.length || observations.length > 3 || !practiceIdeas.length || practiceIdeas.length > 2 ||
        /ADHD|diagnos|disabilit|disorder|likely|possible|probabilit|risk|screening|clinical|impairment/i.test(combined)) {
      throw new Error('The AI response did not meet the activity-summary format')
    }
    return res.json({ observations, practice_ideas: practiceIdeas })
  } catch (error) {
    console.error('ADHD activity insight failed:', error instanceof Error ? error.message : 'unknown error')
    return res.status(502).json({ error: 'Gemini could not summarize this activity session right now' })
  }
})

router.post('/reports', async (req: Request, res: Response) => {
  const age = Number(req.body.age_years)
  const guardianName = typeof req.body.guardian_name === 'string' ? req.body.guardian_name.trim().slice(0, 120) : ''
  const guardianEmail = typeof req.body.guardian_email === 'string' ? req.body.guardian_email.trim().slice(0, 254) : ''
  const guardianPhone = typeof req.body.guardian_phone === 'string' ? req.body.guardian_phone.trim().slice(0, 40) : ''
  const results = req.body.activity_results

  if (!Number.isInteger(age) || age < 4 || age > 17) {
    return res.status(400).json({ error: 'Choose a valid learner age' })
  }
  if (!guardianName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail) || guardianPhone.replace(/\D/g, '').length < 7) {
    return res.status(400).json({ error: 'Enter a guardian name, valid email, and phone number' })
  }
  if (req.body.guardian_consent !== true) {
    return res.status(400).json({ error: 'A parent or guardian must consent before saving this report' })
  }
  if (!results || typeof results !== 'object' || Array.isArray(results)) {
    return res.status(400).json({ error: 'Activity results are invalid' })
  }

  const entries = Object.entries(results as Record<string, unknown>)
  if (!entries.length || entries.length > GAME_IDS.length) {
    return res.status(400).json({ error: 'Complete at least one activity before saving a report' })
  }

  let correctAnswers = 0
  let totalQuestions = 0
  for (const [id, value] of entries) {
    if (!GAME_IDS.includes(id) || !value || typeof value !== 'object') {
      return res.status(400).json({ error: 'Activity results are invalid' })
    }
    const result = value as { correct?: unknown; total?: unknown; averageMs?: unknown }
    if (!Number.isInteger(result.correct) || !Number.isInteger(result.total) || Number(result.correct) < 0 || Number(result.total) < 1 || Number(result.correct) > Number(result.total) || Number(result.total) > 30) {
      return res.status(400).json({ error: 'Activity scores are invalid' })
    }
    if (result.averageMs !== null && result.averageMs !== undefined && (typeof result.averageMs !== 'number' || !Number.isFinite(result.averageMs) || result.averageMs < 0 || result.averageMs > 600000)) {
      return res.status(400).json({ error: 'Activity response times are invalid' })
    }
    correctAnswers += Number(result.correct)
    totalQuestions += Number(result.total)
  }

  try {
    const inserted = await pool.query(
      `INSERT INTO public.adhd_assessment_reports
         (age_years, activity_results, correct_answers, total_questions,
          guardian_name, guardian_email, guardian_phone, guardian_consent_at)
       VALUES ($1, $2::jsonb, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
       RETURNING report_id, correct_answers, total_questions, created_at`,
      [age, JSON.stringify(results), correctAnswers, totalQuestions, guardianName, guardianEmail, guardianPhone]
    )
    return res.status(201).json({ report: inserted.rows[0] })
  } catch (error) {
    console.error('ADHD report save failed:', error instanceof Error ? error.message : 'unknown error')
    return res.status(500).json({ error: 'Could not save the ADHD activity report' })
  }
})

export default router
