/**
 * PubMed Insights API Server
 *
 * Express server providing REST endpoints for:
 * - Patient journey data
 * - Emotional arc data
 * - Cross-condition comparisons
 */

const express = require('express');
const cors = require('cors');
require('dotenv').config();

// Lazy load modules that require Google Cloud credentials
let enhancedJourney = null;
let emotionalArc = null;

function getEnhancedJourney() {
  if (!enhancedJourney) {
    enhancedJourney = require('./enhanced-journey');
  }
  return enhancedJourney;
}

function getEmotionalArc() {
  if (!emotionalArc) {
    emotionalArc = require('./emotional-arc');
  }
  return emotionalArc;
}

// Reference data that doesn't require credentials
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

const EMOTION_CATEGORIES = [
  'anxiety', 'fear', 'frustration', 'anger', 'sadness', 'depression',
  'hope', 'relief', 'acceptance', 'uncertainty', 'isolation', 'empowerment'
];

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// In-memory cache for journey data (simple caching)
const cache = new Map();
const CACHE_TTL = 30 * 60 * 1000; // 30 minutes

function getCached(key) {
  const item = cache.get(key);
  if (item && Date.now() - item.timestamp < CACHE_TTL) {
    return item.data;
  }
  cache.delete(key);
  return null;
}

function setCache(key, data) {
  cache.set(key, { data, timestamp: Date.now() });
}

// ============================================================================
// HEALTH CHECK
// ============================================================================

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'pubmed-insights-api',
    version: '1.0.0',
    timestamp: new Date().toISOString()
  });
});

// ============================================================================
// JOURNEY ENDPOINTS
// ============================================================================

/**
 * GET /api/journey/:condition
 * Get complete patient journey for a condition
 */
app.get('/api/journey/:condition', async (req, res) => {
  try {
    const { condition } = req.params;
    const { format = 'full' } = req.query;

    console.log(`\n📥 Request: journey for "${condition}" (format: ${format})`);

    // Check cache
    const cacheKey = `journey:${condition}:${format}`;
    const cached = getCached(cacheKey);
    if (cached) {
      console.log('   ✓ Serving from cache');
      return res.json(cached);
    }

    // Build journey
    const { buildCompleteJourney, formatForReactFlow } = getEnhancedJourney();
    const journey = await buildCompleteJourney(condition);

    let responseData;
    if (format === 'reactflow') {
      responseData = formatForReactFlow(journey);
    } else {
      responseData = journey;
    }

    setCache(cacheKey, responseData);

    res.json(responseData);
  } catch (error) {
    console.error('Journey error:', error.message);
    res.status(500).json({
      error: 'Failed to build journey',
      message: error.message
    });
  }
});

/**
 * GET /api/journey/:condition/stages
 * Get just the stage definitions for a condition
 */
app.get('/api/journey/:condition/stages', async (req, res) => {
  try {
    const { condition } = req.params;

    const cacheKey = `journey:${condition}:full`;
    let journey = getCached(cacheKey);

    if (!journey) {
      const { buildCompleteJourney } = getEnhancedJourney();
      journey = await buildCompleteJourney(condition);
      setCache(cacheKey, journey);
    }

    res.json({
      condition: journey.condition,
      stages: journey.journeyStages.map(s => ({
        stageId: s.stageId,
        stageName: s.stageName,
        stageOrder: s.stageOrder,
        timing: s.timing,
        hasEmotional: !!s.emotional,
        breakoutFlags: s.breakoutFlags
      }))
    });
  } catch (error) {
    console.error('Stages error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/journey/:condition/stage/:stageId
 * Get detailed data for a specific stage
 */
app.get('/api/journey/:condition/stage/:stageId', async (req, res) => {
  try {
    const { condition, stageId } = req.params;

    const cacheKey = `journey:${condition}:full`;
    let journey = getCached(cacheKey);

    if (!journey) {
      const { buildCompleteJourney } = getEnhancedJourney();
      journey = await buildCompleteJourney(condition);
      setCache(cacheKey, journey);
    }

    const stage = journey.journeyStages.find(s => s.stageId === stageId);

    if (!stage) {
      return res.status(404).json({ error: `Stage not found: ${stageId}` });
    }

    res.json(stage);
  } catch (error) {
    console.error('Stage detail error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// EMOTIONAL ARC ENDPOINTS
// ============================================================================

/**
 * GET /api/emotional-arc/:condition
 * Get emotional arc data for a condition
 */
app.get('/api/emotional-arc/:condition', async (req, res) => {
  try {
    const { condition } = req.params;
    const { format = 'full' } = req.query;

    console.log(`\n📥 Request: emotional arc for "${condition}"`);

    const cacheKey = `emotional:${condition}:${format}`;
    const cached = getCached(cacheKey);
    if (cached) {
      console.log('   ✓ Serving from cache');
      return res.json(cached);
    }

    const { searchEmotionalContent, extractEmotionalArc, formatForVisualization } = getEmotionalArc();
    const papers = await searchEmotionalContent(condition);

    if (papers.length === 0) {
      return res.status(404).json({
        error: 'No emotional content found',
        message: `No papers with emotional/patient experience data found for: ${condition}`
      });
    }

    const arc = await extractEmotionalArc(condition, papers);

    let responseData;
    if (format === 'visualization') {
      responseData = formatForVisualization(arc);
    } else {
      responseData = arc;
    }

    setCache(cacheKey, responseData);

    res.json(responseData);
  } catch (error) {
    console.error('Emotional arc error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/compare-arcs
 * Compare emotional arcs across multiple conditions
 * Query: ?conditions=pericarditis,myocarditis,lupus
 */
app.get('/api/compare-arcs', async (req, res) => {
  try {
    const { conditions } = req.query;

    if (!conditions) {
      return res.status(400).json({
        error: 'Missing conditions parameter',
        example: '/api/compare-arcs?conditions=pericarditis,myocarditis'
      });
    }

    const conditionList = conditions.split(',').map(c => c.trim()).filter(c => c);

    if (conditionList.length < 2) {
      return res.status(400).json({
        error: 'Need at least 2 conditions to compare'
      });
    }

    if (conditionList.length > 5) {
      return res.status(400).json({
        error: 'Maximum 5 conditions for comparison'
      });
    }

    console.log(`\n📥 Request: compare emotional arcs for: ${conditionList.join(', ')}`);

    const cacheKey = `compare:${conditionList.sort().join(':')}`;
    const cached = getCached(cacheKey);
    if (cached) {
      console.log('   ✓ Serving from cache');
      return res.json(cached);
    }

    const { searchEmotionalContent, extractEmotionalArc, compareEmotionalArcs, formatForVisualization } = getEmotionalArc();

    // Fetch emotional arcs for all conditions in parallel
    const arcPromises = conditionList.map(async (cond) => {
      const arcCacheKey = `emotional:${cond}:full`;
      let arc = getCached(arcCacheKey);

      if (!arc) {
        const papers = await searchEmotionalContent(cond);
        if (papers.length === 0) {
          throw new Error(`No data for condition: ${cond}`);
        }
        arc = await extractEmotionalArc(cond, papers);
        setCache(arcCacheKey, arc);
      }

      return arc;
    });

    const arcs = await Promise.all(arcPromises);
    const comparison = await compareEmotionalArcs(conditionList, arcs);

    // Add individual arc visualization data
    comparison.individualArcs = arcs.map(arc => formatForVisualization(arc));

    setCache(cacheKey, comparison);

    res.json(comparison);
  } catch (error) {
    console.error('Compare arcs error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// AUTO-COMPARATOR ENDPOINTS
// ============================================================================

/**
 * GET /api/similar/:condition
 * Automatically find similar conditions based on journey characteristics
 */
app.get('/api/similar/:condition', async (req, res) => {
  try {
    const { condition } = req.params;
    const { limit = 5 } = req.query;

    console.log(`\n📥 Request: find conditions similar to "${condition}"`);

    const cacheKey = `similar:${condition}:${limit}`;
    const cached = getCached(cacheKey);
    if (cached) {
      console.log('   ✓ Serving from cache');
      return res.json(cached);
    }

    // Lazy load similarity module
    const { extractConditionProfile, findSimilarConditions } = require('./condition-similarity');

    // Try to get journey data first for better profiling
    let journeyData = null;
    try {
      const { buildCompleteJourney } = getEnhancedJourney();
      journeyData = await buildCompleteJourney(condition);
    } catch (e) {
      console.log('   Journey data not available, using AI profile');
    }

    const profile = await extractConditionProfile(condition, journeyData);
    const similar = await findSimilarConditions(condition, profile, parseInt(limit));

    setCache(cacheKey, similar);
    res.json(similar);
  } catch (error) {
    console.error('Similar conditions error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/full-analysis/:condition
 * Complete analysis including journey, emotional arc, and auto-matched comparisons
 */
app.get('/api/full-analysis/:condition', async (req, res) => {
  try {
    const { condition } = req.params;

    console.log(`\n📥 Request: full analysis for "${condition}"`);

    const cacheKey = `full-analysis:${condition}`;
    const cached = getCached(cacheKey);
    if (cached) {
      console.log('   ✓ Serving from cache');
      return res.json(cached);
    }

    const { buildCompleteJourney, formatForReactFlow } = getEnhancedJourney();
    const { searchEmotionalContent, extractEmotionalArc } = getEmotionalArc();
    const { extractConditionProfile, findSimilarConditions } = require('./condition-similarity');

    // Fetch all data in parallel where possible
    console.log('   Building journey...');
    const journey = await buildCompleteJourney(condition);

    console.log('   Extracting emotional arc...');
    let emotionalArc = null;
    try {
      const emotionalPapers = await searchEmotionalContent(condition);
      if (emotionalPapers.length > 0) {
        emotionalArc = await extractEmotionalArc(condition, emotionalPapers);
      }
    } catch (e) {
      console.log('   Emotional arc not available');
    }

    console.log('   Finding similar conditions...');
    const profile = await extractConditionProfile(condition, journey);
    const similar = await findSimilarConditions(condition, profile, 3);

    // Fetch comparison emotional arcs for top matches
    const comparisons = [];
    for (const match of similar.similarConditions.slice(0, 2)) {
      try {
        const matchPapers = await searchEmotionalContent(match.condition);
        if (matchPapers.length > 0) {
          const matchArc = await extractEmotionalArc(match.condition, matchPapers);
          comparisons.push({
            condition: match.condition,
            similarity: match.similarity,
            rationale: match.rationale,
            emotionalArc: matchArc
          });
        }
      } catch (e) {
        console.log(`   Could not fetch arc for ${match.condition}`);
      }
    }

    const fullAnalysis = {
      condition,
      journey: formatForReactFlow(journey),
      journeyRaw: journey,
      emotionalArc,
      profile,
      similarConditions: similar.similarConditions,
      comparisons,
      generatedAt: new Date().toISOString()
    };

    setCache(cacheKey, fullAnalysis);
    res.json(fullAnalysis);
  } catch (error) {
    console.error('Full analysis error:', error.message);
    res.status(500).json({ error: error.message });
  }
});

// ============================================================================
// REFERENCE DATA ENDPOINTS
// ============================================================================

/**
 * GET /api/stages
 * Get all available journey stages (reference data)
 */
app.get('/api/stages', (req, res) => {
  res.json({
    stages: JOURNEY_STAGES,
    count: JOURNEY_STAGES.length
  });
});

/**
 * GET /api/emotions
 * Get all emotion categories (reference data)
 */
app.get('/api/emotions', (req, res) => {
  res.json({
    emotions: EMOTION_CATEGORIES,
    count: EMOTION_CATEGORIES.length
  });
});

// ============================================================================
// CACHE MANAGEMENT
// ============================================================================

/**
 * DELETE /api/cache
 * Clear the cache (admin endpoint)
 */
app.delete('/api/cache', (req, res) => {
  const size = cache.size;
  cache.clear();
  res.json({
    message: 'Cache cleared',
    entriesCleared: size
  });
});

/**
 * GET /api/cache/stats
 * Get cache statistics
 */
app.get('/api/cache/stats', (req, res) => {
  const now = Date.now();
  const entries = Array.from(cache.entries()).map(([key, value]) => ({
    key,
    age: Math.round((now - value.timestamp) / 1000) + 's',
    expired: now - value.timestamp >= CACHE_TTL
  }));

  res.json({
    totalEntries: cache.size,
    cacheTTL: CACHE_TTL / 1000 + 's',
    entries
  });
});

// ============================================================================
// ERROR HANDLING
// ============================================================================

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: err.message
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not found',
    path: req.path,
    availableEndpoints: [
      'GET /api/health',
      'GET /api/journey/:condition',
      'GET /api/journey/:condition/stages',
      'GET /api/journey/:condition/stage/:stageId',
      'GET /api/emotional-arc/:condition',
      'GET /api/compare-arcs?conditions=a,b,c',
      'GET /api/stages',
      'GET /api/emotions',
      'GET /api/cache/stats',
      'DELETE /api/cache'
    ]
  });
});

// ============================================================================
// START SERVER
// ============================================================================

app.listen(PORT, () => {
  console.log('\n' + '='.repeat(60));
  console.log('🚀 PUBMED INSIGHTS API SERVER');
  console.log('='.repeat(60));
  console.log(`\nServer running on http://localhost:${PORT}`);
  console.log('\nAvailable endpoints:');
  console.log('  GET  /api/health');
  console.log('  GET  /api/journey/:condition');
  console.log('  GET  /api/journey/:condition?format=reactflow');
  console.log('  GET  /api/journey/:condition/stages');
  console.log('  GET  /api/journey/:condition/stage/:stageId');
  console.log('  GET  /api/emotional-arc/:condition');
  console.log('  GET  /api/emotional-arc/:condition?format=visualization');
  console.log('  GET  /api/compare-arcs?conditions=a,b,c');
  console.log('  GET  /api/stages');
  console.log('  GET  /api/emotions');
  console.log('\n' + '='.repeat(60) + '\n');
});

module.exports = app;
