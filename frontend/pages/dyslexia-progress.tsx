import React, { FormEvent, useCallback, useEffect, useState } from 'react'
import Head from 'next/head'
import Link from 'next/link'
import Header from '../components/Header'
import Footer from '../components/Footer'
import PossibilityNote from '../components/PossibilityNote'
import { getApiUrl } from '../lib/api-url'

type Profile = { learner_id: string; learner_alias: string | null; age_band: string; access_token: string }
type ReadingSession = {
  session_id: string
  practice_date: string
  passage_difficulty: string
  words_attempted: number
  words_correct: number
  reading_time_seconds: number
  practice_minutes: number
  accuracy_percent: number
  correct_words_per_minute: number
  predicted_next_accuracy: number | null
  prediction_low: number | null
  prediction_high: number | null
  prediction_history_count: number | null
  prediction_method: string | null
}

const PROFILE_KEY = 'nexora-reading-progress-profile'
const api = getApiUrl()
const formatPercent = (n: number | string | null) => n == null ? '—' : `${Number(n).toFixed(1)}%`
const formatNumber = (n: number | string | null) => n == null ? '—' : Number(n).toFixed(1)

export default function DyslexiaProgressPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [sessions, setSessions] = useState<ReadingSession[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const [prediction, setPrediction] = useState<{ estimate: number; observed_range: number[]; history_count: number } | null>(null)
  const [explanation, setExplanation] = useState('')
  const [alias, setAlias] = useState('')
  const [ageBand, setAgeBand] = useState('8-10')
  const [consent, setConsent] = useState(false)
  const [sessionGuardianConsent, setSessionGuardianConsent] = useState(false)
  const [guardianName, setGuardianName] = useState('')
  const [guardianEmail, setGuardianEmail] = useState('')
  const [guardianPhone, setGuardianPhone] = useState('')
  const [form, setForm] = useState({
    practice_date: new Date().toISOString().slice(0, 10),
    passage_difficulty: 'medium',
    words_attempted: '',
    words_correct: '',
    reading_time_seconds: '',
    practice_minutes: '',
  })

  const request = useCallback(async (path: string, options: RequestInit = {}) => {
    const headers = new Headers(options.headers)
    headers.set('Content-Type', 'application/json')
    if (profile?.access_token) headers.set('x-learner-access-token', profile.access_token)
    return fetch(`${api}/reading-progress${path}`, { ...options, headers })
  }, [profile])

  const loadSessions = useCallback(async (activeProfile: Profile) => {
    const response = await fetch(`${api}/reading-progress/learners/${activeProfile.learner_id}/sessions`, {
      headers: { 'x-learner-access-token': activeProfile.access_token },
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Could not load reading sessions')
    setSessions(data.sessions || [])
  }, [])

  useEffect(() => {
    const saved = window.localStorage.getItem(PROFILE_KEY)
    if (saved) {
      try {
        const parsed = JSON.parse(saved) as Profile
        setProfile(parsed)
      } catch {
        window.localStorage.removeItem(PROFILE_KEY)
      }
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    if (!profile) return
    loadSessions(profile).catch((e) => setError(e instanceof Error ? e.message : 'Could not load reading sessions'))
  }, [profile, loadSessions])

  const createProfile = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true); setError(''); setNotice('')
    try {
      const response = await fetch(`${api}/reading-progress/learners`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ learner_alias: alias, age_band: ageBand, guardian_consent: consent }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not create profile')
      const nextProfile = { ...data.learner, access_token: data.access_token }
      window.localStorage.setItem(PROFILE_KEY, JSON.stringify(nextProfile))
      setProfile(nextProfile)
      setNotice('Reading progress profile created. Add a session to begin.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not create profile') }
    finally { setBusy(false) }
  }

  const saveSession = async (event: FormEvent) => {
    event.preventDefault()
    if (!profile) return
    setBusy(true); setError(''); setNotice(''); setPrediction(null); setExplanation('')
    try {
      const response = await request(`/learners/${profile.learner_id}/sessions`, {
        method: 'POST', body: JSON.stringify({
          ...form,
          words_attempted: Number(form.words_attempted),
          words_correct: Number(form.words_correct),
          reading_time_seconds: Number(form.reading_time_seconds),
          practice_minutes: Number(form.practice_minutes),
          guardian_name: guardianName.trim(),
          guardian_email: guardianEmail.trim(),
          guardian_phone: guardianPhone.trim(),
          guardian_consent: sessionGuardianConsent,
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not save session')
      setPrediction(data.prediction)
      setNotice('Practice session saved.')
      setGuardianName('')
      setGuardianEmail('')
      setGuardianPhone('')
      setSessionGuardianConsent(false)
      setForm((current) => ({ ...current, words_attempted: '', words_correct: '', reading_time_seconds: '', practice_minutes: '' }))
      await loadSessions(profile)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save session') }
    finally { setBusy(false) }
  }

  const exportCsv = () => {
    const columns = ['practice_date', 'passage_difficulty', 'words_attempted', 'words_correct', 'accuracy_percent', 'reading_time_seconds', 'correct_words_per_minute', 'practice_minutes', 'predicted_next_accuracy_percent', 'recent_observed_accuracy_min_percent', 'recent_observed_accuracy_max_percent', 'prediction_history_count', 'prediction_method']
    const rows = sessions.map((s) => [s.practice_date, s.passage_difficulty, s.words_attempted, s.words_correct, s.accuracy_percent, s.reading_time_seconds, s.correct_words_per_minute, s.practice_minutes, s.predicted_next_accuracy, s.prediction_low, s.prediction_high, s.prediction_history_count, s.prediction_method])
    const csv = [columns, ...rows].map((row) => row.map((cell) => `"${String(cell ?? '').replaceAll('"', '""')}"`).join(',')).join('\r\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a'); link.href = url; link.download = 'nexora-reading-progress.csv'; link.click(); URL.revokeObjectURL(url)
  }

  const explainProgress = async () => {
    if (!profile) return
    setBusy(true); setError(''); setExplanation('')
    try {
      const response = await request(`/learners/${profile.learner_id}/explanation`, { method: 'POST', body: '{}' })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Could not generate explanation')
      setExplanation(data.explanation)
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not generate explanation') }
    finally { setBusy(false) }
  }

  const deleteProfile = async () => {
    if (!profile || !window.confirm('Delete this profile and all its reading sessions? This cannot be undone.')) return
    setBusy(true); setError('')
    try {
      const response = await request(`/learners/${profile.learner_id}`, { method: 'DELETE' })
      if (!response.ok) throw new Error('Could not delete profile data')
      window.localStorage.removeItem(PROFILE_KEY); setProfile(null); setSessions([]); setPrediction(null); setExplanation('')
      setNotice('Profile and reading sessions deleted.')
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not delete data') }
    finally { setBusy(false) }
  }

  const latest = sessions[sessions.length - 1]

  return (
    <div className="min-h-screen bg-cream-50 text-navy-950">
      <Head><title>Reading Progress | Nexora</title><meta name="description" content="Track reading practice and progress estimates." /></Head>
      <Header />
      <main className="container-narrow py-12 md:py-16">
        <div className="mb-8">
          <p className="mb-3 text-sm uppercase tracking-[0.2em] text-navy-500">Dyslexia learning support</p>
          <h1 className="mb-4 text-4xl font-bold md:text-5xl">Reading progress</h1>
          <p className="max-w-3xl text-lg leading-relaxed text-navy-700">Record reading practice and follow changes in accuracy and correct words per minute. Estimates support learning progress; they are not a dyslexia diagnosis or a substitute for a qualified assessment.</p>
        </div>
        <div className="mb-8 flex flex-wrap gap-3">
          <Link href="/games/ocean-explorer" className="btn">Open reading game</Link>
          {sessions.length > 0 && <button onClick={exportCsv} className="border border-navy-300 px-5 py-3 font-semibold hover:bg-white">Download CSV</button>}
          {profile && <button disabled={busy} onClick={deleteProfile} className="border border-red-300 px-5 py-3 font-semibold text-red-700 hover:bg-red-50">Delete progress data</button>}
        </div>
        {notice && <div role="status" className="mb-5 border border-emerald-300 bg-emerald-50 p-4 text-emerald-900">{notice}</div>}
        {error && <div role="alert" className="mb-5 border border-red-300 bg-red-50 p-4 text-red-800">{error}</div>}

        {loading ? <p>Loading…</p> : !profile ? (
          <section className="border border-navy-200 bg-white p-6 md:p-8">
            <h2 className="mb-2 text-2xl font-bold">Create a private progress profile</h2>
            <p className="mb-6 text-sm leading-relaxed text-navy-700">Use an age band instead of a birth date. A parent or guardian must confirm consent before any reading data is saved. A private access key will be stored in this browser.</p>
            <form onSubmit={createProfile} className="max-w-xl space-y-5">
              <label className="block text-sm font-semibold">Learner nickname (optional)<input value={alias} onChange={(e) => setAlias(e.target.value)} maxLength={40} className="mt-1 block w-full border border-navy-300 p-3 font-normal" /></label>
              <label className="block text-sm font-semibold">Age band<select value={ageBand} onChange={(e) => setAgeBand(e.target.value)} className="mt-1 block w-full border border-navy-300 bg-white p-3 font-normal"><option value="5-7">5–7</option><option value="8-10">8–10</option><option value="11-13">11–13</option><option value="14-18">14–18</option></select></label>
              <label className="flex items-start gap-3 text-sm leading-relaxed"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1" /><span>I am the learner’s parent or guardian and consent to storing reading practice measures for progress tracking.</span></label>
              <button disabled={busy || !consent} className="btn disabled:cursor-not-allowed disabled:opacity-50">{busy ? 'Creating…' : 'Create profile'}</button>
            </form>
          </section>
        ) : (
          <div className="space-y-8">
            <section className="grid gap-4 md:grid-cols-3">
              <div className="border border-navy-200 bg-white p-5"><p className="text-sm text-navy-600">Practice sessions</p><p className="mt-2 text-3xl font-bold">{sessions.length}</p></div>
              <div className="border border-navy-200 bg-white p-5"><p className="text-sm text-navy-600">Latest accuracy</p><p className="mt-2 text-3xl font-bold">{formatPercent(latest?.accuracy_percent ?? null)}</p></div>
              <div className="border border-navy-200 bg-white p-5"><p className="text-sm text-navy-600">Latest correct words / min</p><p className="mt-2 text-3xl font-bold">{formatNumber(latest?.correct_words_per_minute ?? null)}</p></div>
            </section>
            {sessions.length > 0 && <PossibilityNote condition="dyslexia" />}
            <section className="border border-navy-200 bg-white p-6 md:p-8">
              <h2 className="mb-2 text-2xl font-bold">Log a reading session</h2>
              <p className="mb-6 text-sm text-navy-700">Accuracy = correct words ÷ attempted words. Speed is calculated as correct words per minute.</p>
              <form onSubmit={saveSession} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <label className="text-sm font-semibold">Parent or guardian name<input required maxLength={120} value={guardianName} onChange={(e) => setGuardianName(e.target.value)} className="mt-1 block w-full border border-navy-300 bg-white p-3 font-normal" /></label>
                <label className="text-sm font-semibold">Parent or guardian email<input required type="email" maxLength={254} value={guardianEmail} onChange={(e) => setGuardianEmail(e.target.value)} className="mt-1 block w-full border border-navy-300 bg-white p-3 font-normal" /></label>
                <label className="text-sm font-semibold">Parent or guardian phone<input required type="tel" maxLength={40} value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} className="mt-1 block w-full border border-navy-300 bg-white p-3 font-normal" /></label>
                <label className="text-sm font-semibold">Practice date<input type="date" required value={form.practice_date} onChange={(e) => setForm({ ...form, practice_date: e.target.value })} className="mt-1 block w-full border border-navy-300 bg-white p-3 font-normal" /></label>
                <label className="text-sm font-semibold">Passage difficulty<select value={form.passage_difficulty} onChange={(e) => setForm({ ...form, passage_difficulty: e.target.value })} className="mt-1 block w-full border border-navy-300 bg-white p-3 font-normal"><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
                <label className="text-sm font-semibold">Words attempted<input type="number" required min="1" max="5000" value={form.words_attempted} onChange={(e) => setForm({ ...form, words_attempted: e.target.value })} className="mt-1 block w-full border border-navy-300 p-3 font-normal" /></label>
                <label className="text-sm font-semibold">Words read correctly<input type="number" required min="0" max={form.words_attempted || 5000} value={form.words_correct} onChange={(e) => setForm({ ...form, words_correct: e.target.value })} className="mt-1 block w-full border border-navy-300 p-3 font-normal" /></label>
                <label className="text-sm font-semibold">Reading time (seconds)<input type="number" required min="1" max="3600" value={form.reading_time_seconds} onChange={(e) => setForm({ ...form, reading_time_seconds: e.target.value })} className="mt-1 block w-full border border-navy-300 p-3 font-normal" /></label>
                <label className="text-sm font-semibold">Practice minutes<input type="number" required min="0.1" max="240" step="0.1" value={form.practice_minutes} onChange={(e) => setForm({ ...form, practice_minutes: e.target.value })} className="mt-1 block w-full border border-navy-300 p-3 font-normal" /></label>
                <label className="flex items-start gap-3 text-sm font-normal leading-relaxed sm:col-span-2 lg:col-span-3"><input type="checkbox" checked={sessionGuardianConsent} onChange={(e) => setSessionGuardianConsent(e.target.checked)} className="mt-1" /><span>I am the learner’s parent or guardian and consent to saving these reading measures and my contact details so Nexora can contact me about this record.</span></label>
                <button disabled={busy || !sessionGuardianConsent} className="btn sm:col-span-2 lg:col-span-3">{busy ? 'Saving…' : 'Save session'}</button>
              </form>
            </section>
            {(prediction || (latest?.predicted_next_accuracy != null)) && <section className="border border-sky-300 bg-sky-50 p-6"><h2 className="text-xl font-bold">Next-session accuracy estimate</h2><p className="mt-2 text-3xl font-bold">{formatPercent(prediction?.estimate ?? latest?.predicted_next_accuracy ?? null)}</p><p className="mt-2 text-sm text-navy-700">Recent-three-session average. Recent observed range: {formatPercent(prediction?.observed_range[0] ?? latest?.prediction_low ?? null)}–{formatPercent(prediction?.observed_range[1] ?? latest?.prediction_high ?? null)}. This is a simple estimate, not a promise; it is unavailable until three sessions are recorded.</p></section>}
            <section className="border border-navy-200 bg-white p-6 md:p-8">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-2xl font-bold">Session history</h2><p className="mt-1 text-sm text-navy-700">Predictions are recorded after each session for the following session.</p></div>{sessions.length > 0 && <button disabled={busy} onClick={explainProgress} className="border border-navy-300 px-4 py-2 font-semibold hover:bg-cream-50">{busy ? 'Working…' : 'Explain progress with Gemini'}</button>}</div>
              {explanation && <div className="mb-5 border-l-4 border-sky-500 bg-sky-50 p-4 leading-relaxed">{explanation}<p className="mt-2 text-xs text-navy-600">AI generated practice guidance, not a diagnosis.</p></div>}
              {sessions.length === 0 ? <p className="text-navy-600">No sessions saved yet.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-sm"><thead><tr className="border-b border-navy-200 text-navy-600"><th className="py-3 pr-4">Date</th><th className="py-3 pr-4">Difficulty</th><th className="py-3 pr-4">Words correct</th><th className="py-3 pr-4">Accuracy</th><th className="py-3 pr-4">Correct/min</th><th className="py-3 pr-4">Practice min</th><th className="py-3">Estimate for next session</th></tr></thead><tbody>{[...sessions].reverse().map((s) => <tr key={s.session_id} className="border-b border-navy-100"><td className="py-3 pr-4">{String(s.practice_date).slice(0, 10)}</td><td className="py-3 pr-4 capitalize">{s.passage_difficulty}</td><td className="py-3 pr-4">{s.words_correct}/{s.words_attempted}</td><td className="py-3 pr-4">{formatPercent(s.accuracy_percent)}</td><td className="py-3 pr-4">{formatNumber(s.correct_words_per_minute)}</td><td className="py-3 pr-4">{formatNumber(s.practice_minutes)}</td><td className="py-3">{s.predicted_next_accuracy == null ? '—' : `${formatPercent(s.predicted_next_accuracy)} (${formatPercent(s.prediction_low)}–${formatPercent(s.prediction_high)})`}</td></tr>)}</tbody></table></div>}
            </section>
          </div>
        )}
      </main>
      <Footer />
    </div>
  )
}
