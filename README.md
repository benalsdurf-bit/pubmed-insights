# PubMed Research Assistant

An AI-powered medical literature analysis tool that combines BigQuery's PubMed Central dataset with Vertex AI (Gemini) to deliver structured insights for healthcare strategy and research.

## What It Does

1. **Paper Quality Scoring** - Ranks papers by journal impact factor, study type, and reference count (0-100 points)
2. **Condition Profiling** - Builds structured profiles including patient journey, research landscape, and tech opportunities
3. **Comparable Condition Analysis** - Identifies similar conditions and finds transferable innovations
4. **Evidence Gap Analysis** - Systematically identifies gaps in populations, outcomes, interventions studied
5. **Interactive Q&A** - Ask follow-up questions grounded in the literature

## Setup
```bash
cd backend
npm install
gcloud auth application-default login
echo "GOOGLE_CLOUD_PROJECT=your-project-id" > .env
node research-assistant-v2.js
```

## Usage
```
Enter condition to analyze: ulcerative colitis

Commands:
  compare <condition>  - Deep comparison with another condition
  gaps                 - Analyze evidence gaps
  quality              - Show paper quality rankings
  ask <question>       - Ask a specific question
  export               - Export findings to JSON
  quit                 - Exit
```

## Tech Stack

- BigQuery (PMC Open Access dataset - 3M+ papers)
- Vertex AI Gemini
- Node.js

## License

MIT
