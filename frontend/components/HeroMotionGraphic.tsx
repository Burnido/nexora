import React from 'react'

export default function HeroMotionGraphic() {
  return (
    <div className="hero-motion-graphic" aria-hidden="true">
      <svg className="hero-motion-svg" viewBox="0 0 560 110" fill="none" focusable="false">
        <path className="hero-motion-track" d="M116 54H174M246 54H304M376 54H434" />
        <circle className="hero-motion-track-dot" cx="145" cy="54" r="2.5" />
        <circle className="hero-motion-track-dot" cx="275" cy="54" r="2.5" />
        <circle className="hero-motion-track-dot" cx="405" cy="54" r="2.5" />

        <circle className="hero-motion-spark" r="3.5">
          <animateMotion
            dur="6.8s"
            begin="0s"
            repeatCount="indefinite"
            path="M116 54H434"
          />
        </circle>

        <g className="hero-motion-tile hero-motion-tile-one">
          <rect x="42" y="26" width="74" height="56" stroke="#8fb899" strokeOpacity=".78" />
          <circle cx="65" cy="47" r="4.5" fill="#f2c94c" />
          <circle cx="88" cy="47" r="4.5" fill="#fefdfb" />
          <circle cx="65" cy="65" r="4.5" fill="#fefdfb" />
          <circle cx="88" cy="65" r="4.5" fill="#f2c94c" />
        </g>

        <g className="hero-motion-tile hero-motion-tile-two">
          <rect x="172" y="26" width="74" height="56" stroke="#8fb899" strokeOpacity=".78" />
          <text x="209" y="60" textAnchor="middle" className="hero-motion-number">2 · 4 · 6</text>
        </g>

        <g className="hero-motion-tile hero-motion-tile-three">
          <rect x="302" y="26" width="74" height="56" stroke="#8fb899" strokeOpacity=".78" />
          <text x="339" y="65" textAnchor="middle" className="hero-motion-symbol">×</text>
          <text x="357" y="47" textAnchor="middle" className="hero-motion-plus">+</text>
        </g>

        <g className="hero-motion-tile hero-motion-tile-four">
          <rect x="432" y="26" width="74" height="56" stroke="#8fb899" strokeOpacity=".78" />
          <circle cx="469" cy="54" r="16" stroke="#fefdfb" strokeOpacity=".9" />
          <path d="M469 43V54L478 59" stroke="#f2c94c" strokeWidth="2" strokeLinecap="square" />
        </g>
      </svg>
    </div>
  )
}
