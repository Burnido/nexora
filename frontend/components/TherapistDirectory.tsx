import React, { useEffect, useMemo, useState } from 'react'
import { getApiUrl } from '../lib/api-url'

type Specialty = 'dyscalculia' | 'dyslexia' | 'dysgraphia' | 'adhd'
type Therapist = {
  id: string
  name: string
  role: string
  phone: string
  location: string
  specialties: Specialty[]
  sourceUrl: string
  sourceKind: 'nexora' | 'public'
}

const specialties: Array<{ id: Specialty; label: string; description: string }> = [
  { id: 'dyscalculia', label: 'Dyscalculia', description: 'Number sense and math learning support' },
  { id: 'dyslexia', label: 'Dyslexia', description: 'Reading and literacy support' },
  { id: 'dysgraphia', label: 'Dysgraphia', description: 'Writing and handwriting support' },
  { id: 'adhd', label: 'ADHD', description: 'Attention and executive-function support' },
]

export default function TherapistDirectory() {
  const [therapists, setTherapists] = useState<Therapist[]>([])
  const [selected, setSelected] = useState<Specialty | 'all'>('all')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let current = true
    fetch(`${getApiUrl()}/therapists`)
      .then(async (response) => {
        const data = await response.json()
        if (!response.ok) throw new Error(data.error || 'Could not load therapist listings')
        if (current) setTherapists(Array.isArray(data.therapists) ? data.therapists : [])
      })
      .catch(() => {
        if (current) setLoadError('Therapist listings could not be loaded. Please try again later.')
      })
      .finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [])

  const filteredTherapists = useMemo(() => selected === 'all'
    ? therapists
    : therapists.filter((therapist) => therapist.specialties.includes(selected)), [selected, therapists])

  return (
    <section id="therapists" className="scroll-mt-20 border-t border-sage-200 bg-sage-50 py-14 md:py-20" aria-labelledby="therapists-title">
      <div className="container-wide">
        <div className="mb-8 max-w-3xl md:mb-10">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-sage-700">One-on-one support</p>
          <h2 id="therapists-title" className="text-heading mb-4 text-sage-950">Find a therapist</h2>
          <p className="text-lg leading-relaxed text-sage-800">
            Find Delhi NCR clinics and specialists by area of support. Contact them directly to confirm services, availability, and qualifications.
          </p>
        </div>

        <div className="mb-8 flex flex-wrap gap-2" role="group" aria-label="Filter therapists by specialty">
          <button type="button" onClick={() => setSelected('all')} aria-pressed={selected === 'all'} className={`border px-4 py-2 text-sm font-semibold transition-colors ${selected === 'all' ? 'border-sage-800 bg-sage-800 text-white' : 'border-sage-400 bg-white text-sage-900 hover:bg-sage-100'}`}>
            All specialties
          </button>
          {specialties.map((specialty) => (
            <button key={specialty.id} type="button" onClick={() => setSelected(specialty.id)} aria-pressed={selected === specialty.id} className={`border px-4 py-2 text-sm font-semibold transition-colors ${selected === specialty.id ? 'border-sage-800 bg-sage-800 text-white' : 'border-sage-400 bg-white text-sage-900 hover:bg-sage-100'}`}>
              {specialty.label}
            </button>
          ))}
        </div>

        {loading ? (
          <p className="border border-sage-300 bg-white p-6 text-sage-800" role="status">Loading therapist listings…</p>
        ) : loadError ? (
          <p className="border border-red-300 bg-white p-6 text-red-800" role="alert">{loadError}</p>
        ) : filteredTherapists.length === 0 ? (
          <div className="border border-sage-300 bg-white p-6 md:p-8">
            <h3 className="text-lg font-semibold text-sage-950">No listings in this area yet</h3>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-sage-800">
              Try another support area. We’ll show listings when a provider has a publicly available contact number.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filteredTherapists.map((therapist) => (
              <article key={therapist.id} className="flex flex-col border border-sage-300 bg-white p-6">
                <h3 className="text-xl font-semibold text-sage-950">{therapist.name}</h3>
                <p className="mt-1 text-sm text-sage-700">{therapist.role}</p>
                {therapist.location && <p className="mt-2 text-sm text-sage-700">📍 {therapist.location}</p>}
                <span className={`mt-3 w-fit px-2.5 py-1 text-xs font-semibold ${therapist.sourceKind === 'nexora' ? 'bg-sage-100 text-sage-900' : 'bg-marigold-100 text-marigold-950'}`}>
                  {therapist.sourceKind === 'nexora' ? 'Nexora listed' : 'Public listing'}
                </span>
                <div className="mt-4 flex flex-wrap gap-2" aria-label="Specialties">
                  {therapist.specialties.map((specialtyId) => {
                    const specialty = specialties.find((entry) => entry.id === specialtyId)
                    return specialty ? <span key={specialtyId} className="bg-marigold-100 px-3 py-1 text-sm font-medium text-marigold-950">{specialty.label}</span> : null
                  })}
                </div>
                <a href={`tel:${therapist.phone.replace(/[^\d+]/g, '')}`} className="mt-6 inline-flex min-h-11 w-fit items-center border-b border-sage-700 pb-1 text-sm font-semibold text-sage-900 hover:border-marigold-700 hover:text-marigold-800">
                  Call {therapist.phone} <span className="ml-2" aria-hidden="true">→</span>
                </a>
                {therapist.sourceUrl && <a href={therapist.sourceUrl} target="_blank" rel="noreferrer" className="mt-3 w-fit text-xs text-sage-700 underline underline-offset-4 hover:text-sage-950">View source listing</a>}
              </article>
            ))}
          </div>
        )}

        <p className="mt-8 max-w-3xl text-sm leading-relaxed text-sage-700">
          Public listings link to their published source pages. Nexora does not endorse providers or confirm current availability; please verify credentials, services, and contact details directly before booking.
        </p>
      </div>
    </section>
  )
}
