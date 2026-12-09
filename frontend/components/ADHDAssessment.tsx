import React, { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { getApiUrl } from '../lib/api-url'
import PossibilityNote from './PossibilityNote'

type GameId = 'wack-a-alien' | 'go-wait' | 'galactic-guard'
type View = 'age' | 'games' | 'playing' | 'report'
type Trial =
  | { kind: 'target'; target: string; items: string[]; instruction: string }
  | { kind: 'signal'; cue: 'GO' | 'WAIT'; instruction: string }
  | { kind: 'defender'; threat: 'Meteor' | 'Alien'; chargeMs: number; greenAtMs: number; greenWindowMs: number; instruction: string }
type TrialResult = { correct: boolean; responseMs: number }
type GameResult = { correct: number; total: number; averageMs: number | null }

const games: Array<{ id: GameId; name: string; category: string; summary: string; icon: string; skill: string }> = [
  { id: 'wack-a-alien', name: 'Wack-a-Alien', category: 'Catch sneaky aliens', summary: 'Spot the alien as it pops up in a new space station hatch.', icon: '👽', skill: 'Quick reactions' },
  { id: 'go-wait', name: 'Wait for the Signal', category: 'Watch the launch light', summary: 'Tap the rocket on green. Tap the stop sign on red.', icon: '🚀', skill: 'Pause and choose' },
  { id: 'galactic-guard', name: 'Galactic Defender', category: 'Defend the outpost', summary: 'Wait for green and full power, then tap the moving alien or meteor.', icon: '🛡️', skill: 'Timing and focus' },
]

const trials: Record<GameId, Trial[]> = {
  'wack-a-alien': Array.from({ length: 30 }, (_, index) => {
    const alienPosition = (index * 7 + Math.floor(index / 3)) % 9
    return {
      kind: 'target' as const,
      target: '👽',
      items: Array.from({ length: 9 }, (_, position) => position === alienPosition ? '👽' : ''),
      instruction: 'Whack the sneaky alien before it vanishes!',
    }
  }),
  'go-wait': [
    { kind: 'signal', cue: 'GO', instruction: 'Green light? Tap the big rocket button to launch!' },
    { kind: 'signal', cue: 'WAIT', instruction: 'Red light? Tap the stop button to wait.' },
    { kind: 'signal', cue: 'WAIT', instruction: 'Still red! Tap STOP and keep your rocket safe.' },
    { kind: 'signal', cue: 'GO', instruction: 'The light is green! Tap LAUNCH!' },
    { kind: 'signal', cue: 'GO', instruction: 'Green means go! Help your rocket zoom!' },
    { kind: 'signal', cue: 'WAIT', instruction: 'Red means stop! Tap WAIT, captain.' },
  ],
  'galactic-guard': [
    { kind: 'defender', threat: 'Meteor', chargeMs: 1000, greenAtMs: 1300, greenWindowMs: 1900, instruction: 'Wait for green and a full power bar, then tap the meteor!' },
    { kind: 'defender', threat: 'Alien', chargeMs: 1150, greenAtMs: 1450, greenWindowMs: 1900, instruction: 'When the light is green and power is full, tap the alien!' },
    { kind: 'defender', threat: 'Meteor', chargeMs: 950, greenAtMs: 1250, greenWindowMs: 2000, instruction: 'Watch the two lights. Tap when both are ready!' },
    { kind: 'defender', threat: 'Alien', chargeMs: 1250, greenAtMs: 1550, greenWindowMs: 1900, instruction: 'Your laser is charging. Tap the alien when it turns green!' },
    { kind: 'defender', threat: 'Meteor', chargeMs: 1100, greenAtMs: 1400, greenWindowMs: 2000, instruction: 'Wait for full power and green, then tap the meteor!' },
    { kind: 'defender', threat: 'Alien', chargeMs: 1300, greenAtMs: 1600, greenWindowMs: 1900, instruction: 'The alien is coming! Tap when the green light is on.' },
    { kind: 'defender', threat: 'Meteor', chargeMs: 950, greenAtMs: 1250, greenWindowMs: 2000, instruction: 'Green light + full power = tap the meteor!' },
    { kind: 'defender', threat: 'Alien', chargeMs: 1200, greenAtMs: 1500, greenWindowMs: 1900, instruction: 'Wait for both green and full power. You can do it!' },
    { kind: 'defender', threat: 'Meteor', chargeMs: 1000, greenAtMs: 1300, greenWindowMs: 2000, instruction: 'Let the power bar fill, then tap the meteor!' },
    { kind: 'defender', threat: 'Alien', chargeMs: 1250, greenAtMs: 1550, greenWindowMs: 1900, instruction: 'Watch for green. Tap the alien while it is glowing!' },
    { kind: 'defender', threat: 'Meteor', chargeMs: 950, greenAtMs: 1250, greenWindowMs: 2000, instruction: 'Final meteor! Wait for green and full power.' },
    { kind: 'defender', threat: 'Alien', chargeMs: 1100, greenAtMs: 1400, greenWindowMs: 2100, instruction: 'One last alien! Tap it when both signals are ready!' },
  ],
}

function summarize(results: TrialResult[]): GameResult {
  const correctResults = results.filter((result) => result.correct)
  const averageMs = correctResults.length
    ? Math.round(correctResults.reduce((total, result) => total + result.responseMs, 0) / correctResults.length)
    : null
  return { correct: correctResults.length, total: results.length, averageMs }
}

function formatResponseTime(time: number | null) {
  return time === null ? '—' : `${(time / 1000).toFixed(1)} sec`
}

export default function ADHDAssessment() {
  const [view, setView] = useState<View>('age')
  const [age, setAge] = useState('')
  const [ageError, setAgeError] = useState('')
  const [guardianName, setGuardianName] = useState('')
  const [guardianEmail, setGuardianEmail] = useState('')
  const [guardianPhone, setGuardianPhone] = useState('')
  const [guardianConsent, setGuardianConsent] = useState(false)
  const [savingReport, setSavingReport] = useState(false)
  const [reportMessage, setReportMessage] = useState('')
  const [aiInsightConsent, setAiInsightConsent] = useState(false)
  const [aiInsightLoading, setAiInsightLoading] = useState(false)
  const [aiInsightError, setAiInsightError] = useState('')
  const [aiInsight, setAiInsight] = useState<{ observations: string[]; practice_ideas: string[] } | null>(null)
  const [activeGame, setActiveGame] = useState<GameId | null>(null)
  const [round, setRound] = useState(0)
  const [answerCorrect, setAnswerCorrect] = useState<boolean | null>(null)
  const [gameAnswers, setGameAnswers] = useState<TrialResult[]>([])
  const [results, setResults] = useState<Partial<Record<GameId, GameResult>>>({})
  const [gameClock, setGameClock] = useState(0)
  const roundStartedAt = useRef(0)

  const activeTrial = activeGame ? trials[activeGame][round] : null
  const defenderElapsedMs = activeTrial?.kind === 'defender' ? Math.max(0, gameClock - roundStartedAt.current) : 0
  const defenderEnergy = activeTrial?.kind === 'defender' ? Math.min(100, Math.round((defenderElapsedMs / activeTrial.chargeMs) * 100)) : 0
  const defenderSignalReady = activeTrial?.kind === 'defender' ? defenderElapsedMs >= activeTrial.greenAtMs && defenderElapsedMs <= activeTrial.greenAtMs + activeTrial.greenWindowMs : false
  const defenderCanFire = defenderSignalReady && defenderEnergy === 100
  const activeGameInfo = games.find((game) => game.id === activeGame) ?? null
  const totalCorrect = Object.values(results).reduce((sum, result) => sum + (result?.correct ?? 0), 0)
  const totalTrials = Object.values(results).reduce((sum, result) => sum + (result?.total ?? 0), 0)

  useEffect(() => {
    if (view === 'playing') roundStartedAt.current = Date.now()
  }, [view, activeGame, round])

  useEffect(() => {
    if (view !== 'playing' || activeGame !== 'galactic-guard' || answerCorrect !== null) return
    const interval = window.setInterval(() => setGameClock(Date.now()), 70)
    return () => window.clearInterval(interval)
  }, [view, activeGame, answerCorrect, round])

  useEffect(() => {
    if (view !== 'playing' || answerCorrect !== null || !activeTrial) return
    let timeout: number
    if (activeGame === 'wack-a-alien') {
      timeout = window.setTimeout(() => {
        setAnswerCorrect(false)
        setGameAnswers((current) => [...current, { correct: false, responseMs: 950 }])
      }, 950)
    } else if (activeTrial.kind === 'defender') {
      const missAt = activeTrial.greenAtMs + activeTrial.greenWindowMs + 350
      timeout = window.setTimeout(() => {
        setAnswerCorrect(false)
        setGameAnswers((current) => [...current, { correct: false, responseMs: missAt }])
      }, missAt)
    } else return
    return () => window.clearTimeout(timeout)
  }, [view, activeGame, activeTrial, answerCorrect, round])

  const begin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsedAge = Number(age)
    if (!Number.isInteger(parsedAge) || parsedAge < 4 || parsedAge > 17) {
      setAgeError('Enter an age from 4 to 17 to continue.')
      return
    }
    if (!guardianName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guardianEmail.trim()) || guardianPhone.replace(/\D/g, '').length < 7 || !guardianConsent) {
      setAgeError('A parent or guardian must enter contact details and consent before the session begins.')
      return
    }
    setAgeError('')
    setView('games')
  }

  const saveSessionReport = async () => {
    if (!guardianConsent || !Object.keys(results).length || savingReport) return
    setSavingReport(true)
    setReportMessage('')
    try {
      const response = await fetch(`${getApiUrl()}/adhd/reports`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          age_years: Number(age),
          activity_results: results,
          guardian_name: guardianName.trim(),
          guardian_email: guardianEmail.trim(),
          guardian_phone: guardianPhone.trim(),
          guardian_consent: guardianConsent,
        }),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'Could not save this activity report')
      setReportMessage('Your activity report and parent or guardian contact details were saved.')
      setGuardianName('')
      setGuardianEmail('')
      setGuardianPhone('')
      setGuardianConsent(false)
    } catch (error) {
      setReportMessage(error instanceof Error ? error.message : 'Could not save this activity report.')
    } finally {
      setSavingReport(false)
    }
  }

  const summarizeSessionWithGemini = async () => {
    if (!aiInsightConsent || !Object.keys(results).length || aiInsightLoading) return
    setAiInsightLoading(true)
    setAiInsightError('')
    setAiInsight(null)
    try {
      const response = await fetch(`${getApiUrl()}/adhd/insights`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ activity_results: results, guardian_ai_consent: aiInsightConsent }),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error || 'Could not summarize this session')
      setAiInsight(payload)
    } catch (error) {
      setAiInsightError(error instanceof Error ? error.message : 'Could not summarize this session')
    } finally {
      setAiInsightLoading(false)
    }
  }

  const startGame = (id: GameId) => {
    setActiveGame(id)
    setRound(0)
    setGameAnswers([])
    setAnswerCorrect(null)
    setView('playing')
  }

  const answer = (choice: string | number) => {
    if (!activeTrial || answerCorrect !== null) return
    let correct = false
    if (activeTrial.kind === 'target') {
      correct = activeTrial.items[Number(choice)] === activeTrial.target
    } else if (activeTrial.kind === 'signal') {
      correct = activeTrial.cue === choice
    } else {
      const elapsed = Date.now() - roundStartedAt.current
      correct = choice === 'defend' && elapsed >= activeTrial.chargeMs && elapsed >= activeTrial.greenAtMs && elapsed <= activeTrial.greenAtMs + activeTrial.greenWindowMs
    }
    const result = { correct, responseMs: Math.max(0, Date.now() - roundStartedAt.current) }
    setAnswerCorrect(correct)
    setGameAnswers((current) => [...current, result])
  }

  const advance = useCallback(() => {
    if (!activeGame || answerCorrect === null) return
    const isLastRound = round === trials[activeGame].length - 1
    if (!isLastRound) {
      setRound((current) => current + 1)
      setAnswerCorrect(null)
      return
    }

    const gameResult = summarize(gameAnswers)
    const updatedResults = { ...results, [activeGame]: gameResult }
    setResults(updatedResults)
    setActiveGame(null)
    setAnswerCorrect(null)
    setView(games.every((game) => updatedResults[game.id]) ? 'report' : 'games')
  }, [activeGame, answerCorrect, gameAnswers, results, round])

  useEffect(() => {
    if (view !== 'playing' || answerCorrect === null) return
    const delay = activeGame === 'wack-a-alien' ? 420 : activeGame === 'galactic-guard' ? 650 : 1200
    const timeout = window.setTimeout(advance, delay)
    return () => window.clearTimeout(timeout)
  }, [advance, answerCorrect, view, activeGame])

  return (
    <section className="adhd-assessment bg-cream-50 py-12 md:py-20" aria-labelledby="adhd-title">
      <div className="container-wide">
        <div className="adhd-shell mx-auto max-w-5xl">
          <header className="adhd-header">
            <div>
              <p className="adhd-eyebrow">Attention &amp; response · playful practice</p>
              <h1 id="adhd-title">ADHD Assessment</h1>
                <p className="adhd-intro">Join a tiny space crew for three arcade missions: catch sneaky aliens, wait for launch, and defend your station.</p>
            </div>
            <aside className="adhd-family-note">
              <span>For families</span>
              <p>These activities are for learning and conversation. They do not diagnose ADHD or replace an assessment by a qualified professional.</p>
            </aside>
          </header>

          <div className="adhd-step-indicator" aria-label={`Assessment step: ${view}`}>
            <span className={view === 'age' ? 'is-current' : 'is-complete'}>01 <b>Your age</b></span>
            <i aria-hidden="true" />
            <span className={view === 'games' || view === 'playing' ? 'is-current' : view === 'report' ? 'is-complete' : ''}>02 <b>Activities</b></span>
            <i aria-hidden="true" />
            <span className={view === 'report' ? 'is-current' : ''}>03 <b>Session notes</b></span>
          </div>

          {view === 'age' && (
            <form className="adhd-content adhd-age-card" onSubmit={begin}>
              <div className="adhd-card-icon" aria-hidden="true">🧑‍🚀</div>
              <div>
                <p className="adhd-kicker">Your space crew is ready</p>
                <h2>Pick your launch age</h2>
                <p className="adhd-supporting">Your age and game results are saved only when a parent or guardian submits the report.</p>
                <label className="adhd-label" htmlFor="adhd-age">Age (4–17)</label>
                <div className="adhd-age-row">
                  <input
                    id="adhd-age"
                    type="number"
                    inputMode="numeric"
                    min={4}
                    max={17}
                    step={1}
                    value={age}
                    onChange={(event) => setAge(event.target.value)}
                    placeholder="Enter age"
                    aria-describedby={ageError ? 'adhd-age-error' : undefined}
                    aria-invalid={Boolean(ageError)}
                  />
                  <button type="submit" className="adhd-primary-button">Start assessment <span aria-hidden="true">→</span></button>
                </div>
                <div className="adhd-parent-contact">
                  <label className="adhd-label" htmlFor="adhd-guardian-name">Parent or guardian name</label>
                  <input id="adhd-guardian-name" required maxLength={120} value={guardianName} onChange={(event) => setGuardianName(event.target.value)} />
                  <label className="adhd-label" htmlFor="adhd-guardian-email">Parent or guardian email</label>
                  <input id="adhd-guardian-email" required type="email" maxLength={254} value={guardianEmail} onChange={(event) => setGuardianEmail(event.target.value)} />
                  <label className="adhd-label" htmlFor="adhd-guardian-phone">Parent or guardian phone</label>
                  <input id="adhd-guardian-phone" required type="tel" maxLength={40} value={guardianPhone} onChange={(event) => setGuardianPhone(event.target.value)} />
                  <label className="adhd-consent-label"><input type="checkbox" checked={guardianConsent} onChange={(event) => setGuardianConsent(event.target.checked)} /><span>I am the parent or guardian and consent to saving these details and the child’s activity report so Nexora can contact me about it. Existing records will remain unchanged.</span></label>
                </div>
                {ageError && <p id="adhd-age-error" className="adhd-error" role="alert">{ageError}</p>}
              </div>
            </form>
          )}

          {view === 'games' && (
            <div className="adhd-content">
              <div className="adhd-section-heading">
                <div>
                  <p className="adhd-kicker">Cadet {age} · choose your mission</p>
                  <h2>Where shall we explore?</h2>
                  <p className="adhd-supporting">Pick any mission and jump into the action. Every round moves along automatically.</p>
                </div>
                {Object.keys(results).length > 0 && (
                  <button type="button" className="adhd-secondary-button" onClick={() => setView('report')}>View session notes →</button>
                )}
              </div>
              <div className="adhd-game-grid">
                {games.map((game, index) => {
                  const result = results[game.id]
                  return (
                    <article className="adhd-game-card" key={game.id}>
                      <div className="adhd-game-card-top">
                        <span className="adhd-game-icon" aria-hidden="true">{game.icon}</span>
                        <span className="adhd-card-number">0{index + 1}</span>
                      </div>
                      <p className="adhd-game-category">{game.category}</p>
                      <h3>{game.name}</h3>
                      <p className="adhd-game-summary">{game.summary}</p>
                      <div className="adhd-game-card-bottom">
                        <span>{game.skill}</span>
                        {result && <span className="adhd-complete-label">⭐ {result.correct}/{result.total}</span>}
                      </div>
                      <button type="button" className="adhd-text-button" onClick={() => startGame(game.id)}>
                        {result ? 'Play again' : 'Start activity'} <span aria-hidden="true">→</span>
                      </button>
                    </article>
                  )
                })}
              </div>
            </div>
          )}

          {view === 'playing' && activeTrial && activeGameInfo && (
            <div className="adhd-content adhd-playing-card" aria-live="polite">
              <div className="adhd-playing-top">
                <div>
                  <p className="adhd-kicker">Activity {games.findIndex((game) => game.id === activeGame) + 1} of 3</p>
                  <h2>{activeGameInfo.name}</h2>
                </div>
                <div className="adhd-game-stats">
                  <span className="adhd-round-count">Round {round + 1} of {trials[activeGameInfo.id].length}</span>
                  <span className="adhd-stars-count" aria-label={`${gameAnswers.filter((result) => result.correct).length} stars earned`}>⭐ {gameAnswers.filter((result) => result.correct).length}</span>
                </div>
              </div>
              <div className="adhd-progress-track" role="progressbar" aria-label="Activity progress" aria-valuemin={0} aria-valuemax={trials[activeGameInfo.id].length} aria-valuenow={round + (answerCorrect === null ? 0 : 1)}>
                <span style={{ width: `${((round + (answerCorrect === null ? 0 : 1)) / trials[activeGameInfo.id].length) * 100}%` }} />
              </div>
              <div className="adhd-prompt-panel">
                <div className="adhd-prompt-heading">
                  <span className="adhd-guide-avatar" aria-hidden="true">🧑‍🚀</span>
                  <div><span className="adhd-guide-name">Luna says</span><p>{activeTrial.instruction}</p></div>
                </div>
                {activeTrial.kind === 'target' && (
                  <div className="adhd-target-grid" aria-label="Space object grid">
                    {activeTrial.items.map((item, index) => (
                      <button type="button" key={`${round}-${index}`} aria-label={item ? `Whack alien in hatch ${index + 1}` : `Empty hatch ${index + 1}`} disabled={answerCorrect !== null} className={`adhd-target-button ${item === activeTrial.target ? 'is-target' : ''}`} onClick={() => answer(index)}>
                        {item}
                      </button>
                    ))}
                  </div>
                )}
                {activeTrial.kind === 'signal' && (
                  <div className="adhd-signal-board">
                    <div className="adhd-launch-scene">
                      <span className="adhd-launch-rocket" aria-hidden="true">🚀</span>
                      <div className={`adhd-signal-light ${activeTrial.cue === 'GO' ? 'is-go' : 'is-wait'}`}><span>{activeTrial.cue === 'GO' ? '🟢 GO!' : '🔴 WAIT'}</span></div>
                      <span className="adhd-launch-clouds" aria-hidden="true">☁️　☁️</span>
                    </div>
                    <div className="adhd-choice-row">
                      <button type="button" className="adhd-signal-control is-launch" disabled={answerCorrect !== null} onClick={() => answer('GO')}><span aria-hidden="true">🚀</span><b>LAUNCH!</b><small>Tap for green</small></button>
                      <button type="button" className="adhd-signal-control is-wait" disabled={answerCorrect !== null} onClick={() => answer('WAIT')}><span aria-hidden="true">🛑</span><b>WAIT!</b><small>Tap for red</small></button>
                    </div>
                  </div>
                )}
                {activeTrial.kind === 'defender' && (
                  <div className="adhd-defender-board">
                    <div className="adhd-defender-signals">
                      <div className={`adhd-signal-status adhd-kid-signal ${defenderSignalReady ? 'is-ready' : ''}`}><span className="adhd-status-icon" aria-hidden="true">🚦</span><span>LIGHT</span><b>{defenderSignalReady ? 'GREEN!' : 'WAIT'}</b></div>
                      <div className={`adhd-signal-status adhd-energy-status adhd-kid-signal ${defenderEnergy === 100 ? 'is-ready' : ''}`}><span className="adhd-status-icon" aria-hidden="true">⚡</span><span>POWER</span><b>{defenderEnergy === 100 ? 'FULL!' : 'FILLING'}</b><span className="adhd-energy-meter" role="progressbar" aria-label="Power bar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={defenderEnergy}><span style={{ width: `${defenderEnergy}%` }} /></span></div>
                    </div>
                    <div className={`adhd-guard-scene ${defenderCanFire ? 'is-ready' : ''}`}>
                      <span className="adhd-station" aria-hidden="true">🛸</span>
                      <button type="button" disabled={answerCorrect !== null} aria-label={`Tap moving ${activeTrial.threat.toLowerCase()} when the signal is green and energy is full`} onClick={() => answer('defend')} className={`adhd-threat ${activeTrial.threat === 'Meteor' ? 'is-meteor' : 'is-alien'} ${defenderCanFire ? 'is-ready' : ''}`}>
                        <span className="adhd-threat-icon" aria-hidden="true">{activeTrial.threat === 'Meteor' ? '☄️' : '👾'}</span>
                        <span>{defenderCanFire ? 'TAP TO BLAST!' : `${activeTrial.threat} incoming!`}</span>
                      </button>
                    </div>
                    <p className="adhd-guard-hint"><span aria-hidden="true">👀</span> Wait for <b>GREEN</b> + <b>FULL POWER</b>, then tap the big {activeTrial.threat.toLowerCase()}!</p>
                  </div>
                )}
                {answerCorrect !== null && (
                  <div className={`adhd-feedback ${answerCorrect ? 'is-correct' : 'is-try-again'}`} role="status">
                    <span>{answerCorrect
                      ? round + 1 === trials[activeGameInfo.id].length ? '✨ Mission complete! You did it!' : activeGame === 'galactic-guard' ? '💥 Direct hit! Keep that combo going!' : activeGame === 'wack-a-alien' ? '👽 Got one! Next alien!' : '✨ Brilliant! You spotted it!'
                      : round + 1 === trials[activeGameInfo.id].length ? '🌱 Nice trying, cadet! Mission complete!' : '🌱 Nice try! Here comes the next one!'}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {view === 'report' && (
            <div className="adhd-content adhd-report-card">
              <p className="adhd-kicker">Mission complete · Cadet {age}</p>
              <h2>Look at your space badges!</h2>
              <p className="adhd-report-lead">Your crew earned {totalCorrect} of {totalTrials} stars across the missions you played.</p>
              <div className="adhd-results-list">
                {games.map((game) => {
                  const result = results[game.id]
                  if (!result) return null
                  return (
                    <div className="adhd-result-row" key={game.id}>
                      <span className="adhd-result-icon" aria-hidden="true">{game.icon}</span>
                      <div className="adhd-result-name"><strong>{game.name}</strong><span>{game.skill}</span></div>
                      <strong className="adhd-result-score">{result.correct}/{result.total}</strong>
                      <span className="adhd-result-time">Avg. response {formatResponseTime(result.averageMs)}</span>
                    </div>
                  )
                })}
              </div>
              <div className="adhd-report-note mt-5">
                <strong>Optional Gemini activity summary</strong>
                <p>Gemini receives only game scores and response times, not the child’s name, age, or parent contact details. It describes this session and does not assess ADHD.</p>
                <label className="adhd-consent-label mt-3"><input type="checkbox" checked={aiInsightConsent} onChange={(event) => setAiInsightConsent(event.target.checked)} /><span>I am the parent or guardian and consent to sending these game metrics to Gemini for a practice summary.</span></label>
                <button type="button" className="adhd-secondary-button mt-3" disabled={!aiInsightConsent || aiInsightLoading} onClick={summarizeSessionWithGemini}>{aiInsightLoading ? 'Preparing summary…' : 'Summarize game activity'}</button>
                {aiInsightError && <p className="mt-3 text-sm" role="alert">{aiInsightError}</p>}
                {aiInsight && <div className="mt-4 border-t border-sage-300 pt-3 text-sm leading-relaxed"><p className="font-semibold">What happened in this session</p><ul className="mt-2 list-disc space-y-1 pl-5">{aiInsight.observations.map((item, index) => <li key={`adhd-observation-${index}`}>{item}</li>)}</ul><p className="mt-3 font-semibold">Practice ideas</p><ul className="mt-2 list-disc space-y-1 pl-5">{aiInsight.practice_ideas.map((item, index) => <li key={`adhd-practice-${index}`}>{item}</li>)}</ul></div>}
              </div>
              <PossibilityNote condition="ADHD" className="mt-5" />
              <aside className="adhd-report-note">
                <strong>For families</strong>
                <p>These notes describe this game session only. They do not determine whether a learner has ADHD. For concerns about attention or learning, talk with a qualified professional.</p>
              </aside>
              <div className="adhd-report-actions">
                <button type="button" className="adhd-primary-button" disabled={savingReport || !guardianConsent} onClick={saveSessionReport}>{savingReport ? 'Saving report…' : 'Save activity report'}</button>
                <button type="button" className="adhd-primary-button" onClick={() => { setResults({}); setView('games') }}>Play again <span aria-hidden="true">↻</span></button>
                <button type="button" className="adhd-secondary-button" onClick={() => { setResults({}); setView('age'); setAge('') }}>Start a new session</button>
              </div>
              {reportMessage && <p className="adhd-report-message" role="status">{reportMessage}</p>}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
