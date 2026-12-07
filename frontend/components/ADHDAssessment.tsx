import React, { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'

type GameId = 'star-scan' | 'go-wait' | 'galactic-guard'
type View = 'age' | 'games' | 'playing' | 'report'
type Trial =
  | { kind: 'target'; target: string; items: string[]; instruction: string }
  | { kind: 'signal'; cue: 'GO' | 'WAIT'; instruction: string }
  | { kind: 'defender'; threat: 'Meteor' | 'Alien'; signal: boolean; energyFull: boolean; instruction: string }
type TrialResult = { correct: boolean; responseMs: number }
type GameResult = { correct: number; total: number; averageMs: number | null }

const games: Array<{ id: GameId; name: string; category: string; summary: string; icon: string; skill: string }> = [
  { id: 'star-scan', name: 'Star Scan', category: 'Notice the target', summary: 'Find the star in a small field of space objects.', icon: '✦', skill: 'Visual attention' },
  { id: 'go-wait', name: 'Go or Wait?', category: 'Pause before acting', summary: 'Choose when to launch and when to hold.', icon: '↗', skill: 'Response control' },
  { id: 'galactic-guard', name: 'Galactic Guard', category: 'Watch two signals', summary: 'Defend only when the signal and energy are both ready.', icon: '◉', skill: 'Attention switching' },
]

const trials: Record<GameId, Trial[]> = {
  'star-scan': [
    { kind: 'target', target: '✦', items: ['☾', '✦', '◌', '☄', '☾', '◌', '☄', '☾', '◌'], instruction: 'Tap the star. Leave the other space objects alone.' },
    { kind: 'target', target: '✦', items: ['◌', '☄', '☾', '☾', '◌', '☄', '✦', '◌', '☾'], instruction: 'Find the star in the grid.' },
    { kind: 'target', target: '✦', items: ['☄', '◌', '☾', '◌', '☾', '✦', '☄', '◌', '☾'], instruction: 'Take a moment, then tap the star.' },
    { kind: 'target', target: '✦', items: ['☾', '◌', '☄', '✦', '☾', '◌', '☄', '☾', '◌'], instruction: 'Tap the star, not the moons or comets.' },
    { kind: 'target', target: '✦', items: ['◌', '☾', '◌', '☄', '☾', '◌', '☾', '☄', '✦'], instruction: 'Look across the whole grid for the star.' },
    { kind: 'target', target: '✦', items: ['☾', '☄', '◌', '☾', '✦', '◌', '☾', '☄', '◌'], instruction: 'One last scan: tap the star.' },
  ],
  'go-wait': [
    { kind: 'signal', cue: 'GO', instruction: 'The signal is green. Choose Launch.' },
    { kind: 'signal', cue: 'WAIT', instruction: 'The signal is red. Choose Wait.' },
    { kind: 'signal', cue: 'WAIT', instruction: 'Pause here. The signal is still red.' },
    { kind: 'signal', cue: 'GO', instruction: 'Green signal. It is your turn to launch.' },
    { kind: 'signal', cue: 'GO', instruction: 'Green again. Choose Launch.' },
    { kind: 'signal', cue: 'WAIT', instruction: 'Red signal. Hold and choose Wait.' },
  ],
  'galactic-guard': [
    { kind: 'defender', threat: 'Meteor', signal: true, energyFull: true, instruction: 'The green signal is on and your shield is full.' },
    { kind: 'defender', threat: 'Alien', signal: true, energyFull: false, instruction: 'The signal is on, but your shield is recharging.' },
    { kind: 'defender', threat: 'Meteor', signal: false, energyFull: true, instruction: 'Your shield is full, but the signal is off.' },
    { kind: 'defender', threat: 'Alien', signal: true, energyFull: true, instruction: 'Both signals are ready. Check the target.' },
    { kind: 'defender', threat: 'Meteor', signal: false, energyFull: false, instruction: 'The signal is off and your shield is charging.' },
    { kind: 'defender', threat: 'Alien', signal: true, energyFull: false, instruction: 'Wait for your shield to finish recharging.' },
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
  const [activeGame, setActiveGame] = useState<GameId | null>(null)
  const [round, setRound] = useState(0)
  const [answerCorrect, setAnswerCorrect] = useState<boolean | null>(null)
  const [gameAnswers, setGameAnswers] = useState<TrialResult[]>([])
  const [results, setResults] = useState<Partial<Record<GameId, GameResult>>>({})
  const roundStartedAt = useRef(0)

  const activeTrial = activeGame ? trials[activeGame][round] : null
  const activeGameInfo = games.find((game) => game.id === activeGame) ?? null
  const totalCorrect = Object.values(results).reduce((sum, result) => sum + (result?.correct ?? 0), 0)
  const totalTrials = Object.values(results).reduce((sum, result) => sum + (result?.total ?? 0), 0)

  useEffect(() => {
    if (view === 'playing') roundStartedAt.current = Date.now()
  }, [view, activeGame, round])

  const begin = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const parsedAge = Number(age)
    if (!Number.isInteger(parsedAge) || parsedAge < 4 || parsedAge > 17) {
      setAgeError('Enter an age from 4 to 17 to continue.')
      return
    }
    setAgeError('')
    setView('games')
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
      correct = (activeTrial.signal && activeTrial.energyFull) === (choice === 'defend')
    }
    const result = { correct, responseMs: Math.max(0, Date.now() - roundStartedAt.current) }
    setAnswerCorrect(correct)
    setGameAnswers((current) => [...current, result])
  }

  const advance = () => {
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
  }

  return (
    <section className="adhd-assessment bg-cream-50 py-12 md:py-20" aria-labelledby="adhd-title">
      <div className="container-wide">
        <div className="adhd-shell mx-auto max-w-5xl">
          <header className="adhd-header">
            <div>
              <p className="adhd-eyebrow">Attention &amp; response · playful practice</p>
              <h1 id="adhd-title">ADHD Assessment</h1>
              <p className="adhd-intro">Try three short space-themed activities that explore attention, pausing, and responding to cues.</p>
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
              <div className="adhd-card-icon" aria-hidden="true">✦</div>
              <div>
                <p className="adhd-kicker">A small first step</p>
                <h2>Let’s begin with your age</h2>
                <p className="adhd-supporting">We use this to introduce the activities. Your age stays in this session and isn’t saved.</p>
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
                {ageError && <p id="adhd-age-error" className="adhd-error" role="alert">{ageError}</p>}
              </div>
            </form>
          )}

          {view === 'games' && (
            <div className="adhd-content">
              <div className="adhd-section-heading">
                <div>
                  <p className="adhd-kicker">Ages {age} · choose your pace</p>
                  <h2>Pick an activity</h2>
                  <p className="adhd-supporting">Each game takes about a minute. You can play them in any order.</p>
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
                        {result && <span className="adhd-complete-label">{result.correct}/{result.total} complete</span>}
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
                <span className="adhd-round-count">Round {round + 1} of {trials[activeGameInfo.id].length}</span>
              </div>
              <div className="adhd-progress-track" role="progressbar" aria-label="Activity progress" aria-valuemin={0} aria-valuemax={trials[activeGameInfo.id].length} aria-valuenow={round + (answerCorrect === null ? 0 : 1)}>
                <span style={{ width: `${((round + (answerCorrect === null ? 0 : 1)) / trials[activeGameInfo.id].length) * 100}%` }} />
              </div>
              <div className="adhd-prompt-panel">
                <p>{activeTrial.instruction}</p>
                {activeTrial.kind === 'target' && (
                  <div className="adhd-target-grid" aria-label="Space object grid">
                    {activeTrial.items.map((item, index) => (
                      <button type="button" key={`${round}-${index}`} aria-label={`Space object ${index + 1}`} disabled={answerCorrect !== null} className={`adhd-target-button ${answerCorrect !== null && item === activeTrial.target ? 'is-target' : ''}`} onClick={() => answer(index)}>
                        {item}
                      </button>
                    ))}
                  </div>
                )}
                {activeTrial.kind === 'signal' && (
                  <div className="adhd-signal-board">
                    <div className={`adhd-signal-light ${activeTrial.cue === 'GO' ? 'is-go' : 'is-wait'}`}><span>{activeTrial.cue}</span></div>
                    <div className="adhd-choice-row">
                      <button type="button" disabled={answerCorrect !== null} onClick={() => answer('GO')}>Launch</button>
                      <button type="button" disabled={answerCorrect !== null} onClick={() => answer('WAIT')}>Wait</button>
                    </div>
                  </div>
                )}
                {activeTrial.kind === 'defender' && (
                  <div className="adhd-defender-board">
                    <div className="adhd-defender-signals">
                      <div className="adhd-signal-status"><span className={`adhd-status-dot ${activeTrial.signal ? 'is-ready' : ''}`} />Green signal <b>{activeTrial.signal ? 'Ready' : 'Off'}</b></div>
                      <div className="adhd-signal-status"><span className={`adhd-status-dot ${activeTrial.energyFull ? 'is-ready' : ''}`} />Shield energy <b>{activeTrial.energyFull ? 'Full' : 'Charging'}</b></div>
                    </div>
                    <div className="adhd-threat">{activeTrial.threat === 'Meteor' ? '☄' : '✦'}<span>{activeTrial.threat} approaching</span></div>
                    <div className="adhd-choice-row">
                      <button type="button" disabled={answerCorrect !== null} onClick={() => answer('defend')}>Defend</button>
                      <button type="button" disabled={answerCorrect !== null} onClick={() => answer('hold')}>Hold</button>
                    </div>
                  </div>
                )}
                {answerCorrect !== null && (
                  <div className={`adhd-feedback ${answerCorrect ? 'is-correct' : 'is-try-again'}`} role="status">
                    <span>{answerCorrect ? 'Good noticing.' : 'That one was tricky.'}</span>
                    <button type="button" onClick={advance}>{round + 1 === trials[activeGameInfo.id].length ? 'Finish activity' : 'Next round'} <span aria-hidden="true">→</span></button>
                  </div>
                )}
              </div>
            </div>
          )}

          {view === 'report' && (
            <div className="adhd-content adhd-report-card">
              <p className="adhd-kicker">Session complete · age {age}</p>
              <h2>Your activity notes</h2>
              <p className="adhd-report-lead">You got {totalCorrect} of {totalTrials} prompts right across the activities you played.</p>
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
              <aside className="adhd-report-note">
                <strong>For families</strong>
                <p>These notes describe this game session only. They do not determine whether a learner has ADHD. For concerns about attention or learning, talk with a qualified professional.</p>
              </aside>
              <div className="adhd-report-actions">
                <button type="button" className="adhd-primary-button" onClick={() => { setResults({}); setView('games') }}>Play again <span aria-hidden="true">↻</span></button>
                <button type="button" className="adhd-secondary-button" onClick={() => { setResults({}); setView('age'); setAge('') }}>Start a new session</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
