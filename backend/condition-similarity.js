/**
 * Condition Similarity Model
 *
 * Automatically finds comparable conditions based on journey characteristics.
 * Uses a multi-dimensional similarity scoring system.
 */

const { BigQuery } = require('@google-cloud/bigquery');
const { VertexAI } = require('@google-cloud/vertexai');
require('dotenv').config();

const PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT;
const LOCATION = 'us-central1';

const bigquery = new BigQuery({ projectId: PROJECT_ID });
const vertexAI = new VertexAI({ project: PROJECT_ID, location: LOCATION });
const model = vertexAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });

// Condition categories for classification
const CONDITION_CATEGORIES = [
  'cardiovascular', 'autoimmune', 'neurological', 'oncological',
  'respiratory', 'gastrointestinal', 'endocrine', 'infectious',
  'musculoskeletal', 'dermatological', 'psychiatric', 'rare_disease'
];

// Chronicity patterns
const CHRONICITY_PATTERNS = [
  'acute', 'chronic_stable', 'chronic_progressive',
  'relapsing_remitting', 'episodic', 'degenerative'
];

/**
 * Extract condition profile features for similarity matching
 */
async function extractConditionProfile(condition, journeyData) {
  console.log(`\n📊 Extracting similarity profile for: ${condition}`);

  // If we have journey data, extract features from it
  if (journeyData) {
    return extractFeaturesFromJourney(condition, journeyData);
  }

  // Otherwise, use AI to generate a profile
  return await generateConditionProfile(condition);
}

/**
 * Extract numerical features from journey data
 */
function extractFeaturesFromJourney(condition, journey) {
  const stages = journey.journeyStages || [];

  // Calculate timing features
  const timingScores = stages.map(s => {
    const timing = s.timing?.typicalDuration || '';
    return parseDurationToWeeks(timing);
  });

  // Calculate emotional arc features
  const emotionalScores = stages.map(s => s.emotional?.stressLevel || 3);
  const avgStress = emotionalScores.reduce((a, b) => a + b, 0) / emotionalScores.length;
  const peakStress = Math.max(...emotionalScores);
  const stressVariance = calculateVariance(emotionalScores);

  // Calculate complexity features
  const decisionPointCount = stages.reduce((sum, s) =>
    sum + (s.decisionPoints?.length || 0), 0);
  const careTransitionCount = stages.reduce((sum, s) =>
    sum + (s.careTransitions?.length || 0), 0);
  const careGapCount = journey.careGaps?.length || 0;

  // Chronicity encoding
  const chronicityIndex = CHRONICITY_PATTERNS.indexOf(
    journey.chronicityPattern?.toLowerCase().replace(/[- ]/g, '_') || 'chronic_stable'
  );

  return {
    condition,
    category: journey.conditionCategory || 'unknown',
    chronicityPattern: journey.chronicityPattern || 'unknown',
    features: {
      // Timing features (0-1 normalized)
      diagnosticDelay: normalizeValue(timingScores[2] || 4, 0, 52), // weeks to diagnosis
      totalJourneyLength: normalizeValue(timingScores.reduce((a, b) => a + b, 0), 0, 520),

      // Emotional features (0-1 normalized)
      avgStressLevel: normalizeValue(avgStress, 1, 5),
      peakStressLevel: normalizeValue(peakStress, 1, 5),
      emotionalVolatility: normalizeValue(stressVariance, 0, 4),

      // Complexity features (0-1 normalized)
      decisionComplexity: normalizeValue(decisionPointCount, 0, 20),
      careFragmentation: normalizeValue(careTransitionCount, 0, 15),
      careGapSeverity: normalizeValue(careGapCount, 0, 10),

      // Pattern encoding
      chronicityIndex: normalizeValue(chronicityIndex >= 0 ? chronicityIndex : 2, 0, 5),
    },
    rawMetrics: {
      stageCount: stages.length,
      avgStress,
      peakStress,
      decisionPointCount,
      careTransitionCount,
      careGapCount
    }
  };
}

/**
 * Generate condition profile using AI when journey data isn't available
 */
async function generateConditionProfile(condition) {
  const prompt = `Analyze the medical condition "${condition}" and provide a structured profile for comparison with other conditions.

Return JSON only:
{
  "condition": "${condition}",
  "category": "one of: cardiovascular, autoimmune, neurological, oncological, respiratory, gastrointestinal, endocrine, infectious, musculoskeletal, dermatological, psychiatric, rare_disease",
  "chronicityPattern": "one of: acute, chronic_stable, chronic_progressive, relapsing_remitting, episodic, degenerative",
  "characteristics": {
    "diagnosticDifficultyScore": 1-10,
    "treatmentComplexityScore": 1-10,
    "emotionalBurdenScore": 1-10,
    "careCoordinationNeed": 1-10,
    "patientAgencyLevel": 1-10,
    "symptomVisibility": 1-10,
    "prognosisUncertainty": 1-10,
    "lifestyleImpact": 1-10
  },
  "keyFeatures": ["3-5 defining characteristics"],
  "typicalPatientPopulation": "brief description",
  "similarConditionHints": ["3-5 conditions that share similar journey patterns"]
}`;

  try {
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: 2048, temperature: 0.2 }
    });

    let jsonStr = result.response.candidates[0].content.parts[0].text;
    jsonStr = jsonStr.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const start = jsonStr.indexOf('{');
    const end = jsonStr.lastIndexOf('}');
    if (start !== -1 && end !== -1) {
      jsonStr = jsonStr.substring(start, end + 1);
    }

    const profile = JSON.parse(jsonStr);

    // Convert to normalized features
    const chars = profile.characteristics;
    return {
      condition,
      category: profile.category,
      chronicityPattern: profile.chronicityPattern,
      features: {
        diagnosticDelay: normalizeValue(chars.diagnosticDifficultyScore, 1, 10),
        totalJourneyLength: normalizeValue(chars.treatmentComplexityScore, 1, 10),
        avgStressLevel: normalizeValue(chars.emotionalBurdenScore, 1, 10),
        peakStressLevel: normalizeValue(chars.emotionalBurdenScore * 1.2, 1, 10),
        emotionalVolatility: normalizeValue(chars.prognosisUncertainty, 1, 10),
        decisionComplexity: normalizeValue(chars.treatmentComplexityScore, 1, 10),
        careFragmentation: normalizeValue(chars.careCoordinationNeed, 1, 10),
        careGapSeverity: normalizeValue(chars.careCoordinationNeed * 0.8, 1, 10),
        chronicityIndex: CHRONICITY_PATTERNS.indexOf(profile.chronicityPattern) / 5,
      },
      keyFeatures: profile.keyFeatures,
      similarConditionHints: profile.similarConditionHints,
      rawProfile: profile
    };
  } catch (error) {
    console.error('Profile generation error:', error.message);
    throw error;
  }
}

/**
 * Find similar conditions using the similarity model
 */
async function findSimilarConditions(condition, conditionProfile, topN = 5) {
  console.log(`\n🔍 Finding conditions similar to: ${condition}`);

  // Get candidate conditions from AI based on profile
  const candidatePrompt = `Given this condition profile:
- Condition: ${condition}
- Category: ${conditionProfile.category}
- Chronicity: ${conditionProfile.chronicityPattern}
- Key features: ${conditionProfile.keyFeatures?.join(', ') || 'N/A'}

List 12 medical conditions that would have SIMILAR PATIENT JOURNEYS (not necessarily same disease mechanism, but similar:
- Diagnostic odyssey patterns
- Emotional burden trajectory
- Treatment complexity
- Care coordination challenges

Return JSON only:
{
  "candidates": [
    {
      "condition": "condition name",
      "rationale": "why journey is similar",
      "expectedSimilarity": "high/medium/low"
    }
  ]
}`;

  try {
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: candidatePrompt }] }],
      generationConfig: { maxOutputTokens: 2048, temperature: 0.3 }
    });

    let jsonStr = result.response.candidates[0].content.parts[0].text;
    jsonStr = jsonStr.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const start = jsonStr.indexOf('{');
    const end = jsonStr.lastIndexOf('}');
    if (start !== -1 && end !== -1) {
      jsonStr = jsonStr.substring(start, end + 1);
    }

    const { candidates } = JSON.parse(jsonStr);

    // Score each candidate
    const scoredCandidates = [];
    for (const candidate of candidates.slice(0, 8)) {
      console.log(`   Evaluating: ${candidate.condition}`);

      try {
        const candidateProfile = await generateConditionProfile(candidate.condition);
        const similarity = calculateSimilarity(conditionProfile.features, candidateProfile.features);

        scoredCandidates.push({
          condition: candidate.condition,
          rationale: candidate.rationale,
          similarity: similarity,
          profile: candidateProfile,
          matchDimensions: getMatchDimensions(conditionProfile.features, candidateProfile.features)
        });
      } catch (e) {
        console.log(`   Skipping ${candidate.condition}: ${e.message}`);
      }
    }

    // Sort by similarity and return top N
    scoredCandidates.sort((a, b) => b.similarity - a.similarity);

    return {
      primaryCondition: condition,
      primaryProfile: conditionProfile,
      similarConditions: scoredCandidates.slice(0, topN),
      searchMetadata: {
        candidatesEvaluated: scoredCandidates.length,
        timestamp: new Date().toISOString()
      }
    };
  } catch (error) {
    console.error('Similarity search error:', error.message);
    throw error;
  }
}

/**
 * Calculate cosine similarity between two feature vectors
 */
function calculateSimilarity(features1, features2) {
  const keys = Object.keys(features1);
  let dotProduct = 0;
  let norm1 = 0;
  let norm2 = 0;

  for (const key of keys) {
    const v1 = features1[key] || 0;
    const v2 = features2[key] || 0;
    dotProduct += v1 * v2;
    norm1 += v1 * v1;
    norm2 += v2 * v2;
  }

  if (norm1 === 0 || norm2 === 0) return 0;
  return dotProduct / (Math.sqrt(norm1) * Math.sqrt(norm2));
}

/**
 * Get dimension-by-dimension match analysis
 */
function getMatchDimensions(features1, features2) {
  const dimensions = [];
  const labels = {
    diagnosticDelay: 'Diagnostic Journey',
    avgStressLevel: 'Emotional Burden',
    emotionalVolatility: 'Uncertainty Level',
    decisionComplexity: 'Treatment Decisions',
    careFragmentation: 'Care Coordination',
    careGapSeverity: 'Care Gaps'
  };

  for (const [key, label] of Object.entries(labels)) {
    const diff = Math.abs((features1[key] || 0) - (features2[key] || 0));
    dimensions.push({
      dimension: label,
      match: 1 - diff,
      primary: features1[key] || 0,
      comparator: features2[key] || 0
    });
  }

  return dimensions.sort((a, b) => b.match - a.match);
}

// Utility functions
function normalizeValue(value, min, max) {
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

function calculateVariance(arr) {
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  return arr.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / arr.length;
}

function parseDurationToWeeks(duration) {
  if (!duration) return 4;
  const lower = duration.toLowerCase();

  if (lower.includes('day')) {
    const num = parseInt(lower) || 7;
    return num / 7;
  }
  if (lower.includes('week')) {
    return parseInt(lower) || 4;
  }
  if (lower.includes('month')) {
    const num = parseInt(lower) || 3;
    return num * 4;
  }
  if (lower.includes('year')) {
    const num = parseInt(lower) || 1;
    return num * 52;
  }
  return 4; // default
}

module.exports = {
  extractConditionProfile,
  findSimilarConditions,
  calculateSimilarity,
  CONDITION_CATEGORIES,
  CHRONICITY_PATTERNS
};

// CLI usage
if (require.main === module) {
  const condition = process.argv[2] || 'recurrent pericarditis';

  (async () => {
    try {
      const profile = await generateConditionProfile(condition);
      console.log('\n📊 CONDITION PROFILE:');
      console.log(JSON.stringify(profile, null, 2));

      const similar = await findSimilarConditions(condition, profile, 5);
      console.log('\n🔗 SIMILAR CONDITIONS:');
      similar.similarConditions.forEach((c, i) => {
        console.log(`\n${i + 1}. ${c.condition} (${(c.similarity * 100).toFixed(1)}% match)`);
        console.log(`   ${c.rationale}`);
      });
    } catch (error) {
      console.error('Error:', error.message);
    }
  })();
}
