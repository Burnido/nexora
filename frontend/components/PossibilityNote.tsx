import React from 'react'

type PossibilityNoteProps = {
  condition: string
  className?: string
}

export default function PossibilityNote({ condition, className = '' }: PossibilityNoteProps) {
  return (
    <aside className={`border-l-4 border-marigold-500 bg-sage-100 p-4 text-sage-950 ${className}`} aria-label={`${condition} possibility note`}>
      <p className="font-semibold">Possible: {condition} may be present.</p>
      <p className="mt-1 text-sm leading-relaxed text-sage-800">
        This activity cannot confirm or rule out {condition}. A qualified professional can assess any ongoing concerns.
      </p>
    </aside>
  )
}
