/**
 * Emotional Arc Extraction Module
 *
 * Extracts emotional journey data from PubMed papers including:
 * - Stress levels per stage (1-5)
 * - Primary emotions (anxiety, frustration, hope, relief, etc.)
 * - Coping challenges
 * - Patient-reported emotional experiences
 *
 * Sources: Patient-reported outcomes, qualitative studies, survey research
 */

const { BigQuery } = require('@google-cloud/bigquery');
const { VertexAI } = require('@google-cloud/vertexai');
require('dotenv').config();

const PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT;
const LOCATION = 'us-central1';

const bigquery = new BigQuery({ projectId: PROJECT_ID });
const vertexAI = new VertexAI({ project: PROJECT_ID, location: LOCATION });
const model = vertexAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });

// Journey stage definitions
const JOURNEY_STAGES = [
  { id: 'symptom_onset', name: 'Symptom Onset', description: 'Initial presentation of symptoms' },
  { id: 'care_seeking', name: 'Care Seeking', description: 'First provider contact' },
  { id: 'diagnostic_workup', name: 'Diagnostic Workup', description: 'Testing and evaluation phase' },
  { id: 'diagnosis', name: 'Diagnosis', description: 'Confirmation of condition' },
  { id: 'treatment_initiation', name: 'Treatment Initiation', description: 'First-line therapy begins' },
  { id: 'treatment_optimization', name: 'Treatment Optimization', description: 'Adjustments and switches' },
  { id: 'maintenance', name: 'Maintenance', description: 'Long-term management' },
  { id: 'relapse', name: 'Relapse', description: 'Recurrence handling (if applicable)' }
];

// Emotion categories for classification
const EMOTION_CATEGORIES = [
  'anxiety', 'fear', 'frustration', 'anger', 'sadness', 'depression',
  'hope', 'relief', 'acceptance', 'uncertainty', 'isolation', 'empowerment'
];

/**
 * Search for papers with emotional/patient experience content
 */
async function searchEmotionalContent(condition, limit = 30) {
  const emotionalKeywords = [
    'patient experience', 'quality of life', 'emotional', 'psychological',
    'anxiety', 'depression', 'coping', 'burden', 'stress', 'fear',
    'patient-reported', 'PRO', 'qualitative', 'survey', 'interview'
  ];

  const keywordCondition = emotionalKeywords.map(kw =>
    `LOWER(article_text) LIKE '%${kw}%'`
  ).join(' OR ');

  const query = `
    SELECT
      pmc_id,
      pmid,
      title,
      author,
      article_citation,
      SUBSTR(article_text, 1, 10000) as article_text,
      pmc_link,
      last_updated
    FROM \`bigquery-public-data.pmc_open_access_commercial.articles\`
    WHERE LOWER(article_text) LIKE '%${condition.toLowerCase()}%'
      AND (${keywordCondition})
      AND (retracted IS NULL OR retracted != 'yes')
    ORDER BY last_updated DESC
    LIMIT ${limit}
  `;

  console.log(`\n🔍 Searching for emotional/patient experience papers on: ${condition}`);

  const startTime = Date.now();
  const [job] = await bigquery.createQueryJob({ query });
  const [rows] = await job.getQueryResults();
  const duration = ((Date.now() - startTime) / 1000).toFixed(1);

  console.log(`   Found ${rows.length} papers with emotional content in ${duration}s`);

  return rows;
}

/**
 * Clean and parse JSON from Gemini response
 */
function cleanAndParseJSON(text) {
  // Remove markdown code fences
  let jsonStr = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

  // Find the JSON object boundaries
  const start = jsonStr.indexOf('{');
  const end = jsonStr.lastIndexOf('}');
  if (start !== -1 && end !== -1) {
    jsonStr = jsonStr.substring(start, end + 1);
  }

  // Pre-clean
  jsonStr = jsonStr.replace(/[\x00-\x1F\x7F]/g, (m) => m === '\n' || m === '\t' ? ' ' : '');
  jsonStr = jsonStr.replace(/[""]/g, '"').replace(/['']/g, "'");
  jsonStr = jsonStr.replace(/,(\s*[}\]])/g, '$1');

  try {
    return JSON.parse(jsonStr);
  } catch (firstError) {
    console.log('   JSON parse failed, cleaning...');

    // More aggressive cleanup
    jsonStr = jsonStr.replace(/"([^"]*)\n([^"]*)"/g, '"$1 $2"');
    jsonStr = jsonStr.replace(/"\s*"/g, '", "');
    jsonStr = jsonStr.replace(/}\s*{/g, '}, {');
    jsonStr = jsonStr.replace(/,\s*,/g, ',');

    try {
      return JSON.parse(jsonStr);
    } catch (secondError) {
      // Find valid subset
      let depth = 0, inStr = false, esc = false, validEnd = -1;
      for (let i = 0; i < jsonStr.length; i++) {
        const c = jsonStr[i];
        if (esc) { esc = false; continue; }
        if (c === '\\' && inStr) { esc = true; continue; }
        if (c === '"') { inStr = !inStr; continue; }
        if (!inStr) {
          if (c === '{' || c === '[') depth++;
          else if (c === '}' || c === ']') { depth--; if (depth === 0) { validEnd = i; break; } }
        }
      }
      if (validEnd > 0) {
        try { return JSON.parse(jsonStr.substring(0, validEnd + 1)); } catch (e) {}
      }
      throw new Error(`Invalid JSON: ${secondError.message}`);
    }
  }
}

/**
 * Ask Gemini for JSON response
 */
async function askGeminiJSON(prompt, retries = 2) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const result = await model.generateContent({
        contents: [{ role: 'user', parts: [{ text: prompt + '\n\nIMPORTANT: Respond with valid JSON only. No markdown, no code fences. Ensure all strings are properly escaped.' }] }],
        generationConfig: {
          maxOutputTokens: 8192,
          temperature: 0.2
        }
      });

      const responseText = result.response.candidates[0].content.parts[0].text;
      return cleanAndParseJSON(responseText);
    } catch (error) {
      console.error(`   Attempt ${attempt + 1} failed:`, error.message);
      if (attempt === retries) {
        throw error;
      }
      console.log(`   Retrying...`);
    }
  }
}

/**
 * Extract emotional arc data from papers
 */
async function extractEmotionalArc(condition, papers) {
  console.log('\n🎭 Extracting emotional arc data...');

  // Reduce paper context for faster processing
  const paperContext = papers.slice(0, 8).map((p, i) =>
    `[${i + 1}] ${p.title} (PMID: ${p.pmid || 'N/A'})\n${(p.article_text || '').substring(0, 1500)}`
  ).join('\n---\n');

  const prompt = `Extract emotional journey data for ${condition} from this research. Return COMPACT JSON.

${paperContext}

Stages: symptom_onset, care_seeking, diagnostic_workup, diagnosis, treatment_initiation, treatment_optimization, maintenance, relapse
Emotions: anxiety, fear, frustration, hope, relief, uncertainty, isolation

{
  "condition": "${condition}",
  "emotionalArc": [
    {
      "stageId": "symptom_onset",
      "stageName": "Symptom Onset",
      "stressLevel": 4,
      "stressDescription": "Many patients describe this as overwhelming",
      "stressCategory": "high",
      "primaryEmotions": ["anxiety", "fear"],
      "narrativeSummary": "Brief description of emotional state",
      "copingChallenges": ["challenge1"],
      "supportingPMIDs": ["12345"]
    }
  ],
  "overallEmotionalThemes": ["theme1", "theme2"],
  "emotionalPeaks": [{"stageId": "diagnosis", "peakEmotion": "anxiety", "trigger": "why"}],
  "turningPoints": [{"fromStage": "diagnosis", "toStage": "treatment_initiation", "emotionalShift": "description"}],
  "metadata": {"dataQuality": "moderate", "gapsIdentified": ["gap1"]}
}

RULES: Include 4-6 stages with emotional data. Use stressLevel 1-5. Be concise. Skip stages without emotional data in papers.`;

  const emotionalData = await askGeminiJSON(prompt);

  // Add generation metadata
  emotionalData.generatedAt = new Date().toISOString();
  emotionalData.paperCount = papers.length;
  emotionalData.stages = JOURNEY_STAGES;

  return emotionalData;
}

/**
 * Compare emotional arcs across multiple conditions
 */
async function compareEmotionalArcs(conditions, arcDataArray) {
  console.log(`\n📊 Comparing emotional arcs across ${conditions.length} conditions...`);

  const arcSummaries = arcDataArray.map((arc, i) => ({
    condition: conditions[i],
    stages: arc.emotionalArc.map(s => ({
      stageId: s.stageId,
      stressLevel: s.stressLevel,
      primaryEmotions: s.primaryEmotions
    }))
  }));

  const prompt = `Compare the emotional journeys of patients with these conditions:

${JSON.stringify(arcSummaries, null, 2)}

Create a comparison analysis in JSON format:
{
  "conditions": ${JSON.stringify(conditions)},
  "comparison": {
    "stageByStageComparison": [
      {
        "stageId": "symptom_onset",
        "stageName": "Symptom Onset",
        "conditionStress": {
          "condition1": 4,
          "condition2": 3
        },
        "divergenceLevel": "high/medium/low",
        "divergenceExplanation": "Why emotions differ at this stage"
      }
    ],
    "overallPatterns": {
      "mostSimilarStages": ["stages where conditions have similar emotional profiles"],
      "mostDivergentStages": ["stages where conditions differ emotionally"],
      "sharedEmotionalThemes": ["emotions common across all conditions"],
      "uniqueEmotionalFactors": [
        {
          "condition": "condition name",
          "uniqueFactor": "what's emotionally unique about this condition"
        }
      ]
    },
    "peakStressComparison": {
      "earliestPeak": "condition that experiences peak stress earliest",
      "highestPeak": "condition with highest peak stress",
      "mostSustained": "condition with longest high-stress period"
    },
    "recoveryPatterns": {
      "fastestRecovery": "condition with quickest emotional recovery",
      "mostVariableRecovery": "condition with most unpredictable emotional course"
    },
    "interventionOpportunities": [
      {
        "stage": "stage_id",
        "opportunity": "where emotional support could help most",
        "affectedConditions": ["conditions that would benefit"]
      }
    ]
  },
  "visualizationData": {
    "chartType": "overlaid_area",
    "xAxis": "journey_stages",
    "yAxis": "stress_level_1_5",
    "series": [
      {
        "condition": "condition name",
        "dataPoints": [
          {"stage": "symptom_onset", "stress": 4, "primaryEmotion": "anxiety"}
        ]
      }
    ]
  }
}`;

  const comparison = await askGeminiJSON(prompt);
  comparison.generatedAt = new Date().toISOString();

  return comparison;
}

/**
 * Generate emotional arc for visualization
 */
function formatForVisualization(emotionalArc) {
  return {
    condition: emotionalArc.condition,
    dataPoints: emotionalArc.emotionalArc.map(stage => ({
      stageId: stage.stageId,
      stageName: stage.stageName,
      x: JOURNEY_STAGES.findIndex(s => s.id === stage.stageId),
      stress: stage.stressLevel,
      emotions: stage.primaryEmotions,
      emotionIntensity: stage.emotionIntensity,
      narrative: stage.narrativeSummary
    })),
    peaks: emotionalArc.emotionalPeaks,
    nadirs: emotionalArc.emotionalNadirs,
    turningPoints: emotionalArc.turningPoints
  };
}

// Export functions
module.exports = {
  JOURNEY_STAGES,
  EMOTION_CATEGORIES,
  searchEmotionalContent,
  extractEmotionalArc,
  compareEmotionalArcs,
  formatForVisualization
};

// CLI usage
if (require.main === module) {
  const condition = process.argv[2] || 'recurrent pericarditis';

  (async () => {
    try {
      console.log('\n🎭 EMOTIONAL ARC EXTRACTION');
      console.log('='.repeat(60));
      console.log(`Condition: ${condition}\n`);

      const papers = await searchEmotionalContent(condition);

      if (papers.length === 0) {
        console.log('No papers with emotional content found.');
        return;
      }

      const arc = await extractEmotionalArc(condition, papers);

      // Display summary
      console.log('\n📊 EMOTIONAL ARC SUMMARY');
      console.log('='.repeat(60));

      arc.emotionalArc.forEach(stage => {
        const stressBar = '█'.repeat(stage.stressLevel) + '░'.repeat(5 - stage.stressLevel);
        console.log(`\n${stage.stageName}`);
        console.log(`  Stress: [${stressBar}] ${stage.stressLevel}/5`);
        console.log(`  Emotions: ${stage.primaryEmotions.join(', ')}`);
        console.log(`  ${stage.narrativeSummary || ''}`);
      });

      // Save to file
      const fs = require('fs');
      const filename = `emotional-arc-${condition.replace(/\s+/g, '-')}-${Date.now()}.json`;
      fs.writeFileSync(filename, JSON.stringify(arc, null, 2));
      console.log(`\n💾 Saved to: ${filename}`);

    } catch (error) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  })();
}
