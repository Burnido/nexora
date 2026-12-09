import React from 'react'
import Link from 'next/link'
import Head from 'next/head'
import Header from '../../components/Header'
import Footer from '../../components/Footer'

const activities = [
  {
    title: 'Dyscalculia Assessment',
    category: 'Number sense',
    description: 'Explore playful number activities, age-based recommendations, and a session report.',
    href: '/dyscalculia',
    icon: '🔢',
    action: 'Explore activities',
  },
  {
    title: 'Dyslexia Assessment',
    category: 'Reading',
    description: 'Build reading fluency through short, child-friendly activities at your own pace.',
    href: '/games/ocean-explorer',
    icon: '📚',
    action: 'Start reading activities',
  },
  {
    title: 'Dysgraphia Assessment',
    category: 'Writing',
    description: 'Try guided writing exercises and share handwriting samples for analysis.',
    href: '/assessment',
    icon: '✏️',
    action: 'Explore writing activities',
  },
  {
    title: 'ADHD Assessment',
    category: 'Attention & response',
    description: 'Play short space missions that practice noticing cues, pausing, and responding.',
    href: '/adhd',
    icon: '🚀',
    action: 'Start space missions',
  },
  {
    title: 'Dot Counting Challenge',
    category: 'Quick number game',
    description: 'Count the dots on screen, choose the matching number, and move through the rounds.',
    href: '/games/dot-counting',
    icon: '🍬',
    action: 'Play Dot Counting',
  },
]

export default function GamesHub() {
  return (
    <div className="min-h-screen bg-cream-50">
      <Head>
        <title>Activities and Games | Nexora</title>
        <meta name="description" content="Explore Nexora's playful activities for number sense, reading, writing, and attention." />
      </Head>
      <Header />
      <main className="bg-cream-50 py-14 md:py-20">
        <div className="container-wide">
          <header className="mb-10 max-w-3xl md:mb-14">
            <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-sage-700">Play and explore</p>
            <h1 className="text-heading mb-4 text-sage-950">Learning activities</h1>
            <p className="text-lg leading-relaxed text-sage-800">
              Choose an assessment activity or jump into a quick game. Each one is designed to feel friendly and easy to explore.
            </p>
          </header>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {activities.map((activity) => (
              <Link
                key={activity.href}
                href={activity.href}
                className="group flex min-h-[260px] flex-col border border-sage-300 bg-sage-100 p-6 transition-colors hover:border-marigold-600 hover:bg-sage-200 md:p-8"
              >
                <div className="mb-5 flex items-start justify-between gap-4">
                  <span className="inline-flex h-14 w-14 items-center justify-center bg-cream-50 text-3xl" aria-hidden="true">{activity.icon}</span>
                  <span className="bg-marigold-100 px-3 py-1 text-sm font-medium text-marigold-950">{activity.category}</span>
                </div>
                <h2 className="mb-3 text-xl font-semibold text-sage-950">{activity.title}</h2>
                <p className="mb-6 flex-1 leading-relaxed text-sage-800">{activity.description}</p>
                <span className="w-fit border-b border-sage-700 pb-1 text-sm font-semibold text-sage-900 group-hover:border-marigold-700 group-hover:text-marigold-800">
                  {activity.action} <span aria-hidden="true">→</span>
                </span>
              </Link>
            ))}
          </div>
          <p className="mt-8 max-w-3xl text-sm leading-relaxed text-sage-700">
            These activities support learning and conversation. They do not diagnose a learning difference or replace an evaluation by a qualified professional.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  )
}
