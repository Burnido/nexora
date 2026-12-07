import React from 'react'
import Head from 'next/head'
import Header from '../components/Header'
import Footer from '../components/Footer'
import DyscalculiaAssessment from '../components/DyscalculiaAssessment'

export default function DyscalculiaPage() {
  return (
    <div className="home-page min-h-screen bg-cream-50 font-sans text-sage-950">
      <Head>
        <title>Dyscalculia Assessment | Nexora</title>
        <meta
          name="description"
          content="Explore eight playful number-sense activities with age-based recommendations and a session report."
        />
      </Head>
      <Header />
      <main>
        <DyscalculiaAssessment />
      </main>
      <Footer />
    </div>
  )
}
