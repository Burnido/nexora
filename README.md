# Nexora

**A learning-support platform for guided practice and progress tracking.**

Nexora brings short, interactive activities for attention, reading, writing, and number sense together with selected progress-tracking workflows. It is built for children and the families or educators supporting their practice.

> **Scope and safety:** Nexora is a practice and learning-support project, not a diagnostic tool. Activity scores, estimates, AI-generated text, and handwriting-model predictions are informational only; they are not clinical findings.

## What it does

- **Interactive practice:** Number-sense activities, attention and response games, reading practice, and Ocean Explorer, a 10-round letter-finding game.
- **Progress tracking:** Save selected activity and reading measures, review session history, and export supported records as CSV.
- **Optional AI explanations:** Generate practice observations and suggestions from selected activity data using Google Gemini. These explanations are not diagnoses.
- **Handwriting image inference:** Send an image through the API to a separate FastAPI/PyTorch service for a model prediction.
- **Support directory:** Browse providers by support area, with verified database entries and source-linked public listings.

## How it is put together

```text
Next.js / React frontend
          │
          ▼
Express / TypeScript API ───── PostgreSQL
          │
          ├── Google Gemini (optional activity explanations)
          └── FastAPI / PyTorch (optional handwriting inference)
```

The frontend is a Next.js Pages Router application. The Express API serves the application routes and uses PostgreSQL for supported data workflows. The handwriting model runs as a separate Python service; its model weights and service configuration are not included as a ready-to-run deployment.

## Tech stack

| Area | Technologies |
| --- | --- |
| Frontend | Next.js 14, React 18, TypeScript, Tailwind CSS |
| API | Node.js, Express, TypeScript |
| Persistence | PostgreSQL (`pg`); database configuration supports a Supabase-hosted PostgreSQL instance |
| Optional AI | Google Gemini |
| Optional image inference | Python, FastAPI, PyTorch, torchvision |

## Run locally

### Prerequisites

- Node.js and npm
- A PostgreSQL database and a valid connection string
- Python and the ML service dependencies only if you want to run handwriting inference

### 1. Configure the API

In a terminal:

```bash
cd backend
npm install
```

Create `backend/.env` and set at least:

```env
PORT=5000
DATABASE_URL=your_postgresql_connection_string
```

Apply the required SQL migrations from [`backend/migrations`](backend/migrations) to your database. Add `GEMINI_API_KEY` to enable Gemini-backed explanations. Add `ML_SERVICE_URL` only when a handwriting inference service is available. Keep credentials in environment files; do not commit them.

Start the API:

```bash
npm run dev
```

The API listens on `http://localhost:5000`.

### 2. Configure and run the web app

In a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Development commands

Run these from the relevant directory:

| Directory | Command | Purpose |
| --- | --- | --- |
| `frontend` | `npm run dev` | Start the Next.js development server |
| `frontend` | `npm run build` | Build the frontend |
| `frontend` | `npm run lint` | Run the frontend linter |
| `backend` | `npm run dev` | Start the API with automatic reload |
| `backend` | `npm run build` | Compile the TypeScript API |
| `backend` | `npm start` | Start the compiled API |
| `backend` | `npm run lint` | Run the backend linter |

## Current implementation status

The repository includes working activity and selected progress-recording flows, including reading progress, Ocean Explorer, number-sense and attention reports, the therapist directory, and the handwriting API proxy.

Some broader platform features are **not complete**: authentication and task API routes currently return placeholder responses, and the dashboard is a presentational placeholder. Gemini explanations require an API key; handwriting inference requires a separately configured service and model weights. Review the [project synopsis](docs/PROJECT_SYNOPSIS.md) for a feature-by-feature implementation overview, data notes, and known limitations.

## Responsible use

Nexora's activities are intended to support practice and discussion, not to screen for or diagnose learning differences. The repository does not establish clinical validation, formal learning-outcome evaluation, or benchmark accuracy for the handwriting classifier. Some workflows process children's activity data and guardian contact details; configure and review the deployed database, access controls, retention, and privacy notices appropriately.

## Project documentation

- [Project synopsis](docs/PROJECT_SYNOPSIS.md) — features, architecture, data flows, implementation status, and limitations
- [Frontend README](frontend/README.md)
- [Backend README](backend/README.md)
- [ML service README](ml-service/README.md)
- [Setup guide](SETUP_GUIDE.md)
