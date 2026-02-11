# PubMed Insights

An AI-powered medical literature analysis tool that combines BigQuery's PubMed Central dataset with Vertex AI (Gemini) to deliver structured insights and **interactive visualizations** for healthcare strategy and research.

## Features

### Backend (CLI + API)

1. **Paper Quality Scoring** - Ranks papers by journal impact factor, study type, and reference count (0-100 points)
2. **Condition Profiling** - Builds structured profiles including patient journey, research landscape, and tech opportunities
3. **Comparable Condition Analysis** - Identifies similar conditions and finds transferable innovations
4. **Evidence Gap Analysis** - Systematically identifies gaps in populations, outcomes, interventions studied
5. **Interactive Q&A** - Ask follow-up questions grounded in the literature

### New: Enhanced Patient Journey Mapping

6. **Stage-Based Journey Model** - 8-stage patient journey from symptom onset through maintenance
7. **Emotional Arc Extraction** - Patient stress levels, emotions, and coping challenges per stage
8. **Cross-Condition Comparison** - Compare emotional arcs across similar conditions
9. **REST API** - Full API access for frontend integration

### New: Visualization Frontend

10. **Interactive Journey Canvas** - React Flow-based node diagram with clickable stages
11. **Emotional Arc Charts** - D3-powered stress level visualization with emotion overlays
12. **Stage Detail Panel** - Deep-dive into timing, decisions, transitions, and evidence
13. **Breakout Infographics** - Treatment comparison, evidence quality radar, care gap matrix
14. **Cross-Condition Comparison** - Side-by-side emotional arc analysis

## Project Structure

```
pubmed-insights/
├── backend/
│   ├── server.js              # Express API server
│   ├── enhanced-journey.js    # Enhanced journey extraction
│   ├── emotional-arc.js       # Emotional arc extraction
│   ├── research-assistant-v2.js  # Original CLI tool
│   ├── generate-insights.js   # Insight generation
│   └── paper-scoring.js       # Paper quality scoring
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── journey/       # JourneyCanvas, StageNode, TransitionEdge
│   │   │   ├── panels/        # StageDetailPanel
│   │   │   └── breakouts/     # Charts and infographics
│   │   ├── api/               # API client
│   │   └── hooks/             # Custom React hooks
│   └── package.json
└── README.md
```

## Setup

### Prerequisites

- Node.js 18+
- Google Cloud Project with BigQuery and Vertex AI enabled
- `gcloud` CLI authenticated

### Backend Setup

```bash
cd backend
npm install

# Configure Google Cloud credentials
gcloud auth application-default login
echo "GOOGLE_CLOUD_PROJECT=your-project-id" > .env
```

### Frontend Setup

```bash
cd frontend
npm install
```

## Usage

### Option 1: Interactive CLI

```bash
cd backend
node research-assistant-v2.js

# Enter condition to analyze: recurrent pericarditis
# Commands: compare, gaps, quality, ask, export, quit
```

### Option 2: API Server + Frontend

**Terminal 1 - Start Backend:**
```bash
cd backend
npm start
# Server running on http://localhost:3001
```

**Terminal 2 - Start Frontend:**
```bash
cd frontend
npm run dev
# App running on http://localhost:5173
```

Then open http://localhost:5173 and search for a condition.

### Option 3: API Only

```bash
cd backend
npm start

# Test endpoints:
curl http://localhost:3001/api/health
curl http://localhost:3001/api/journey/pericarditis?format=reactflow
curl http://localhost:3001/api/emotional-arc/pericarditis
curl "http://localhost:3001/api/compare-arcs?conditions=pericarditis,myocarditis"
```

## API Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /api/health` | Health check |
| `GET /api/journey/:condition` | Full journey data |
| `GET /api/journey/:condition?format=reactflow` | Journey formatted for React Flow |
| `GET /api/journey/:condition/stages` | Stage list only |
| `GET /api/journey/:condition/stage/:stageId` | Single stage details |
| `GET /api/emotional-arc/:condition` | Emotional arc data |
| `GET /api/compare-arcs?conditions=a,b,c` | Cross-condition comparison |
| `GET /api/stages` | Reference: all stage definitions |
| `GET /api/emotions` | Reference: emotion categories |

## Journey Stage Model

| Stage | Description |
|-------|-------------|
| `symptom_onset` | Initial presentation of symptoms |
| `care_seeking` | First provider contact |
| `diagnostic_workup` | Testing and evaluation phase |
| `diagnosis` | Confirmation of condition |
| `treatment_initiation` | First-line therapy begins |
| `treatment_optimization` | Adjustments and switches |
| `maintenance` | Long-term management |
| `relapse` | Recurrence handling (if applicable) |

Each stage includes:
- **Timing** - Duration ranges and variability factors
- **Clinical Markers** - Symptoms, signs, red flags
- **Decision Points** - Key choices with options and outcomes
- **Care Transitions** - Handoffs and coordination gaps
- **Emotional State** - Stress level, primary emotions, coping challenges
- **Evidence** - Supporting PMIDs and quality assessment

## Tech Stack

### Backend
- Node.js + Express
- BigQuery (PMC Open Access dataset - 3M+ papers)
- Vertex AI Gemini

### Frontend
- React 19 + Vite
- React Flow (@xyflow/react)
- D3.js
- Recharts
- Tailwind CSS
- Lucide React icons

## Example Output

When you search for "recurrent pericarditis":

1. **Journey Canvas** - Visual flow diagram showing all 8 stages with stress indicators
2. **Emotional Arc** - Line chart showing stress levels across the journey
3. **Stage Details** - Click any stage for timing, decisions, transitions, and evidence
4. **Comparison Mode** - Compare against myocarditis, lupus, or other conditions

## License

MIT
