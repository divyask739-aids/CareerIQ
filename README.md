# CareerIQ – AI-Powered Resume Intelligence & Optimization Platform

CareerIQ is a full-stack resume intelligence platform that helps users upload resumes, extract and review structured content, run explainable quality analysis, visualize weak areas, improve wording, match a job description, edit/export resumes, and compare versions.

> **Scope note:** CareerIQ is focused exclusively on resume intelligence (analysis, optimization, editing, export). It does not include job portals, interview simulators, roadmaps, or learning modules.

## Tech Stack

**Frontend**
- React + TypeScript + Vite
- Tailwind CSS
- Framer Motion
- Recharts
- Lucide React

**Backend**
- Python + FastAPI
- SQLAlchemy ORM
- PostgreSQL (recommended) / SQLite (default local fallback)
- JWT auth (python-jose) + bcrypt password hashing

**Resume/NLP Processing**
- `pypdf` for PDF text extraction
- `python-docx` for DOCX extraction
- Rule-based/heuristic NLP analysis (transparent scoring)
- ReportLab for ATS-friendly PDF export

## Key Features

- **Resume upload & parsing** (PDF/DOCX), section detection, manual correction
- **AI/heuristic resume analysis** with overall + section scores and explanations
- **ATS compatibility report** (structure, headings, parseability, formatting, readability)
- **Resume heatmap** with clickable section insights
- **Content enhancer** (rule-based rewrites; does not invent metrics/experience)
- **Job description optimizer** (keyword overlap, missing keywords, section recommendations)
- **Resume editor** with live preview, section reorder/add/remove, version saves
- **Version comparison** (score/content/section deltas)
- **PDF export studio** (Classic/Modern/Minimal templates)
- **Analysis history** and user-isolated data

## Project Structure

```text
CAREERIQ/
  backend/
    app/
      main.py
      config.py
      database.py
      models/        # SQLAlchemy models
      schemas/       # Pydantic schemas
      routers/       # API routes (auth, resumes, history)
      services/      # parsing, analysis, ATS, quality, enhancer, matcher, PDF export
      utils/         # auth helpers
    tests/
    requirements.txt
  frontend/
    src/
      pages/         # Landing, Auth, Dashboard, Upload, Analysis, etc.
      components/    # Layout, ScoreRing
      lib/           # API client, auth, selected-resume store
  README.md
```

## Setup (Local Development)

### 1) Backend

```bash
cd backend
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Backend runs at `http://localhost:8000` (API docs at `/docs`).

### 2) Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` and proxies `/api` to `http://localhost:8000`.

## Configuration

Backend environment variables (optional):

- `SECRET_KEY` – JWT secret (set a strong value in production)
- `DATABASE_URL` – default is `sqlite:///./careeriq.db`
  - PostgreSQL example: `postgresql+psycopg2://user:password@localhost:5432/careeriq`
- `UPLOAD_DIR` – file storage directory (default: `backend/uploads`)
- `MAX_UPLOAD_MB` – max upload size (default: 8)

## Scoring Transparency

CareerIQ uses **explainable heuristic scoring** (not a black-box claim). The analysis report includes:
- per-section scores
- overall weighted score formula
- how each score was calculated
- strengths, weaknesses, and recommendations

**Important:** The score is a quality/compatibility indicator and **does not guarantee ATS selection or hiring outcomes**.

## Security & Data Handling

- Passwords are hashed with bcrypt.
- JWT-based authentication protects API routes.
- Resume data is scoped per user (ownership checks on all resume operations).
- Uploaded files are validated by extension/size and stored in per-user directories.
- Corrupt/unsupported documents are handled with user-facing errors.

## Tests

Basic API tests are included (auth + core upload/analyze flow).

```bash
cd backend
pytest -q
```

## Notes / Limitations

- PDF extraction quality depends on the document (scanned/image-only PDFs may extract poorly).
- Grammar/spelling checks are lightweight heuristics (not a full grammar engine).
- The content enhancer is rule-based and intentionally avoids inventing metrics or experience.
- For production, use PostgreSQL, a proper migration tool (Alembic), HTTPS, secure secret management, and object storage for files.
