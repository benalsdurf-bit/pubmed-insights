/**
 * Enhanced Patient Journey Module
 *
 * Extends the basic patient journey data model with:
 * - Stage-based timeline with ordered stages
 * - Timing ranges (min/max duration per stage)
 * - Decision points with options and outcomes
 * - Care transitions and coordination gaps
 * - Breakout flags for interactive touchpoints
 * - PMID evidence linking per stage
 */

const { BigQuery } = require('@google-cloud/bigquery');
const { VertexAI } = require('@google-cloud/vertexai');
const { JOURNEY_STAGES, extractEmotionalArc, searchEmotionalContent } = require('./emotional-arc');
require('dotenv').config();

const PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT;
const LOCATION = 'us-central1';

const bigquery = new BigQuery({ projectId: PROJECT_ID });
const vertexAI = new VertexAI({ project: PROJECT_ID, location: LOCATION });
const model = vertexAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });

// Breakout types that can be flagged per stage
const BREAKOUT_TYPES = {
  symptom_onset: ['symptom_checker', 'self_assessment'],
  care_seeking: ['provider_finder', 'preparation_guide'],
  diagnostic_workup: ['test_comparison', 'timeline_tracker'],
  diagnosis: ['evidence_quality', 'second_opinion_guide'],
  treatment_initiation: ['treatment_comparison', 'side_effect_tracker'],
  treatment_optimization: ['adherence_tracker', 'switch_decision_tool'],
  maintenance: ['care_gap_analysis', 'monitoring_schedule'],
  relapse: ['risk_factors', 'early_warning_signs']
};

/**
 * Search for comprehensive journey papers
 */
async function searchJourneyPapers(condition, limit = 40) {
  const journeyKeywords = [
    'diagnosis', 'treatment', 'management', 'outcomes', 'follow-up',
    'clinical pathway', 'care pathway', 'patient journey', 'disease course',
    'prognosis', 'recurrence', 'relapse', 'remission', 'guidelines'
  ];

  const keywordCondition = journeyKeywords.map(kw =>
    `LOWER(article_text) LIKE '%${kw}%'`
  ).join(' OR ');

  const query = `
    SELECT
      pmc_id,
      pmid,
      title,
      author,
      article_citation,
      SUBSTR(article_text, 1, 12000) as article_text,
      pmc_link,
      last_updated
    FROM \`bigquery-public-data.pmc_open_access_commercial.articles\`
    WHERE LOWER(article_text) LIKE '%${condition.toLowerCase()}%'
      AND (${keywordCondition})
      AND (retracted IS NULL OR retracted != 'yes')
    ORDER BY last_updated DESC
    LIMIT ${limit}
  `;

  console.log(`\n🔍 Searching for journey-related papers on: ${condition}`);

  const startTime = Date.now();
  const [job] = await bigquery.createQueryJob({ query });
  const [rows] = await job.getQueryResults();
  const duration = ((Date.now() - startTime) / 1000).toFixed(1);

  console.log(`   Found ${rows.length} papers in ${duration}s`);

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

  // Pre-clean before first attempt
  // 1. Remove control characters (newlines in strings cause issues)
  jsonStr = jsonStr.replace(/[\x00-\x1F\x7F]/g, (match) => {
    if (match === '\n' || match === '\r' || match === '\t') return ' ';
    return '';
  });

  // 2. Fix smart quotes
  jsonStr = jsonStr.replace(/[""]/g, '"').replace(/['']/g, "'");

  // 3. Remove trailing commas before } or ]
  jsonStr = jsonStr.replace(/,(\s*[}\]])/g, '$1');

  // Try direct parse first
  try {
    return JSON.parse(jsonStr);
  } catch (firstError) {
    console.log('   First JSON parse failed, attempting deeper cleanup...');
    console.log('   Error:', firstError.message);

    // More aggressive cleanup
    // 4. Fix unescaped newlines inside strings
    jsonStr = jsonStr.replace(/"([^"]*)\n([^"]*)"/g, '"$1 $2"');

    // 5. Fix arrays with missing commas between elements
    jsonStr = jsonStr.replace(/"\s*"/g, '", "');
    jsonStr = jsonStr.replace(/}\s*{/g, '}, {');
    jsonStr = jsonStr.replace(/]\s*\[/g, '], [');

    // 6. Fix double commas
    jsonStr = jsonStr.replace(/,\s*,/g, ',');

    // 7. Remove any BOM or zero-width characters
    jsonStr = jsonStr.replace(/[\uFEFF\u200B-\u200D\u2060]/g, '');

    try {
      return JSON.parse(jsonStr);
    } catch (secondError) {
      console.error('   Second cleanup failed:', secondError.message);

      // Last resort: try to find a valid JSON subset
      // Start from beginning and find where it breaks
      let depth = 0;
      let inString = false;
      let escape = false;
      let validEnd = -1;

      for (let i = 0; i < jsonStr.length; i++) {
        const char = jsonStr[i];

        if (escape) {
          escape = false;
          continue;
        }

        if (char === '\\' && inString) {
          escape = true;
          continue;
        }

        if (char === '"' && !escape) {
          inString = !inString;
          continue;
        }

        if (!inString) {
          if (char === '{' || char === '[') depth++;
          else if (char === '}' || char === ']') {
            depth--;
            if (depth === 0) {
              validEnd = i;
              break;
            }
          }
        }
      }

      if (validEnd > 0) {
        try {
          const truncated = jsonStr.substring(0, validEnd + 1);
          console.log('   Trying truncated JSON at position', validEnd);
          return JSON.parse(truncated);
        } catch (e) {
          console.error('   Truncated parse also failed');
        }
      }

      throw new Error(`Invalid JSON response: ${secondError.message}`);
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
        contents: [{ role: 'user', parts: [{ text: prompt + '\n\nIMPORTANT: Respond with valid JSON only. No markdown, no code fences, no explanatory text. Ensure all strings are properly escaped.' }] }],
        generationConfig: {
          maxOutputTokens: 8192,
          temperature: 0.2  // Lower temperature for more consistent JSON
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
 * Extract enhanced journey data from papers
 */
async function extractEnhancedJourney(condition, papers) {
  console.log('\n🛤️  Extracting enhanced patient journey...');

  // Reduce paper context to prevent token overload
  const paperContext = papers.slice(0, 10).map((p, i) =>
    `[${i + 1}] ${p.title} (PMID: ${p.pmid || 'N/A'})\n${(p.article_text || '').substring(0, 2000)}`
  ).join('\n---\n');

  const prompt = `Create a patient journey map for ${condition} based on this research:

${paperContext}

Return COMPACT JSON (no extra whitespace). Include 4-6 relevant stages from: symptom_onset, care_seeking, diagnostic_workup, diagnosis, treatment_initiation, treatment_optimization, maintenance, relapse.

{
  "condition": "${condition}",
  "conditionCategory": "category",
  "chronicityPattern": "acute/chronic/relapsing-remitting",
  "journeyNote": "Brief note that experiences vary",
  "journeyStages": [
    {
      "stageId": "stage_id",
      "stageName": "Stage Name",
      "stageOrder": 1,
      "description": "What happens at this stage",
      "whatPatientsReport": "What patients commonly describe",
      "timing": {"typicalRange": "X-Y weeks", "variabilityNote": "Why it varies"},
      "clinicalMarkers": {"symptoms": ["symptom1", "symptom2"]},
      "whenToSeekCare": {"urgentSigns": ["sign1"], "actionGuidance": "What to do"},
      "conversationsToHave": [{"topic": "Discussion topic", "questionsToAsk": ["question1"]}],
      "accessBarriers": {"barriersForThisStage": ["barrier1"], "workarounds": ["tip1"]},
      "caregiverImpact": {"burden": "Impact on family", "howToHelp": "How to support"},
      "supportingEvidence": {"pmids": ["12345"], "evidenceQuality": "moderate"}
    }
  ],
  "uncertaintyAcknowledgment": {
    "whatWeKnowWell": ["area1"],
    "whatWeKnowLess": ["area2"],
    "individualVariation": "Experiences vary significantly"
  },
  "metadata": {"dataQuality": "moderate", "limitationsNote": "Limitations"}
}

RULES: Use ranges not point estimates. Be concise. Skip non-applicable stages. Max 6 stages.`;

  const journeyData = await askGeminiJSON(prompt);

  // Add generation metadata
  journeyData.generatedAt = new Date().toISOString();
  journeyData.paperCount = papers.length;
  journeyData.availableStages = JOURNEY_STAGES;
  journeyData.availableBreakouts = BREAKOUT_TYPES;

  return journeyData;
}

/**
 * Build complete journey profile including emotional arc
 */
async function buildCompleteJourney(condition) {
  console.log('\n🏥 BUILDING COMPLETE PATIENT JOURNEY');
  console.log('='.repeat(60));
  console.log(`Condition: ${condition}\n`);

  // Fetch papers for both journey structure and emotional content
  const [journeyPapers, emotionalPapers] = await Promise.all([
    searchJourneyPapers(condition),
    searchEmotionalContent(condition)
  ]);

  if (journeyPapers.length === 0) {
    throw new Error(`No papers found for condition: ${condition}`);
  }

  // Extract journey structure and emotional arc in parallel
  const [journeyData, emotionalData] = await Promise.all([
    extractEnhancedJourney(condition, journeyPapers),
    emotionalPapers.length > 0 ? extractEmotionalArc(condition, emotionalPapers) : null
  ]);

  // Merge emotional data into journey stages
  if (emotionalData && emotionalData.emotionalArc) {
    journeyData.journeyStages = journeyData.journeyStages.map(stage => {
      const emotionalStage = emotionalData.emotionalArc.find(e => e.stageId === stage.stageId);
      if (emotionalStage) {
        stage.emotional = {
          stressLevel: emotionalStage.stressLevel,
          stressDescription: emotionalStage.stressDescription,
          primaryEmotions: emotionalStage.primaryEmotions,
          emotionIntensity: emotionalStage.emotionIntensity,
          copingChallenges: emotionalStage.copingChallenges,
          patientQuotes: emotionalStage.patientQuotes,
          narrativeSummary: emotionalStage.narrativeSummary
        };
      }
      return stage;
    });

    journeyData.emotionalSummary = {
      overallThemes: emotionalData.overallEmotionalThemes,
      peaks: emotionalData.emotionalPeaks,
      nadirs: emotionalData.emotionalNadirs,
      turningPoints: emotionalData.turningPoints
    };
  }

  return journeyData;
}

/**
 * Format journey for React Flow visualization
 */
function formatForReactFlow(journey) {
  const nodes = journey.journeyStages.map((stage, index) => ({
    id: stage.stageId,
    type: 'stageNode',
    position: { x: index * 250, y: 100 },
    data: {
      stageId: stage.stageId,
      stageName: stage.stageName,
      stageOrder: stage.stageOrder,
      description: stage.description,
      timing: stage.timing,
      clinicalMarkers: stage.clinicalMarkers,
      decisionPoints: stage.decisionPoints,
      careTransitions: stage.careTransitions,
      emotional: stage.emotional,
      breakoutFlags: stage.breakoutFlags,
      breakoutContent: stage.breakoutContent,
      evidence: stage.supportingEvidence
    }
  }));

  const edges = [];
  for (let i = 0; i < journey.journeyStages.length - 1; i++) {
    const currentStage = journey.journeyStages[i];
    const nextStage = journey.journeyStages[i + 1];

    edges.push({
      id: `${currentStage.stageId}-${nextStage.stageId}`,
      source: currentStage.stageId,
      target: nextStage.stageId,
      type: 'transitionEdge',
      label: currentStage.timing?.typicalDuration || '',
      data: {
        timing: currentStage.timing,
        transitions: currentStage.careTransitions
      }
    });
  }

  // Add relapse loop if applicable
  if (journey.chronicityPattern === 'relapsing-remitting' || journey.chronicityPattern === 'relapsing') {
    const relapseStage = journey.journeyStages.find(s => s.stageId === 'relapse');
    const treatmentStage = journey.journeyStages.find(s => s.stageId === 'treatment_initiation');

    if (relapseStage && treatmentStage) {
      edges.push({
        id: 'relapse-loop',
        source: 'relapse',
        target: 'treatment_initiation',
        type: 'transitionEdge',
        animated: true,
        style: { stroke: '#ef4444' },
        label: 'Recurrence',
        data: { isRelapseLoop: true }
      });
    }
  }

  return {
    nodes,
    edges,
    metadata: {
      condition: journey.condition,
      chronicityPattern: journey.chronicityPattern,
      overallTimeline: journey.overallTimeline,
      careGaps: journey.careGaps,
      criticalPathways: journey.criticalPathways
    }
  };
}

// Export functions
module.exports = {
  JOURNEY_STAGES,
  BREAKOUT_TYPES,
  searchJourneyPapers,
  extractEnhancedJourney,
  buildCompleteJourney,
  formatForReactFlow
};

// CLI usage
if (require.main === module) {
  const condition = process.argv[2] || 'recurrent pericarditis';

  (async () => {
    try {
      const journey = await buildCompleteJourney(condition);

      // Display summary
      console.log('\n📋 JOURNEY SUMMARY');
      console.log('='.repeat(60));
      console.log(`Condition: ${journey.condition}`);
      console.log(`Category: ${journey.conditionCategory}`);
      console.log(`Pattern: ${journey.chronicityPattern}`);

      if (journey.overallTimeline) {
        console.log(`\nTimeline:`);
        console.log(`  Symptom to Diagnosis: ${journey.overallTimeline.symptomTodiagnosis?.typical || 'N/A'}`);
        console.log(`  Diagnosis to Treatment: ${journey.overallTimeline.diagnosisToTreatment?.typical || 'N/A'}`);
      }

      console.log('\n🛤️  JOURNEY STAGES:');
      journey.journeyStages.forEach((stage, i) => {
        const stressBar = stage.emotional?.stressLevel
          ? '█'.repeat(stage.emotional.stressLevel) + '░'.repeat(5 - stage.emotional.stressLevel)
          : '?????';
        console.log(`\n${i + 1}. ${stage.stageName}`);
        console.log(`   Duration: ${stage.timing?.typicalDuration || 'N/A'}`);
        console.log(`   Stress: [${stressBar}]`);
        console.log(`   Breakouts: ${stage.breakoutFlags?.join(', ') || 'none'}`);
        console.log(`   Evidence: ${stage.supportingEvidence?.pmids?.length || 0} PMIDs`);
      });

      if (journey.careGaps && journey.careGaps.length > 0) {
        console.log('\n⚠️  CARE GAPS:');
        journey.careGaps.forEach((gap, i) => {
          console.log(`${i + 1}. ${gap.gapLocation}: ${gap.gapDescription}`);
        });
      }

      // Save to file
      const fs = require('fs');
      const filename = `journey-${condition.replace(/\s+/g, '-')}-${Date.now()}.json`;
      fs.writeFileSync(filename, JSON.stringify(journey, null, 2));
      console.log(`\n💾 Saved to: ${filename}`);

      // Also save React Flow format
      const flowData = formatForReactFlow(journey);
      const flowFilename = `journey-flow-${condition.replace(/\s+/g, '-')}-${Date.now()}.json`;
      fs.writeFileSync(flowFilename, JSON.stringify(flowData, null, 2));
      console.log(`💾 React Flow format saved to: ${flowFilename}`);

    } catch (error) {
      console.error('Error:', error.message);
      process.exit(1);
    }
  })();
}
