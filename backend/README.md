# PubMed Research Assistant

An AI-powered medical literature analysis tool that combines BigQuery's PubMed Central dataset with Vertex AI (Gemini) to deliver structured insights for healthcare strategy and research.

## What It Does

This tool goes beyond simple literature search by providing:

1. **Intelligent Paper Quality Scoring** - Ranks papers using a multi-factor scoring system (0-100 points):
   - Journal Impact Factor (0-40 pts) - extracted from citations, with AI estimation for unknown journals
   - Study Type (0-35 pts) - systematic reviews and RCTs score higher than case reports
   - Reference Count (0-25 pts) - adjusts expectations based on study type

2. **Condition Profiling** - Builds structured profiles including:
   - Patient journey (onset, diagnostic pathway, treatment sequence)
   - Research landscape (maturity level, dominant study types, gaps)
   - Technology landscape (current solutions, emerging tech, whitespace opportunities)

3. **Comparable Condition Analysis** - Identifies similar conditions and performs deep comparisons to find:
   - Transferable innovations from more advanced therapeutic areas
   - Cautionary lessons from what didn't work elsewhere
   - Benchmark metrics for goal-setting

4. **Evidence Gap Analysis** - Systematically identifies gaps in:
   - Populations studied
   - Outcomes measured
   - Interventions tested
   - Settings researched
   - Head-to-head comparisons

5. **Interactive Q&A** - Ask follow-up questions grounded in the retrieved literature

## Use Case

Built for healthcare strategy consultants, biotech market researchers, and medical affairs teams who need to quickly understand:
- What does the research say about a condition?
- Where are the evidence gaps and opportunities?
- What can we learn from comparable conditions?
- What's the quality of the evidence base?

## Architecture

```
┌─────────────────┐     ┌─────────────────┐     ┌─────────────────┐
│   BigQuery      │     │   Vertex AI     │     │   Node.js       │
│   PMC Dataset   │────▶│   Gemini        │────▶│   CLI App       │
│   (3M+ papers)  │     │   (Analysis)    │     │   (Interactive) │
└─────────────────┘     └─────────────────┘     └─────────────────┘
```

**Data Source**: `bigquery-public-data.pmc_open_access_commercial.articles`
- ~3 million open-access papers from PubMed Central
- Fields: title, author, article_text, article_citation, pmid, pmc_id, pmc_link

**AI Model**: Gemini 2.0 Flash Lite via Vertex AI
- Condition profiling
- Impact factor estimation for unknown journals
- Evidence synthesis and gap analysis

## Setup

### Prerequisites

- Node.js 18+
- Google Cloud account with:
  - BigQuery API enabled
  - Vertex AI API enabled
  - Application Default Credentials configured

### Installation

```bash
# Clone the repo
git clone https://github.com/YOUR_USERNAME/pubmed-insights.git
cd pubmed-insights/backend

# Install dependencies
npm install

# Authenticate with GCP
gcloud auth application-default login

# Create .env file
echo "GOOGLE_CLOUD_PROJECT=your-project-id" > .env
```

### Running

```bash
node research-assistant-v2.js
```

## Usage

### Guided Workflow

When you start the tool, it walks you through:

1. **Enter a condition** → e.g., "recurrent pericarditis"
2. **Auto-generates profile** → Patient journey, research landscape, tech opportunities
3. **Identifies comparable conditions** → With paper counts as research maturity proxy
4. **Interactive commands** → Deep dive into specific areas

### Interactive Commands

| Command | Description |
|---------|-------------|
| `compare <condition>` | Deep comparison with another condition |
| `gaps` | Analyze evidence gaps |
| `quality` | Show paper quality rankings |
| `ask <question>` | Ask a specific question about the literature |
| `focus <keywords>` | Search with additional keywords |
| `export` | Export findings to JSON |
| `quit` | Exit |

### Example Session

```
Enter condition to analyze: ulcerative colitis

📚 STAGE 1: Gathering research and building profile...
🔍 Searching for: ulcerative colitis
   Found 50 papers in 2.8s

📊 Scoring paper quality...
📊 Estimating impact factors for 15 unknown journals...

📋 CONDITION PROFILE: ULCERATIVE COLITIS
================================================================================
Category: Gastroenterology/Autoimmune

--- Patient Journey ---
Onset: Bloody diarrhea, abdominal pain, urgency - often in young adults
Diagnostic pathway: Colonoscopy with biopsy, stool studies, inflammatory markers
Treatment sequence: 5-ASA → Corticosteroids → Immunomodulators → Biologics → Surgery

--- Research Landscape ---
Maturity: Mature with active innovation
Dominant study types: RCTs, prospective cohorts, registry studies
Key gaps: Biomarkers for treatment response, personalized therapy selection

> gaps

🔍 EVIDENCE GAP ANALYSIS: ulcerative colitis
================================================================================

👥 Population Gaps (who is NOT studied):
   1. Elderly-onset UC (>60 years) [high] → commercial
   2. Patients with multiple comorbidities [medium] → clinical

📊 Outcome Gaps (what is NOT measured):
   1. Long-term mucosal healing durability [high] - matters to: payers, clinicians
   2. Work productivity and disability impact [medium] - matters to: employers, payers

> compare crohn's disease

🔬 Deep comparison: ulcerative colitis vs crohn's disease
...
```

## File Structure

```
pubmed-insights/
├── backend/
│   ├── paper-scoring.js        # Quality scoring module
│   ├── research-assistant-v2.js # Main interactive tool
│   ├── search-pubmed.js        # Basic search script
│   ├── generate-insights.js    # One-shot insight generator
│   ├── package.json
│   └── .env                    # (not committed)
└── README.md
```

## Paper Scoring Details

### Journal Impact Factor (0-40 points)

The tool maintains a lookup table of ~70 high-impact journals with 2024 impact factors. For unknown journals, it uses Gemini to estimate based on journal reputation, field, and publisher.

| IF Range | Points |
|----------|--------|
| ≥50 | 40 |
| ≥20 | 35 |
| ≥10 | 28 |
| ≥5 | 20 |
| ≥2 | 12 |
| Unknown | 10 |

### Study Type Hierarchy (0-35 points)

| Study Type | Points |
|------------|--------|
| Systematic review / Meta-analysis | 35 |
| Randomized controlled trial | 32 |
| Clinical guidelines | 30 |
| Clinical trial (Phase 2/3) | 26-28 |
| Prospective cohort | 24 |
| Retrospective / Observational | 16 |
| Case series | 10 |
| Case report | 6 |
| Editorial / Letter | 4 |

### Reference Count (0-25 points)

Adjusts based on study type - reviews need more references to score high:

| Paper Type | References | Points |
|------------|------------|--------|
| Regular | 40+ | 25 |
| Regular | 20+ | 18 |
| Review | 100+ | 25 |
| Review | 50+ | 18 |

## Roadmap / Future Improvements

- [ ] Semantic search using BigQuery ML embeddings
- [ ] Citation network analysis
- [ ] Temporal trend analysis (how research focus changes over time)
- [ ] Web frontend (React)
- [ ] Integration with FHIR dashboard for clinical decision support
- [ ] Batch processing for multiple conditions
- [ ] PDF export of reports

## Related Projects

- [FHIR Dashboard](https://github.com/YOUR_USERNAME/fhir-dashboard) - Patient data visualization with FHIR

## License

MIT

## Acknowledgments

- Google BigQuery Public Datasets (PMC Open Access)
- Vertex AI / Gemini
- Built as a learning project for healthcare AI applications
