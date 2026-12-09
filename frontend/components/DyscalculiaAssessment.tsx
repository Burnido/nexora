import React, { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { getApiUrl } from '../lib/api-url'
import PossibilityNote from './PossibilityNote'

type AgeBand = '6-7' | '8-9' | '10-12' | 'all'
type QuestionKind = 'choice' | 'dots' | 'compare' | 'chat' | 'clock'

type Question = {
  prompt: string
  answer: string
  choices?: string[]
  kind?: QuestionKind
  visual?: string
  items?: string[]
  groups?: { label: string; items: string[] }[]
}

type Activity = {
  id: string
  title: string
  subtitle: string
  ages: string
  bands: AgeBand[]
  icon: string
  instruction: string
  questions: Question[]
  adaptiveQuestion?: { easier: Question; harder: Question }
}

type AISummary = { observations: string[]; practice_ideas: string[] }
type SavedReport = {
  report_id: string
  activity_results: Record<string, { correct: number; total: number }>
  correct_answers: number
  total_questions: number
  ai_summary: AISummary | null
  ai_summary_consent: boolean
  created_at: string
}

const learnerIdStorageKey = 'nexora-dyscalculia-learner-id'
const learnerTokenStorageKey = 'nexora-dyscalculia-access-token'

async function dyscalculiaRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers)
  if (!headers.has('Content-Type') && options.method !== 'GET' && options.method !== 'DELETE') {
    headers.set('Content-Type', 'application/json')
  }
  const response = await fetch(`${getApiUrl()}${path}`, { ...options, headers })
  const payload = response.status === 204 ? null : await response.json()
  if (!response.ok) {
    throw new Error(payload?.error || 'The report service could not complete that request.')
  }
  return payload as T
}

const activities: Activity[] = [
  {
    id: 'dot-counting',
    title: 'Quick Count Challenge',
    subtitle: 'Recognize small groups at a glance',
    ages: '6–7 years',
    bands: ['6-7'],
    icon: '🎈',
    instruction: 'Look at each group and choose how many objects you see.',
    questions: [
      { prompt: 'How many balloons do you see?', answer: '3', choices: ['2', '3', '4'], kind: 'dots', items: ['🎈', '🎈', '🎈'] },
      { prompt: 'How many stars are there?', answer: '5', choices: ['4', '5', '6'], kind: 'dots', items: ['⭐', '⭐', '⭐', '⭐', '⭐'] },
    ],
  },
  {
    id: 'number-comparison',
    title: 'Which Is More?',
    subtitle: 'Compare quantities and notice when groups match',
    ages: '8–9 years',
    bands: ['8-9'],
    icon: '🍎',
    instruction: 'Compare the groups, then choose the larger one or say they are equal.',
    questions: [
      { prompt: 'Which group has more?', answer: 'Apples', choices: ['Apples', 'Bananas', 'They are equal'], kind: 'compare', groups: [{ label: '🍎 Apples', items: ['🍎', '🍎', '🍎', '🍎', '🍎', '🍎', '🍎'] }, { label: '🍌 Bananas', items: ['🍌', '🍌', '🍌', '🍌'] }] },
      { prompt: 'How do these groups compare?', answer: 'They are equal', choices: ['Hearts', 'Stars', 'They are equal'], kind: 'compare', groups: [{ label: '💛 Hearts', items: ['💛', '💛', '💛', '💛'] }, { label: '⭐ Stars', items: ['⭐', '⭐', '⭐', '⭐'] }] },
    ],
  },
  {
    id: 'pattern-completion',
    title: 'Pattern Detective',
    subtitle: 'Find what comes next in a sequence',
    ages: '8–9 years',
    bands: ['8-9'],
    icon: '🔎',
    instruction: 'Look for the rule in each pattern and choose what comes next.',
    questions: [
      { prompt: 'Complete the pattern: 2, 4, 6, 8, __', answer: '10', choices: ['9', '10', '12'] },
      { prompt: 'Complete the pattern: 5, 10, 15, __', answer: '20', choices: ['18', '20', '25'] },
    ],
  },
  {
    id: 'symbol-confusion',
    title: 'Symbol Detective',
    subtitle: 'Connect familiar math symbols with their meanings',
    ages: '10–12 years',
    bands: ['10-12'],
    icon: '➕',
    instruction: 'Choose what each math symbol means.',
    questions: [
      { prompt: 'What does this symbol mean?', visual: '×', answer: 'Multiply', choices: ['Add', 'Multiply', 'Subtract'] },
      { prompt: 'What does this symbol mean?', visual: '−', answer: 'Subtract', choices: ['Subtract', 'Add', 'Multiply'] },
    ],
  },
  {
    id: 'place-value',
    title: 'Place Value Puzzle',
    subtitle: 'Explore how a digit’s position changes its value',
    ages: '9–11 years',
    bands: ['8-9', '10-12'],
    icon: '🔢',
    instruction: 'Find the value of the highlighted digit in each number.',
    questions: [
      { prompt: 'What is the value of 4 in this number?', visual: '3 4 7', answer: '40', choices: ['4', '40', '400'] },
      { prompt: 'What is the value of 5 in this number?', visual: '5 281', answer: '5,000', choices: ['5', '500', '5,000'] },
    ],
  },
  {
    id: 'word-problem',
    title: 'Math Story Time',
    subtitle: 'Use numbers to solve everyday situations',
    ages: '8–10 years',
    bands: ['8-9', '10-12'],
    icon: '🧮',
    instruction: 'Read each short story and choose an answer.',
    questions: [
      { prompt: 'Ravi has ₹10. He buys a pen for ₹6. How much money is left?', visual: '👦  💰  ✏️', answer: '₹4', choices: ['₹4', '₹6', '₹2'] },
      { prompt: 'Three pencils cost ₹4 each. What is the total cost?', visual: '✏️  ✏️  ✏️', answer: '₹12', choices: ['₹7', '₹12', '₹16'] },
    ],
  },
  {
    id: 'conversational',
    title: 'Math Chat Adventure',
    subtitle: 'Help friendly characters with everyday math',
    ages: '8–12 years',
    bands: ['8-9', '10-12'],
    icon: '💬',
    instruction: 'Type a number to help a character solve their question.',
    questions: [
      { prompt: 'Priya’s sweet shop sells laddoos for ₹5 and jalebis for ₹7. What do 2 laddoos and 1 jalebi cost?', answer: '17', kind: 'chat' },
    ],
    adaptiveQuestion: {
      easier: { prompt: 'Aarav has 2 marbles and gets 3 more. How many marbles does he have now?', answer: '5', kind: 'chat' },
      harder: { prompt: 'Mina buys 3 notebooks for ₹15 each and pays with ₹50. How much change should she get?', answer: '5', kind: 'chat' },
    },
  },
  {
    id: 'clock-reading',
    title: 'Clock Reading',
    subtitle: 'Read a clock and think about elapsed time',
    ages: '9–12 years',
    bands: ['10-12'],
    icon: '🕒',
    instruction: 'Read the clock, then try a short time question.',
    questions: [
      { prompt: 'What time is shown on the clock?', visual: '🕒  3:00', answer: '3:00', choices: ['3:00', '3:15', '12:15'], kind: 'clock' },
      { prompt: 'Thirty minutes after 3:00 is what time?', visual: '🕒  3:00  +  30 min', answer: '3:30', choices: ['3:15', '3:30', '4:00'], kind: 'clock' },
    ],
  },
]

const ageBandLabels: Record<AgeBand, string> = {
  all: 'All ages',
  '6-7': '6–7 years',
  '8-9': '8–9 years',
  '10-12': '10–12 years',
}

function questionCount(activity: Activity) {
  return activity.adaptiveQuestion ? 2 : activity.questions.length
}

function normalizeAnswer(value: string) {
  return value.toLocaleLowerCase().replace(/[₹,\s]/g, '').trim()
}

export default function DyscalculiaAssessment() {
  const [ageBand, setAgeBand] = useState<AgeBand>('all')
  const [view, setView] = useState<'activities' | 'playing' | 'report'>('activities')
  const [queue, setQueue] = useState<string[]>([])
  const [queueIndex, setQueueIndex] = useState(0)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [activeCorrect, setActiveCorrect] = useState(0)
  const [selectedAnswer, setSelectedAnswer] = useState('')
  const [answerCorrect, setAnswerCorrect] = useState<boolean | null>(null)
  const [typedAnswer, setTypedAnswer] = useState('')
  const [results, setResults] = useState<Record<string, { correct: number; total: number }>>({})
  const [savedReports, setSavedReports] = useState<SavedReport[]>([])
  const [guardianConsent, setGuardianConsent] = useState(false)
  const [guardianName, setGuardianName] = useState('')
  const [guardianEmail, setGuardianEmail] = useState('')
  const [guardianPhone, setGuardianPhone] = useState('')
  const [aiSummaryConsent, setAiSummaryConsent] = useState(false)
  const [savingReport, setSavingReport] = useState(false)
  const [reportMessage, setReportMessage] = useState('')

  useEffect(() => {
    const learnerId = sessionStorage.getItem(learnerIdStorageKey)
    const accessToken = sessionStorage.getItem(learnerTokenStorageKey)
    if (!learnerId || !accessToken) return

    let isCurrent = true
    void dyscalculiaRequest<{ reports: SavedReport[] }>(
      `/dyscalculia/learners/${encodeURIComponent(learnerId)}/reports`,
      { headers: { 'X-Learner-Access-Token': accessToken } }
    )
      .then((data) => {
        if (isCurrent) setSavedReports(data.reports)
      })
      .catch(() => {
        if (isCurrent) setReportMessage('Saved reports could not be loaded right now.')
      })

    return () => { isCurrent = false }
  }, [])

  const activeActivity = activities.find((activity) => activity.id === queue[queueIndex]) ?? null
  const question = activeActivity
    ? questionIndex === 1 && activeActivity.adaptiveQuestion
      ? activeCorrect > 0
        ? activeActivity.adaptiveQuestion.harder
        : activeActivity.adaptiveQuestion.easier
      : activeActivity.questions[questionIndex]
    : null
  const recommendedActivities = ageBand === 'all'
    ? activities
    : activities.filter((activity) => activity.bands.includes(ageBand))
  const reportRows = activities.filter((activity) => results[activity.id])
  const totalCorrect = reportRows.reduce((total, activity) => total + results[activity.id].correct, 0)
  const totalQuestions = reportRows.reduce((total, activity) => total + results[activity.id].total, 0)

  const resetQuestion = () => {
    setQuestionIndex(0)
    setActiveCorrect(0)
    setSelectedAnswer('')
    setAnswerCorrect(null)
    setTypedAnswer('')
  }

  const startAssessment = () => {
    setQueue(recommendedActivities.map((activity) => activity.id))
    setQueueIndex(0)
    setResults({})
    resetQuestion()
    setView('playing')
  }

  const startActivity = (activityId: string) => {
    setQueue([activityId])
    setQueueIndex(0)
    setResults({})
    resetQuestion()
    setView('playing')
  }

  const chooseAnswer = (value: string) => {
    if (!question || answerCorrect !== null) return
    const isCorrect = normalizeAnswer(value) === normalizeAnswer(question.answer)
    setSelectedAnswer(value)
    setTypedAnswer(value)
    setAnswerCorrect(isCorrect)
  }

  const advance = () => {
    if (!activeActivity || answerCorrect === null) return
    const correct = activeCorrect + (answerCorrect ? 1 : 0)
    const isLastQuestion = questionIndex >= questionCount(activeActivity) - 1

    if (!isLastQuestion) {
      setActiveCorrect(correct)
      setQuestionIndex(questionIndex + 1)
      setSelectedAnswer('')
      setAnswerCorrect(null)
      setTypedAnswer('')
      return
    }

    const updatedResults = {
      ...results,
      [activeActivity.id]: { correct, total: questionCount(activeActivity) },
    }
    setResults(updatedResults)

    if (queueIndex + 1 < queue.length) {
      setQueueIndex(queueIndex + 1)
      resetQuestion()
      return
    }

    setView('report')
  }

  const submitTypedAnswer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!typedAnswer.trim()) return
    chooseAnswer(typedAnswer)
  }

  const saveReport = async () => {
    if (!reportRows.length) {
      setReportMessage('Complete an activity before saving a report.')
      return
    }
    if (!guardianConsent) {
      setReportMessage('A parent or guardian must consent before this report is saved.')
      return
    }
    if (!guardianName.trim() || !guardianEmail.trim() || guardianPhone.replace(/\D/g, '').length < 7) {
      setReportMessage('Enter the parent or guardian’s name, email, and phone number before saving.')
      return
    }

    setSavingReport(true)
    setReportMessage('')
    try {
      let learnerId = sessionStorage.getItem(learnerIdStorageKey)
      let accessToken = sessionStorage.getItem(learnerTokenStorageKey)

      if (!learnerId || !accessToken) {
        const profile = await dyscalculiaRequest<{
          learner: { learner_id: string }
          access_token: string
        }>('/dyscalculia/learners', {
          method: 'POST',
          body: JSON.stringify({ age_band: ageBand, guardian_consent: true }),
        })
        learnerId = profile.learner.learner_id
        accessToken = profile.access_token
        sessionStorage.setItem(learnerIdStorageKey, learnerId)
        sessionStorage.setItem(learnerTokenStorageKey, accessToken)
      }

      const saved = await dyscalculiaRequest<{
        report: SavedReport
        ai_summary_unavailable: boolean
      }>(`/dyscalculia/learners/${encodeURIComponent(learnerId)}/reports`, {
        method: 'POST',
        headers: { 'X-Learner-Access-Token': accessToken },
        body: JSON.stringify({
          activity_results: results,
          ai_summary_consent: aiSummaryConsent,
          guardian_name: guardianName.trim(),
          guardian_email: guardianEmail.trim(),
          guardian_phone: guardianPhone.trim(),
          guardian_consent: guardianConsent,
        }),
      })
      setSavedReports((current) => [saved.report, ...current].slice(0, 50))
      setGuardianConsent(false)
      setAiSummaryConsent(false)
      setGuardianName('')
      setGuardianEmail('')
      setGuardianPhone('')
      setReportMessage(
        saved.ai_summary_unavailable
          ? 'Your report was saved. The AI summary is unavailable right now.'
          : aiSummaryConsent
            ? 'Your report and AI learning summary were saved.'
            : 'Your activity report was saved.'
      )
    } catch (error) {
      setReportMessage(error instanceof Error ? error.message : 'Could not save the report.')
    } finally {
      setSavingReport(false)
    }
  }

  const deleteSavedProfile = async () => {
    const learnerId = sessionStorage.getItem(learnerIdStorageKey)
    const accessToken = sessionStorage.getItem(learnerTokenStorageKey)
    if (!learnerId || !accessToken) return
    const confirmed = window.confirm('Permanently delete this private profile and all of its saved activity reports?')
    if (!confirmed) return

    setSavingReport(true)
    try {
      await dyscalculiaRequest<void>(`/dyscalculia/learners/${encodeURIComponent(learnerId)}`, {
        method: 'DELETE',
        headers: { 'X-Learner-Access-Token': accessToken },
      })
      sessionStorage.removeItem(learnerIdStorageKey)
      sessionStorage.removeItem(learnerTokenStorageKey)
      setSavedReports([])
      setReportMessage('Saved assessment data has been deleted.')
    } catch (error) {
      setReportMessage(error instanceof Error ? error.message : 'Could not delete saved assessment data.')
    } finally {
      setSavingReport(false)
    }
  }

  const questionNumber = activeActivity && question
    ? questionIndex + 1
    : 0
  const totalInAssessment = queue.reduce((total, id) => {
    const activity = activities.find((item) => item.id === id)
    return total + (activity ? questionCount(activity) : 0)
  }, 0)
  const completedBeforeActive = queue.slice(0, queueIndex).reduce((total, id) => {
    const activity = activities.find((item) => item.id === id)
    return total + (activity ? questionCount(activity) : 0)
  }, 0)
  const progressPercent = totalInAssessment
    ? ((completedBeforeActive + questionNumber - (answerCorrect === null ? 1 : 0)) / totalInAssessment) * 100
    : 0

  return (
    <section
      id="dyscalculia-assessment"
      aria-labelledby="dyscalculia-assessment-title"
      className="scroll-mt-16 border-t border-sage-200 bg-sage-50 py-16 md:py-24"
    >
      <div className="container-wide">
        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,0.7fr)] lg:items-end">
          <div>
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.18em] text-sage-800">Number sense · playful practice</p>
            <h1 id="dyscalculia-assessment-title" className="text-heading mb-4 text-sage-950">Dyscalculia Assessment</h1>
            <p className="max-w-3xl text-base leading-relaxed text-sage-900 md:text-lg">
              Explore numbers through eight short activities, from quick counting to reading a clock.
              Choose one game or follow an age-based path at your own pace.
            </p>
          </div>
          <div className="border-l-4 border-marigold-500 bg-cream-50 p-5 md:p-6">
            <p className="text-sm font-semibold text-sage-950">A note for families</p>
            <p className="mt-2 text-sm leading-relaxed text-sage-900">
              These activities are for learning and conversation. Scores describe this session only;
              they do not diagnose dyscalculia or replace an assessment by a qualified professional.
            </p>
          </div>
        </div>

        <div className="mt-10 border-y border-sage-300 py-5 md:flex md:items-end md:justify-between md:gap-8">
          <label className="block max-w-sm text-sm font-semibold text-sage-950">
            Choose an age group for recommendations
            <select
              value={ageBand}
              onChange={(event) => setAgeBand(event.target.value as AgeBand)}
              className="mt-2 block min-h-12 w-full border border-sage-500 bg-cream-50 px-3 py-2 text-base font-normal text-sage-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
            >
              {(Object.keys(ageBandLabels) as AgeBand[]).map((band) => (
                <option key={band} value={band}>{ageBandLabels[band]}</option>
              ))}
            </select>
          </label>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row md:mt-0 md:justify-end">
            <button type="button" onClick={startAssessment} className="btn home-assessment-primary min-h-12">
              Start {ageBand === 'all' ? 'all 8 activities' : `${recommendedActivities.length} recommended activities`}
            </button>
            <button
              type="button"
              onClick={() => setView('report')}
              className="btn btn-outline home-assessment-outline min-h-12"
            >
              View report{totalQuestions ? ` · ${totalCorrect}/${totalQuestions}` : ''}
            </button>
          </div>
        </div>

        {view === 'activities' && (
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {activities.map((activity, index) => {
              const isRecommended = ageBand === 'all' || activity.bands.includes(ageBand)
              return (
                <article key={activity.id} className={`flex min-h-64 flex-col border p-5 transition-colors ${isRecommended ? 'border-sage-400 bg-cream-50 hover:border-sage-800' : 'border-sage-200 bg-sage-100'}`}>
                  <div className="mb-5 flex items-start justify-between gap-3">
                    <span aria-hidden="true" className="text-3xl">{activity.icon}</span>
                    <span className="text-xs font-semibold uppercase tracking-[0.12em] text-sage-800">{String(index + 1).padStart(2, '0')}</span>
                  </div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-sage-800">{activity.ages}{isRecommended && ageBand !== 'all' ? ' · Recommended' : ''}</p>
                  <h3 className="text-lg font-semibold text-sage-950">{activity.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-sage-900">{activity.subtitle}</p>
                  <button
                    type="button"
                    onClick={() => startActivity(activity.id)}
                    className="mt-5 min-h-11 w-fit border-b border-sage-700 pb-1 text-sm font-semibold text-sage-950 hover:border-marigold-700 hover:text-sage-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
                  >
                    Try this activity <span aria-hidden="true">→</span>
                  </button>
                </article>
              )
            })}
          </div>
        )}

        {view === 'playing' && activeActivity && question && (
          <div className="mx-auto mt-8 max-w-4xl border border-sage-400 bg-cream-50 p-5 md:p-9">
            <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-sage-800">Activity {queueIndex + 1} of {queue.length}</p>
                <h3 className="mt-1 text-2xl font-semibold text-sage-950">{activeActivity.title}</h3>
                <p className="mt-1 text-sm text-sage-800">{activeActivity.instruction}</p>
              </div>
              <button type="button" onClick={() => setView('activities')} className="min-h-11 border-b border-sage-700 px-1 text-sm font-semibold text-sage-900 hover:text-sage-700">
                Exit activity
              </button>
            </div>
            <div className="mb-7" aria-label={`Question ${questionIndex + 1} of ${activeActivity.questions.length}`}>
              <div className="mb-2 flex justify-between text-xs font-semibold uppercase tracking-wide text-sage-800">
                <span>Question {questionIndex + 1} of {questionCount(activeActivity)}</span>
                <span>{completedBeforeActive + questionIndex + (answerCorrect !== null ? 1 : 0)} of {totalInAssessment}</span>
              </div>
              <div className="h-2 bg-sage-200">
                <div className="h-full bg-sage-700 transition-[width]" style={{ width: `${Math.min(100, progressPercent)}%` }} />
              </div>
            </div>

            <div className="border-l-4 border-marigold-500 bg-sage-100 p-5 md:p-7">
              {question.kind === 'dots' && question.items && (
                <div className="mb-5 flex min-h-20 flex-wrap items-center justify-center gap-3 text-3xl" aria-label={`${question.items.length} objects`}>
                  {question.items.map((item, index) => <span key={`${item}-${index}`} aria-hidden="true">{item}</span>)}
                </div>
              )}
              {question.kind === 'compare' && question.groups && (
                <div className="mb-5 grid gap-3 sm:grid-cols-2">
                  {question.groups.map((group) => (
                    <div key={group.label} className="border border-sage-300 bg-cream-50 p-4 text-center">
                      <p className="mb-3 font-semibold text-sage-950">{group.label}</p>
                      <p className="text-xl leading-relaxed" aria-label={`${group.items.length} objects`}>{group.items.join(' ')}</p>
                    </div>
                  ))}
                </div>
              )}
              {question.visual && (
                <p className="mb-5 text-center text-3xl font-semibold tracking-wide text-sage-950" aria-label={question.visual}>
                  {question.visual}
                </p>
              )}
              <h4 className="text-center text-xl font-semibold leading-snug text-sage-950 md:text-2xl">{question.prompt}</h4>
            </div>

            {question.kind === 'chat' ? (
              <form onSubmit={submitTypedAnswer} className="mt-6 flex flex-col gap-3 sm:flex-row">
                <label htmlFor="chat-answer" className="sr-only">Type your answer</label>
                <input
                  id="chat-answer"
                  value={typedAnswer}
                  onChange={(event) => setTypedAnswer(event.target.value)}
                  disabled={answerCorrect !== null}
                  inputMode="decimal"
                  autoComplete="off"
                  placeholder="Type your answer"
                  className="min-h-12 flex-1 border border-sage-500 bg-white px-4 text-base text-sage-950 placeholder:text-sage-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600"
                />
                <button type="submit" disabled={answerCorrect !== null || !typedAnswer.trim()} className="btn home-assessment-primary min-h-12 disabled:cursor-not-allowed disabled:opacity-50">
                  Send answer
                </button>
              </form>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {question.choices?.map((choice) => {
                  const chosen = selectedAnswer === choice
                  const correctChoice = normalizeAnswer(choice) === normalizeAnswer(question.answer)
                  const style = answerCorrect === null
                    ? 'border-sage-500 bg-cream-50 text-sage-950 hover:border-sage-900 hover:bg-sage-100'
                    : chosen && correctChoice
                      ? 'border-sage-800 bg-sage-800 text-cream-50'
                      : chosen
                        ? 'border-marigold-700 bg-marigold-100 text-sage-950'
                        : 'border-sage-200 bg-sage-100 text-sage-700'
                  return (
                    <button
                      key={choice}
                      type="button"
                      onClick={() => chooseAnswer(choice)}
                      disabled={answerCorrect !== null}
                      aria-pressed={chosen}
                      className={`min-h-12 border px-4 py-3 text-base font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-marigold-600 disabled:cursor-default ${style}`}
                    >
                      {choice}
                    </button>
                  )
                })}
              </div>
            )}

            {answerCorrect !== null && (
              <div className="mt-5 flex flex-col items-start justify-between gap-4 border-t border-sage-200 pt-5 sm:flex-row sm:items-center">
                <p role="status" aria-live="polite" className="font-semibold text-sage-950">
                  {answerCorrect ? 'Nice work — that’s right.' : `Good try. The answer is ${question.answer}.`}
                </p>
                <button type="button" onClick={advance} className="btn home-assessment-primary min-h-12">
                  {questionIndex < questionCount(activeActivity) - 1
                    ? 'Next question'
                    : queueIndex < queue.length - 1
                      ? 'Next activity'
                      : 'See activity report'}
                </button>
              </div>
            )}
          </div>
        )}

        {view === 'report' && (
          <div className="mx-auto mt-8 max-w-4xl border border-sage-400 bg-cream-50 p-5 md:p-9">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-wide text-sage-800">This session</p>
                <h3 className="mt-1 text-2xl font-semibold text-sage-950">Activity report</h3>
              </div>
              <div className="border-l-4 border-marigold-500 bg-sage-100 px-5 py-3 text-right">
                <p className="text-2xl font-bold text-sage-950">{totalCorrect} / {totalQuestions}</p>
                <p className="text-xs font-semibold uppercase tracking-wide text-sage-800">answers correct</p>
              </div>
            </div>
            {reportRows.length > 0 && <PossibilityNote condition="dyscalculia" className="mt-6" />}
            {reportRows.length ? (
              <ul className="mt-6 divide-y divide-sage-200 border-y border-sage-200">
                {reportRows.map((activity) => (
                  <li key={activity.id} className="flex items-center justify-between gap-4 py-4">
                    <span className="font-medium text-sage-950">{activity.icon} {activity.title}</span>
                    <span className="shrink-0 text-sm font-semibold text-sage-800">{results[activity.id].correct} / {results[activity.id].total}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-6 border-y border-sage-200 py-5 text-sage-900">No activities completed yet. Choose a game or start an assessment to build a report.</p>
            )}
            <p className="mt-5 text-sm leading-relaxed text-sage-800">
              Activity scores summarize this session only. The possibility note is not a diagnosis or a score-based likelihood result.
            </p>
            {reportRows.length > 0 && (
              <div className="mt-6 border-t border-sage-200 pt-5">
                <h4 className="font-semibold text-sage-950">Save this report</h4>
                <p className="mt-1 text-sm leading-relaxed text-sage-800">
                  Saving stores the age group, game scores, and parent or guardian contact details in Nexora’s database so your family can be contacted about this report. Existing reports are kept.
                </p>
                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <label className="text-sm font-medium text-sage-900">Parent or guardian name
                    <input required maxLength={120} value={guardianName} onChange={(event) => setGuardianName(event.target.value)} className="mt-1 min-h-11 w-full border border-sage-400 bg-white px-3" />
                  </label>
                  <label className="text-sm font-medium text-sage-900">Email
                    <input required type="email" maxLength={254} value={guardianEmail} onChange={(event) => setGuardianEmail(event.target.value)} className="mt-1 min-h-11 w-full border border-sage-400 bg-white px-3" />
                  </label>
                  <label className="text-sm font-medium text-sage-900">Phone
                    <input required type="tel" maxLength={40} value={guardianPhone} onChange={(event) => setGuardianPhone(event.target.value)} className="mt-1 min-h-11 w-full border border-sage-400 bg-white px-3" />
                  </label>
                </div>
                <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-sage-900">
                  <input
                    type="checkbox"
                    checked={guardianConsent}
                    onChange={(event) => setGuardianConsent(event.target.checked)}
                    className="mt-1 h-4 w-4 accent-sage-800"
                  />
                  <span>I’m a parent or guardian and consent to saving this report and my contact details in Nexora’s database so Nexora can contact me about it.</span>
                </label>
                <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-sage-900">
                  <input
                    type="checkbox"
                    checked={aiSummaryConsent}
                    onChange={(event) => setAiSummaryConsent(event.target.checked)}
                    className="mt-1 h-4 w-4 accent-sage-800"
                  />
                  <span>Separately, send only activity names and correct-answer counts (no name or age group) to Google Gemini for a non-diagnostic learning summary.</span>
                </label>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={saveReport}
                    disabled={!guardianConsent || savingReport}
                    className="btn home-assessment-primary min-h-12 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {savingReport ? 'Saving report…' : 'Save report'}
                  </button>
                </div>
              </div>
            )}

            {savedReports.length > 0 && (
              <div className="mt-8 border-t border-sage-200 pt-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h4 className="text-lg font-semibold text-sage-950">Saved reports</h4>
                  <button
                    type="button"
                    onClick={deleteSavedProfile}
                    disabled={savingReport}
                    className="min-h-11 border-b border-sage-700 px-1 text-sm font-semibold text-sage-900 hover:text-sage-700 disabled:opacity-50"
                  >
                    Delete saved profile and reports
                  </button>
                </div>
                <ul className="mt-4 divide-y divide-sage-200 border-y border-sage-200">
                  {savedReports.map((report) => (
                    <li key={report.report_id} className="py-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-sage-950">{new Date(report.created_at).toLocaleDateString()}</p>
                        <p className="text-sm font-semibold text-sage-800">{report.correct_answers} / {report.total_questions} answers correct</p>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-sage-800">
                        {Object.entries(report.activity_results).map(([id, score]) => (
                          <span key={id}>{activities.find((activity) => activity.id === id)?.title ?? id}: {score.correct}/{score.total}</span>
                        ))}
                      </div>
                      <PossibilityNote condition="dyscalculia" className="mt-4" />
                      {report.ai_summary && (
                        <div className="mt-4 border-l-4 border-marigold-500 bg-sage-100 p-4">
                          <p className="font-semibold text-sage-950">AI learning summary</p>
                          <p className="mt-3 text-sm font-medium text-sage-900">Observations</p>
                          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-relaxed text-sage-900">
                            {report.ai_summary.observations.map((item, index) => <li key={`observation-${index}`}>{item}</li>)}
                          </ul>
                          <p className="mt-3 text-sm font-medium text-sage-900">Practice ideas</p>
                          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-relaxed text-sage-900">
                            {report.ai_summary.practice_ideas.map((item, index) => <li key={`idea-${index}`}>{item}</li>)}
                          </ul>
                          <p className="mt-3 text-xs leading-relaxed text-sage-800">AI-generated activity feedback, not a dyscalculia assessment or diagnosis.</p>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {reportMessage && <p role="status" aria-live="polite" className="mt-4 text-sm font-medium text-sage-900">{reportMessage}</p>}
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" onClick={() => setView('activities')} className="btn btn-outline home-assessment-outline min-h-12">Back to activities</button>
              <button type="button" onClick={startAssessment} className="btn home-assessment-primary min-h-12">Start a new assessment</button>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
