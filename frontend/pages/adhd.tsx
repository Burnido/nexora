import React from 'react'
import Head from 'next/head'
import Header from '../components/Header'
import Footer from '../components/Footer'
import ADHDAssessment from '../components/ADHDAssessment'

export default function ADHDPage() {
  return (
    <div className="home-page min-h-screen bg-cream-50 font-sans text-sage-950">
      <Head>
        <title>ADHD Assessment Activities | Nexora</title>
        <meta
          name="description"
          content="Try three playful activities exploring attention, pausing, and responding to cues."
        />
      </Head>
      <Header />
      <main>
        <ADHDAssessment />
      </main>
      <Footer />
    </div>
  )
}
