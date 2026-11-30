import express, { Request, Response } from 'express'
import pool from '../../db.js'

const router = express.Router()

const MAX_ROUNDS = 10

const getOptionalText = (value: unknown) => {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

const getRequiredText = (value: unknown) => {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length > 0 ? trimmed : null
}

const parseOptionalNumber = (value: unknown) => {
  if (value === null || value === undefined || value === '') return null
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

router.post('/assessment/student', async (req: Request, res: Response) => {
  const name = getRequiredText(req.body.name)
  const age = parseOptionalNumber(req.body.age)

  if (!name || age === null || !Number.isInteger(age) || age < 1 || age > 120) {
    return res.status(400).json({
      error: 'A valid name and age between 1 and 120 are required',
    })
  }

  try {
    const result = await pool.query(
      `INSERT INTO student (name, age, gender)
       VALUES ($1, $2, $3)
       RETURNING student_id, name, age`,
      [name, age, 'Not Specified']
    )

    return res.status(201).json({
      message: 'Student saved successfully',
      student: result.rows[0],
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('ASSESSMENT STUDENT SAVE ERROR:', message)
    return res.status(500).json({ error: 'Could not save student details' })
  }
})

const doesTableExist = async (client: any, tableName: string) => {
  const result = await client.query(`SELECT to_regclass($1) AS table_ref`, [`public.${tableName}`])
  return Boolean(result.rows[0]?.table_ref)
}

const getOceanExplorerSlug = async (client: any) => {
  const gamesTableExists = await doesTableExist(client, 'games')
  if (!gamesTableExists) {
    return null
  }

  const gameResult = await client.query(
    `SELECT slug FROM games WHERE slug = 'ocean-explorer' LIMIT 1`
  )
  return gameResult.rows[0]?.slug ?? null
}

router.post('/ocean-explorer/onboarding', async (req: Request, res: Response) => {
  const playerName = getRequiredText(req.body.player_name)
  const playerAge = parseOptionalNumber(req.body.player_age)
  const gender = getOptionalText(req.body.gender) || 'Not Specified'
  const seaBuddy = getOptionalText(req.body.sea_buddy)
  const schoolName = getRequiredText(req.body.school_name)
  const schoolLocation = getOptionalText(req.body.school_location)
  const contactPerson = getOptionalText(req.body.contact_person)

  console.log('ONBOARDING REQUEST:', {
    playerName,
    playerAge,
    gender,
    seaBuddy,
    schoolName,
    schoolLocation,
    contactPerson,
  })

  if (!playerName || !schoolName || !seaBuddy) {
    console.error('ONBOARDING VALIDATION ERROR: Missing required fields', {
      playerName: !!playerName,
      schoolName: !!schoolName,
      seaBuddy: !!seaBuddy,
    })
    return res.status(400).json({
      error: 'Player name, school name, and sea buddy are required',
    })
  }

  let client: any = null
  try {
    client = await pool.connect()
    console.log('Database connection established')

    // Set statement timeout for this connection
    await client.query('SET statement_timeout TO 10000')
    console.log('Statement timeout set to 10 seconds')

    await client.query('BEGIN')
    console.log('Transaction started')

    let schoolId: string
    console.log('Checking for existing school:', schoolName)
    const existingSchool = await client.query(
      `SELECT school_id FROM school WHERE school_name = $1 LIMIT 1`,
      [schoolName]
    )
    console.log('School query result:', existingSchool.rows.length, 'records')

    if (existingSchool.rows.length > 0) {
      schoolId = existingSchool.rows[0].school_id
      console.log('School exists, updating:', schoolId)
      await client.query(
        `UPDATE school
         SET location = COALESCE($1, location),
             contact_person = COALESCE($2, contact_person)
         WHERE school_id = $3`,
        [schoolLocation, contactPerson, schoolId]
      )
      console.log('School updated')
    } else {
      console.log('School does not exist, creating new school')
      const newSchool = await client.query(
        `INSERT INTO school (school_name, location, contact_person)
         VALUES ($1, $2, $3)
         RETURNING school_id`,
        [schoolName, schoolLocation, contactPerson]
      )
      schoolId = newSchool.rows[0].school_id
      console.log('School created with ID:', schoolId)
    }

    const studentResult = await client.query(
      `INSERT INTO student (name, age, gender, school_id)
       VALUES ($1, $2, $3, $4)
       RETURNING student_id`,
      [playerName, playerAge, gender, schoolId]
    )
    const studentId = studentResult.rows[0].student_id
    console.log('Student created with ID:', studentId)

    let onboardingSessionId: number | null = null
    const sessionsTableExists = await doesTableExist(client, 'ocean_explorer_sessions')
    console.log('Ocean explorer sessions table exists:', sessionsTableExists)

    if (sessionsTableExists) {
      const gameSlug = await getOceanExplorerSlug(client)
      console.log('Game slug:', gameSlug)

      if (gameSlug) {
        const onboardingSession = await client.query(
          `INSERT INTO ocean_explorer_sessions (game_slug, player_name, player_age, sea_buddy, score)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id`,
          [gameSlug, playerName, playerAge, seaBuddy, 0]
        )
        onboardingSessionId = onboardingSession.rows[0].id
        console.log('Onboarding session created with ID:', onboardingSessionId)
      }
    }

    await client.query('COMMIT')
    console.log('Transaction committed successfully')

    return res.status(201).json({
      message: 'Onboarding saved successfully',
      student_id: studentId,
      school_id: schoolId,
      onboarding_session_id: onboardingSessionId,
    })
  } catch (error) {
    try {
      await client.query('ROLLBACK')
      console.log('Transaction rolled back due to error')
    } catch (rollbackErr) {
      console.error('ROLLBACK ERROR:', rollbackErr)
    }

    const err = error instanceof Error ? error : new Error(String(error))
    console.error('ONBOARDING SAVE ERROR:', err.message)
    console.error('Error stack:', err.stack)

    return res.status(500).json({
      error: 'Database error',
      details: err.message,
    })
  } finally {
    if (client) {
      client.release()
      console.log('Database connection released')
    }
  }
})

// Save game score and response metrics while retaining the existing assessment record flow.
router.post('/ocean-explorer/scores', async (req: Request, res: Response) => {
  const playerName = getRequiredText(req.body.player_name)
  const playerAge = parseOptionalNumber(req.body.player_age)
  const gender = getOptionalText(req.body.gender) || 'Not Specified'
  const seaBuddy = getOptionalText(req.body.sea_buddy)
  const score = parseOptionalNumber(req.body.score) || 0
  const schoolName = getOptionalText(req.body.school_name)
  const schoolLocation = getOptionalText(req.body.school_location)
  const contactPerson = getOptionalText(req.body.contact_person)
  const onboardingSessionId = parseOptionalNumber(req.body.onboarding_session_id)
  const studentIdFromBody = getOptionalText(req.body.student_id)
  const submittedRounds = req.body.rounds
  let roundData: Array<{
    round: number
    target_letter: string
    selected_letter: string
    correct: boolean
    response_time_ms: number
  }> | null = null
  let correctAnswers = Math.round(score)
  let averageCorrectResponseTimeMs: number | null = null

  if (!Number.isInteger(score) || score < 0 || score > MAX_ROUNDS) {
    return res.status(400).json({ error: 'Score must be a whole number from 0 to 10' })
  }

  if (submittedRounds !== undefined) {
    if (
      !Array.isArray(submittedRounds) ||
      submittedRounds.length !== MAX_ROUNDS ||
      submittedRounds.some((round, index) =>
        round?.round !== index + 1 ||
        !/^[A-Z]$/.test(round?.target_letter) ||
        !/^[A-Z]$/.test(round?.selected_letter) ||
        typeof round?.correct !== 'boolean' ||
        round.correct !== (round.target_letter === round.selected_letter) ||
        !Number.isInteger(round?.response_time_ms) ||
        round.response_time_ms < 0 ||
        round.response_time_ms > 600000
      )
    ) {
      return res.status(400).json({ error: 'Ten valid round results with response times are required' })
    }
    roundData = submittedRounds.map((round) => ({
      round: round.round,
      target_letter: round.target_letter,
      selected_letter: round.selected_letter,
      correct: round.correct,
      response_time_ms: round.response_time_ms,
    }))
    correctAnswers = roundData.filter((round) => round.correct).length
    if (correctAnswers !== score) {
      return res.status(400).json({ error: 'Score must match the number of correct round answers' })
    }
    const correctTimes = roundData.filter((round) => round.correct).map((round) => round.response_time_ms)
    averageCorrectResponseTimeMs = correctTimes.length
      ? Math.round((correctTimes.reduce((sum, time) => sum + time, 0) / correctTimes.length) * 100) / 100
      : null
  }

  if (!playerName && !studentIdFromBody) {
    console.error('SCORE SAVE ERROR: Missing player_name and student_id')
    return res.status(400).json({ error: 'Player name or student_id is required' })
  }

  let client: any = null

  try {
    client = await pool.connect()
    console.log('Database connection established')

    // Set statement timeout for this connection
    await client.query('SET statement_timeout TO 10000')
    console.log('Statement timeout set to 10 seconds')

    await client.query('BEGIN')
    console.log('Transaction started')

    let schoolId: string | null = null
    let studentId: string | null = studentIdFromBody

    if (!studentId) {
      if (schoolName) {
        const existingSchool = await client.query(
          `SELECT school_id FROM school WHERE school_name = $1 LIMIT 1`,
          [schoolName]
        )

        if (existingSchool.rows.length > 0) {
          schoolId = existingSchool.rows[0].school_id
          await client.query(
            `UPDATE school
             SET location = COALESCE($1, location),
                 contact_person = COALESCE($2, contact_person)
             WHERE school_id = $3`,
            [schoolLocation, contactPerson, schoolId]
          )
        } else {
          const newSchool = await client.query(
            `INSERT INTO school (school_name, location, contact_person)
             VALUES ($1, $2, $3)
             RETURNING school_id`,
            [schoolName, schoolLocation, contactPerson]
          )
          schoolId = newSchool.rows[0].school_id
        }
      }

      const studentResult = await client.query(
        `INSERT INTO student (name, age, gender, school_id)
         VALUES ($1, $2, $3, $4)
         RETURNING student_id`,
        [playerName, playerAge, gender, schoolId]
      )
      studentId = studentResult.rows[0].student_id
    }

    const performanceSession = await client.query(
      `INSERT INTO public.ocean_explorer_performance_sessions
         (student_id, score, correct_answers, average_correct_response_time_ms, round_data)
       VALUES ($1, $2, $3, $4, $5::jsonb)
       RETURNING session_id, created_at`,
      [studentId, score, correctAnswers, averageCorrectResponseTimeMs, roundData ? JSON.stringify(roundData) : null]
    )

    const performanceSessionId = performanceSession.rows[0].session_id
    const recentPerformance = await client.query(
      `SELECT score, average_correct_response_time_ms
       FROM public.ocean_explorer_performance_sessions
       WHERE student_id = $1
       ORDER BY created_at DESC
       LIMIT 3`,
      [studentId]
    )

    let prediction: {
      next_score: number
      next_correct_response_time_ms: number | null
      history_count: number
      method: string
    } | null = null

    if (recentPerformance.rowCount === 3) {
      const recentScores = recentPerformance.rows.map((row: any) => Number(row.score))
      const nextScore = Math.round((recentScores.reduce((sum: number, value: number) => sum + value, 0) / 3) * 100) / 100
      const recentTimes = recentPerformance.rows
        .map((row: any) => row.average_correct_response_time_ms)
        .filter((value: string | number | null) => value !== null)
        .map((value: string | number) => Number(value))
      const nextResponseTime = recentTimes.length === 3
        ? Math.round((recentTimes.reduce((sum: number, value: number) => sum + value, 0) / 3) * 100) / 100
        : null

      await client.query(
        `UPDATE public.ocean_explorer_performance_sessions
         SET predicted_next_score = $1,
             predicted_next_response_time_ms = $2,
             prediction_history_count = 3,
             prediction_method = 'recent_3_session_average'
         WHERE session_id = $3`,
        [nextScore, nextResponseTime, performanceSessionId]
      )

      prediction = {
        next_score: nextScore,
        next_correct_response_time_ms: nextResponseTime,
        history_count: 3,
        method: 'recent_3_session_average',
      }
    }

    const normalizedScore = Math.min(1, Math.max(0, score / MAX_ROUNDS))

    const resultStatus = normalizedScore >= 0.7 ? 'Low Risk' : 'High Risk'

    const testResult = await client.query(
      `INSERT INTO screening_test (student_id, disability_type, ai_score, result_status)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [studentId, 'Dyslexia', normalizedScore, resultStatus]
    )

    let savedSessionId: number | null = null
    const sessionsTableExists = await doesTableExist(client, 'ocean_explorer_sessions')

    if (sessionsTableExists && onboardingSessionId) {
      const updatedSession = await client.query(
        `UPDATE ocean_explorer_sessions
         SET score = $1,
             completed_at = CURRENT_TIMESTAMP,
             player_name = COALESCE($2, player_name),
             player_age = COALESCE($3, player_age),
             sea_buddy = COALESCE($4, sea_buddy)
         WHERE id = $5
         RETURNING id`,
        [score, playerName, playerAge, seaBuddy, onboardingSessionId]
      )

      if (updatedSession.rows.length > 0) {
        savedSessionId = updatedSession.rows[0].id
      }
    }

    if (sessionsTableExists && !savedSessionId) {
      const gameSlug = await getOceanExplorerSlug(client)
      const createdSession = await client.query(
        `INSERT INTO ocean_explorer_sessions (game_slug, player_name, player_age, sea_buddy, score)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id`,
        [gameSlug, playerName, playerAge, seaBuddy, score]
      )
      savedSessionId = createdSession.rows[0].id
    }

    await client.query('COMMIT')

    return res.status(201).json({
      message: 'Assessment saved successfully',
      student_id: studentId,
      school_id: schoolId,
      performance_session_id: performanceSessionId,
      performance_recorded_at: performanceSession.rows[0].created_at,
      correct_answers: correctAnswers,
      average_correct_response_time_ms: averageCorrectResponseTimeMs,
      prediction,
      session_id: savedSessionId,
      test_id: testResult.rows[0].test_id,
      result_status: resultStatus,
      ai_score: normalizedScore,
    })
  } catch (error) {
    try {
      await client.query('ROLLBACK')
      console.log('Transaction rolled back due to error')
    } catch (rollbackErr) {
      console.error('ROLLBACK ERROR:', rollbackErr)
    }

    const err = error instanceof Error ? error : new Error(String(error))
    console.error('CRITICAL DATABASE ERROR:', err.message)
    console.error('Error stack:', err.stack)
    return res.status(500).json({
      error: 'Database error',
      details: err.message,
    })
  } finally {
    if (client) {
      client.release()
      console.log('Database connection released')
    }
  }
})

export default router
