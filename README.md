# Nexora - ADHD Support Platform

A modern, professional platform designed to help people with ADHD manage tasks, build sustainable habits, and unlock their full potential.

## Quick Start

### Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### Backend Setup
```bash
cd backend
npm install
npm run dev
```

Server runs on [http://localhost:5000](http://localhost:5000)

## Features

- Smart task management with AI assistance
- Focus sessions and habit tracking
- AI-powered insights
- Distraction blocker
- Community support
- Team collaboration
- Reading practice progress tracking with accuracy, fluency, session history, and CSV export

The reading progress feature records practice measures and offers a recent-session-average estimate
for the next session. It does not diagnose dyslexia. Its Supabase schema is in
`backend/migrations/20261129_reading_progress.sql`; that migration has been applied to the Nexora
Supabase project. `GEMINI_MODEL` can override the backend's default `gemini-3.8-flash` model used
only to explain progress and suggest practice.

## Design

- Color Palette: Deep Navy, Cream, Sage Green
- Sharp edges, no rounded corners
- Minimal animations
- Editorial, sleek style

## Documentation

See `/frontend/README.md` and `/backend/README.md` for detailed setup instructions.
