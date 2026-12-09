import React, { useState } from 'react'
import Link from 'next/link'

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false)

  return (
    <header className="sticky top-0 z-50 border-b border-sage-200 bg-sage-50">
      <nav className="container-narrow py-4 flex items-center justify-between">
        <Link href="/">
          <div className="text-2xl font-bold tracking-tighter text-sage-950">NEXORA</div>
        </Link>

        {/* Desktop Menu */}
        <div className="hidden md:flex items-center gap-8">
          <Link
            href="/solutions"
            className="text-sage-950 hover:opacity-60 transition-opacity text-sm font-medium"
          >
            Solutions
          </Link>
          <Link
            href="/#games"
            className="text-sage-950 hover:opacity-60 transition-opacity text-sm font-medium"
          >
            Activities
          </Link>
          <Link
            href="/resources"
            className="text-sage-950 hover:opacity-60 transition-opacity text-sm font-medium"
          >
            Resources
          </Link>
          <Link
            href="/#therapists"
            className="text-sage-950 hover:opacity-60 transition-opacity text-sm font-medium"
          >
            Therapists
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          className="md:hidden border border-sage-600 p-2 text-sage-950 transition-colors hover:bg-marigold-100"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={isMenuOpen}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 6h16M4 12h16M4 18h16"
            />
          </svg>
        </button>
      </nav>

      {/* Mobile Menu */}
      {isMenuOpen && (
        <div className="md:hidden border-t border-sage-200 bg-sage-50 py-4">
          <div className="container-narrow flex flex-col gap-4">
            <Link href="/solutions" className="text-sage-950 text-sm font-medium">
              Solutions
            </Link>
            <Link href="/#games" className="text-sage-950 text-sm font-medium" onClick={() => setIsMenuOpen(false)}>
              Activities
            </Link>
            <Link href="/resources" className="text-sage-950 text-sm font-medium">
              Resources
            </Link>
            <Link href="/#therapists" className="text-sage-950 text-sm font-medium" onClick={() => setIsMenuOpen(false)}>
              Therapists
            </Link>
          </div>
        </div>
      )}
    </header>
  )
}
