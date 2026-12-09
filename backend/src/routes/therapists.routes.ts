import { Router, Request, Response } from 'express'
import pool from '../../db.js'

const router = Router()
const specialtyPatterns: Record<string, RegExp> = {
  dyscalculia: /\bdyscalculia\b/i,
  dyslexia: /\bdyslexia\b/i,
  dysgraphia: /\bdysgraphia\b/i,
  adhd: /\badhd\b|attention[- ]deficit/i,
}

router.get('/', async (_req: Request, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT s.specialist_id, u.name, u.phone_no, s.specialization
       FROM public.specialist s
       JOIN public.system_user u ON u.user_id = s.user_id
       WHERE s.is_verified IS TRUE
         AND NULLIF(BTRIM(u.name), '') IS NOT NULL
         AND NULLIF(BTRIM(u.phone_no), '') IS NOT NULL
         AND NULLIF(BTRIM(s.specialization), '') IS NOT NULL
       ORDER BY LOWER(u.name)`
    )

    const therapists = result.rows.map((row: { specialist_id: string; name: string; phone_no: string; specialization: string }) => ({
      id: row.specialist_id,
      name: row.name.trim(),
      phone: row.phone_no.trim(),
      specialties: Object.entries(specialtyPatterns)
        .filter(([, pattern]) => pattern.test(row.specialization))
        .map(([specialty]) => specialty),
    })).filter((therapist: { specialties: string[] }) => therapist.specialties.length > 0)

    return res.json({ therapists })
  } catch (error) {
    console.error('Verified therapist directory lookup failed:', error instanceof Error ? error.message : 'unknown error')
    return res.status(500).json({ error: 'Therapist listings are unavailable right now' })
  }
})

export default router
