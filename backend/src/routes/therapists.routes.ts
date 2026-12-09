import { Router, Request, Response } from 'express'
import pool from '../../db.js'

const router = Router()
const specialtyPatterns: Record<string, RegExp> = {
  dyscalculia: /\bdyscalculia\b/i,
  dyslexia: /\bdyslexia\b/i,
  dysgraphia: /\bdysgraphia\b/i,
  adhd: /\badhd\b|attention[- ]deficit/i,
}

// Publicly listed Delhi NCR clinics and providers. Keep these separate from
// Nexora's database-verified specialist profiles and link every entry to its source.
const publicListings = [
  {
    id: 'public-ailc-delhi',
    name: 'AILC Special School',
    role: 'Learning disability assessment centre',
    phone: '+91 98100 52388',
    location: 'South Extension, New Delhi',
    specialties: ['dyscalculia', 'dyslexia', 'dysgraphia'],
    sourceUrl: 'https://www.ailcspecialschool.com/learning-disability-assessment-in-delhi',
  },
  {
    id: 'public-mindnest-dwarka',
    name: 'MindNest Clinic',
    role: 'Specific learning disability assessment',
    phone: '+91 76786 25528',
    location: 'Sector 23B, Dwarka, New Delhi',
    specialties: ['dyscalculia', 'dyslexia', 'dysgraphia'],
    sourceUrl: 'https://www.mindnestclinic.com/service-page/specific-learning-disability-sld-assessment',
  },
  {
    id: 'public-shweta-gupta-rohini',
    name: 'Shweta Gupta · Miracle Touch Occupational Therapy Clinic',
    role: 'Occupational therapy',
    phone: '+91 82872 22515',
    location: 'Prashant Vihar, Rohini, New Delhi',
    specialties: ['adhd', 'dyslexia', 'dysgraphia'],
    sourceUrl: 'https://amritfoundationofindia.in/services-bank/miracle-touch-occupational-therapy-clinic/',
  },
  {
    id: 'public-special-life-dwarka',
    name: 'Special Life Diagnostic & Therapeutic Centre',
    role: 'Occupational therapy and learning support',
    phone: '+91 99909 78499',
    location: 'Dwarka Mor, New Delhi',
    specialties: ['dyslexia', 'dysgraphia', 'adhd'],
    sourceUrl: 'https://www.speciallifecentre.com/dysgraphia',
  },
  {
    id: 'public-deepak-verma-delhi',
    name: 'Dr. Deepak Verma · Headspace Mind Clinic',
    role: 'Consultant psychiatrist · child and adolescent care',
    phone: '+91 99711 66040',
    location: 'Delhi',
    specialties: ['adhd'],
    sourceUrl: 'https://www.headspaceclinics.in/child-adolescent-psychiatry-in-delhi/',
  },
]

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
      role: 'Nexora listed specialist',
      location: '',
      sourceUrl: '',
      sourceKind: 'nexora',
      specialties: Object.entries(specialtyPatterns)
        .filter(([, pattern]) => pattern.test(row.specialization))
        .map(([specialty]) => specialty),
    })).filter((therapist: { specialties: string[] }) => therapist.specialties.length > 0)

    const directoryListings = publicListings.map((listing) => ({ ...listing, sourceKind: 'public' }))

    return res.json({ therapists: [...therapists, ...directoryListings] })
  } catch (error) {
    console.error('Verified therapist directory lookup failed:', error instanceof Error ? error.message : 'unknown error')
    return res.status(500).json({ error: 'Therapist listings are unavailable right now' })
  }
})

export default router
