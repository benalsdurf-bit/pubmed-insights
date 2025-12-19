#!/usr/bin/env node
/**
 * PubMed Research Assistant v2
 * 
 * Interactive guided workflow for medical literature analysis:
 * 1. Condition profiling
 * 2. Comparable condition identification
 * 3. Cross-condition comparison
 * 4. Evidence gap analysis
 * 5. Interactive Q&A
 * 
 * Uses BigQuery PMC Open Access dataset + Vertex AI Gemini
 */

const { BigQuery } = require('@google-cloud/bigquery');
const { VertexAI } = require('@google-cloud/vertexai');
const readline = require('readline');
require('dotenv').config();

const {
  scorePaper,
  rankPapersWithEstimation,
  getTopPapersWithEstimation,
  printRankingSummary,
  extractJournalFromCitation,
  detectStudyType
} = require('./paper-scoring');

// ============================================================================
// CONFIGURATION
// ============================================================================

const PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT;
const LOCATION = 'us-central1';

const bigquery = new BigQuery({ projectId: PROJECT_ID });
const vertexAI = new VertexAI({ project: PROJECT_ID, location: LOCATION });
const model = vertexAI.getGenerativeModel({ model: 'gemini-2.0-flash-lite' });

// Session state
const sessionState = {
  condition: null,
  profile: null,
  papers: {},
  comparisons: [],
  findings: [],
  conversationHistory: []
};

// ============================================================================
// BIGQUERY SEARCH (CORRECTED SCHEMA)
// ============================================================================

/**
 * Search PMC articles - uses correct column names
 * Available columns: pmc_id, pmid, title, author, article_text, article_citation, 
 *                   article_file, last_updated, license, retracted, version, pmc_link
 */
async function searchPapers(condition, keywords = [], limit = 30) {
  // Build WHERE clause
  const conditions = [`LOWER(article_text) LIKE '%${condition.toLowerCase()}%'`];
  
  if (keywords.length > 0) {
    const keywordConditions = keywords.map(kw => 
      `LOWER(article_text) LIKE '%${kw.toLowerCase()}%'`
    ).join(' OR ');
    conditions.push(`(${keywordConditions})`);
  }
  
  // Exclude retracted papers
  conditions.push(`(retracted IS NULL OR retracted != 'yes')`);
  
  const query = `
    SELECT 
      pmc_id,
      pmid,
      title,
      author,
      article_citation,
      SUBSTR(article_text, 1, 8000) as article_text,
      pmc_link,
      last_updated
    FROM \`bigquery-public-data.pmc_open_access_commercial.articles\`
    WHERE ${conditions.join(' AND ')}
    ORDER BY last_updated DESC
    LIMIT ${limit}
  `;
  
  console.log(`\n🔍 Searching for: ${condition}`);
  if (keywords.length > 0) {
    console.log(`   Keywords: ${keywords.join(', ')}`);
  }
  
  const startTime = Date.now();
  const [job] = await bigquery.createQueryJob({ query });
  const [rows] = await job.getQueryResults();
  const duration = ((Date.now() - startTime) / 1000).toFixed(1);
  
  console.log(`   Found ${rows.length} papers in ${duration}s`);
  
  return rows;
}

/**
 * Get paper count for a condition (for comparison analysis)
 */
async function getPaperCount(condition) {
  const query = `
    SELECT COUNT(*) as count
    FROM \`bigquery-public-data.pmc_open_access_commercial.articles\`
    WHERE LOWER(article_text) LIKE '%${condition.toLowerCase()}%'
      AND (retracted IS NULL OR retracted != 'yes')
  `;
  
  const [job] = await bigquery.createQueryJob({ query });
  const [rows] = await job.getQueryResults();
  return rows[0]?.count || 0;
}

// ============================================================================
// GEMINI AI FUNCTIONS
// ============================================================================

async function askGemini(prompt, maxTokens = 4096) {
  try {
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { maxOutputTokens: maxTokens }
    });
    return result.response.candidates[0].content.parts[0].text;
  } catch (error) {
    console.error('Gemini error:', error.message);
    throw error;
  }
}

async function askGeminiJSON(prompt) {
  const response = await askGemini(prompt + '\n\nRespond with valid JSON only, no markdown.');
  
  // Extract JSON
  let jsonStr = response.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
  const start = jsonStr.indexOf('{');
  const end = jsonStr.lastIndexOf('}');
  if (start !== -1 && end !== -1) {
    jsonStr = jsonStr.substring(start, end + 1);
  }
  
  return JSON.parse(jsonStr);
}

// ============================================================================
// STAGE 1: CONDITION PROFILING
// ============================================================================

async function buildConditionProfile(condition, papers) {
  console.log('\n📋 Building condition profile...');
  
  const paperContext = papers.slice(0, 15).map((p, i) => 
    `PAPER ${i + 1}:\nTitle: ${p.title}\nCitation: ${p.article_citation || 'N/A'}\nContent: ${(p.article_text || '').substring(0, 2000)}\n`
  ).join('\n---\n');
  
  const prompt = `You are a healthcare strategy consultant. Analyze these research papers about "${condition}" and create a structured profile.

${paperContext}

IMPORTANT: For "comparableConditionCriteria", list ONLY specific, searchable medical condition names (e.g., "myocarditis", "lupus", "rheumatoid arthritis") - NOT descriptive categories or phrases with parentheses.

Create a JSON profile with this structure:
{
  "condition": "${condition}",
  "category": "disease category (e.g., cardiovascular, autoimmune, etc.)",
  "patientJourney": {
    "typicalOnset": "how condition typically presents",
    "diagnosticPathway": "how diagnosis is typically made",
    "averageDiagnosticDelay": "time from symptoms to diagnosis if mentioned",
    "treatmentSequence": ["first-line", "second-line", "etc"],
    "chronicityPattern": "acute, chronic, relapsing-remitting, etc"
  },
  "researchLandscape": {
    "maturityLevel": "emerging/established/mature",
    "dominantStudyTypes": ["most common study designs"],
    "keyGaps": ["major research gaps identified"]
  },
  "technologyLandscape": {
    "currentSolutions": ["existing tech/digital tools"],
    "emergingTech": ["tech being researched"],
    "whitespace": ["tech opportunities not yet addressed"]
  },
  "comparableConditionCriteria": {
    "byPathophysiology": ["SPECIFIC disease names only - e.g., 'myocarditis' not 'inflammatory conditions'"],
    "byPatientJourney": ["SPECIFIC disease names only - single conditions that are searchable"],
    "byMarketDynamics": ["SPECIFIC disease names only - real disease/condition names"],
    "byUnmetNeeds": ["SPECIFIC disease names only - actual medical condition names"]
  },
  "uniqueCharacteristics": ["what makes this condition distinct"]
}`;

  const profile = await askGeminiJSON(prompt);
  sessionState.profile = profile;
  return profile;
}

function displayProfile(profile) {
  console.log('\n' + '='.repeat(80));
  console.log('📋 CONDITION PROFILE: ' + profile.condition.toUpperCase());
  console.log('='.repeat(80));
  
  console.log(`\nCategory: ${profile.category}`);
  
  console.log('\n--- Patient Journey ---');
  const pj = profile.patientJourney;
  console.log(`Onset: ${pj.typicalOnset}`);
  console.log(`Diagnostic pathway: ${pj.diagnosticPathway}`);
  if (pj.averageDiagnosticDelay) console.log(`Diagnostic delay: ${pj.averageDiagnosticDelay}`);
  console.log(`Treatment sequence: ${pj.treatmentSequence?.join(' → ') || 'Not specified'}`);
  console.log(`Chronicity: ${pj.chronicityPattern}`);
  
  console.log('\n--- Research Landscape ---');
  const rl = profile.researchLandscape;
  console.log(`Maturity: ${rl.maturityLevel}`);
  console.log(`Dominant study types: ${rl.dominantStudyTypes?.join(', ')}`);
  console.log(`Key gaps: ${rl.keyGaps?.join('; ')}`);
  
  console.log('\n--- Technology Landscape ---');
  const tl = profile.technologyLandscape;
  console.log(`Current: ${tl.currentSolutions?.join(', ') || 'None identified'}`);
  console.log(`Emerging: ${tl.emergingTech?.join(', ') || 'None identified'}`);
  console.log(`Whitespace: ${tl.whitespace?.join(', ') || 'None identified'}`);
  
  console.log('\n--- Comparable Conditions ---');
  const cc = profile.comparableConditionCriteria;
  console.log(`By pathophysiology: ${cc.byPathophysiology?.join(', ')}`);
  console.log(`By patient journey: ${cc.byPatientJourney?.join(', ')}`);
  console.log(`By market dynamics: ${cc.byMarketDynamics?.join(', ')}`);
  
  console.log('\n' + '='.repeat(80));
}

// ============================================================================
// STAGE 2: COMPARABLE CONDITION IDENTIFICATION
// ============================================================================

/**
 * Use Gemini to expand generic descriptions into specific condition names
 */
async function expandGenericConditions(genericDescriptions) {
  if (genericDescriptions.length === 0) return [];
  
  const prompt = `Convert these generic medical condition descriptions into specific, searchable disease/condition names.

Generic descriptions:
${genericDescriptions.map((d, i) => `${i + 1}. ${d}`).join('\n')}

For each description, provide 2-3 specific medical conditions that fit.

Respond with JSON only:
{
  "conditions": ["condition1", "condition2", "condition3", ...]
}

Rules:
- Use standard medical terminology (e.g., "systemic lupus erythematosus" or "lupus", not "autoimmune disease")
- Each condition should be a single, specific disease name
- No descriptions or qualifiers - just the condition name
- Include only well-known conditions with substantial research literature`;

  try {
    const result = await askGeminiJSON(prompt);
    return result.conditions || [];
  } catch (error) {
    console.error('Error expanding conditions:', error.message);
    return [];
  }
}

/**
 * Extract searchable condition names from Gemini's suggestions
 * Handles cases like "inflammatory conditions (e.g., myocarditis, endocarditis)"
 */
function extractSearchableConditions(rawConditions) {
  const searchable = [];
  const needsExpansion = [];
  
  for (const raw of rawConditions) {
    if (!raw) continue;
    
    // Check for parenthetical examples like "(e.g., X, Y)"
    const parenMatch = raw.match(/\((?:e\.g\.,?|such as|including)\s*([^)]+)\)/i);
    if (parenMatch) {
      // Extract individual conditions from parentheses
      const examples = parenMatch[1].split(/,|and/).map(s => s.trim()).filter(s => s.length > 2);
      searchable.push(...examples);
      continue; // Got examples, don't need expansion
    }
    
    // Check if the main text is a real condition or generic description
    const mainText = raw.split('(')[0].trim();
    
    // Patterns that indicate generic descriptions needing expansion
    const genericPatterns = [
      /^conditions?\s+(with|involving|requiring|that|where)/i,
      /^other\s+/i,
      /^diseases?\s+(with|involving|requiring)/i,
      /inflammatory\s+conditions?$/i,
      /autoimmune\s+diseases?$/i,
      /chronic\s+(diseases?|conditions?)$/i,
      /similar\s+(to|conditions?)/i,
      /high\s+unmet\s+needs?/i,
      /expensive\s+therap/i,
      /specialized\s+care/i,
      /limited\s+treatment/i
    ];
    
    const isGeneric = genericPatterns.some(p => p.test(mainText)) || mainText.length > 60;
    
    if (isGeneric) {
      needsExpansion.push(raw);
    } else if (mainText.length > 3 && mainText.length < 50) {
      searchable.push(mainText);
    }
  }
  
  return { searchable, needsExpansion };
}

async function identifyComparableConditions(profile) {
  console.log('\n🔎 Identifying comparable conditions...');
  
  // Get all suggested comparable conditions
  const allComparablesRaw = [
    ...(profile.comparableConditionCriteria?.byPathophysiology || []),
    ...(profile.comparableConditionCriteria?.byPatientJourney || []),
    ...(profile.comparableConditionCriteria?.byMarketDynamics || []),
    ...(profile.comparableConditionCriteria?.byUnmetNeeds || [])
  ];
  
  // Extract actual searchable condition names and identify generic ones
  const { searchable, needsExpansion } = extractSearchableConditions(allComparablesRaw);
  
  console.log(`   Direct conditions: ${searchable.length}`);
  
  // Use Gemini to expand generic descriptions
  if (needsExpansion.length > 0) {
    console.log(`   Expanding ${needsExpansion.length} generic descriptions with AI...`);
    const expanded = await expandGenericConditions(needsExpansion);
    searchable.push(...expanded);
    console.log(`   Added ${expanded.length} conditions from expansion`);
  }
  
  // Deduplicate
  const uniqueConditions = [...new Set(searchable.map(s => s.toLowerCase()))];
  console.log(`   Total unique conditions to search: ${uniqueConditions.length}`);
  
  // Get paper counts for each (research maturity indicator)
  const comparablesWithCounts = [];
  for (const cond of uniqueConditions.slice(0, 12)) { // Limit for speed
    process.stdout.write(`   Checking "${cond}"... `);
    const count = await getPaperCount(cond);
    console.log(`${count.toLocaleString()} papers`);
    
    if (count > 0) { // Only include conditions with actual papers
      comparablesWithCounts.push({ condition: cond, paperCount: count });
    }
  }
  
  // Sort by paper count
  comparablesWithCounts.sort((a, b) => b.paperCount - a.paperCount);
  
  return comparablesWithCounts;
}

function displayComparables(comparables) {
  console.log('\n📊 COMPARABLE CONDITIONS (by research volume)');
  console.log('-'.repeat(60));
  
  comparables.forEach((c, i) => {
    const bar = '█'.repeat(Math.min(Math.floor(c.paperCount / 1000), 30));
    console.log(`${i + 1}. ${c.condition.padEnd(30)} ${c.paperCount.toLocaleString().padStart(8)} papers ${bar}`);
  });
}

// ============================================================================
// STAGE 3: CROSS-CONDITION COMPARISON
// ============================================================================

async function deepCompare(primaryCondition, comparisonCondition, criteria, primaryPapers) {
  console.log(`\n🔬 Deep comparison: ${primaryCondition} vs ${comparisonCondition}`);
  console.log(`   Focus: ${criteria.join(', ')}`);
  
  // Get papers for comparison condition
  const comparisonPapers = await searchPapers(comparisonCondition, [], 20);
  
  const primaryContext = primaryPapers.slice(0, 10).map(p => 
    `Title: ${p.title}\nContent: ${(p.article_text || '').substring(0, 1500)}`
  ).join('\n---\n');
  
  const comparisonContext = comparisonPapers.slice(0, 10).map(p => 
    `Title: ${p.title}\nContent: ${(p.article_text || '').substring(0, 1500)}`
  ).join('\n---\n');
  
  const criteriaPrompts = {
    'patient journey': 'diagnostic delays, treatment pathways, patient experience',
    'technology adoption': 'digital tools, remote monitoring, apps, AI applications',
    'treatment innovation': 'new therapies, clinical trials, emerging treatments',
    'market dynamics': 'competitive landscape, pricing, access issues',
    'research maturity': 'evidence quality, study designs, knowledge gaps'
  };
  
  const focusAreas = criteria.map(c => criteriaPrompts[c] || c).join('; ');
  
  const prompt = `Compare ${primaryCondition} and ${comparisonCondition} focusing on: ${focusAreas}

PRIMARY CONDITION (${primaryCondition}) PAPERS:
${primaryContext}

COMPARISON CONDITION (${comparisonCondition}) PAPERS:
${comparisonContext}

Provide JSON analysis:
{
  "primaryCondition": "${primaryCondition}",
  "comparisonCondition": "${comparisonCondition}",
  "whereComparisonIsMoreAdvanced": [
    {"area": "specific area", "detail": "what they do better", "evidence": "from papers"}
  ],
  "transferableInnovations": [
    {"innovation": "what could transfer", "fromCondition": "${comparisonCondition}", "feasibility": "high/medium/low", "rationale": "why"}
  ],
  "cautionaryLessons": [
    {"lesson": "what didn't work in comparison condition", "relevance": "why it matters for ${primaryCondition}"}
  ],
  "uniqueFactors": ["factors unique to ${primaryCondition} requiring different approaches"],
  "benchmarkMetrics": [
    {"metric": "measurable outcome", "comparison": "value/status", "primary": "value/status"}
  ]
}`;

  const comparison = await askGeminiJSON(prompt);
  sessionState.comparisons.push(comparison);
  return comparison;
}

function displayComparison(comparison) {
  console.log('\n' + '='.repeat(80));
  console.log(`📊 COMPARISON: ${comparison.primaryCondition} vs ${comparison.comparisonCondition}`);
  console.log('='.repeat(80));
  
  console.log('\n🏆 Where Comparison Condition is More Advanced:');
  comparison.whereComparisonIsMoreAdvanced?.forEach((item, i) => {
    console.log(`   ${i + 1}. [${item.area}] ${item.detail}`);
  });
  
  console.log('\n💡 Transferable Innovations:');
  comparison.transferableInnovations?.forEach((item, i) => {
    console.log(`   ${i + 1}. ${item.innovation}`);
    console.log(`      Feasibility: ${item.feasibility} | ${item.rationale}`);
  });
  
  console.log('\n⚠️  Cautionary Lessons:');
  comparison.cautionaryLessons?.forEach((item, i) => {
    console.log(`   ${i + 1}. ${item.lesson}`);
    console.log(`      Relevance: ${item.relevance}`);
  });
  
  console.log('\n🎯 Unique Factors Requiring Different Approach:');
  comparison.uniqueFactors?.forEach((item, i) => {
    console.log(`   ${i + 1}. ${item}`);
  });
  
  console.log('\n' + '='.repeat(80));
}

// ============================================================================
// STAGE 4: EVIDENCE GAP ANALYSIS
// ============================================================================

async function analyzeEvidenceGaps(condition, papers, profile) {
  console.log('\n🔍 Analyzing evidence gaps...');
  
  const paperContext = papers.slice(0, 15).map(p => 
    `Title: ${p.title}\nCitation: ${p.article_citation || 'N/A'}\nStudy Type: ${detectStudyType(p.title, p.article_text)}\nContent: ${(p.article_text || '').substring(0, 1500)}`
  ).join('\n---\n');
  
  const prompt = `As a research strategist, analyze evidence gaps for ${condition}.

EXISTING RESEARCH:
${paperContext}

CONDITION PROFILE:
${JSON.stringify(profile, null, 2)}

Identify gaps in JSON format:
{
  "condition": "${condition}",
  "populationGaps": [
    {"gap": "who is NOT studied", "importance": "high/medium/low", "opportunity": "research/commercial"}
  ],
  "outcomeGaps": [
    {"gap": "what outcomes are NOT measured", "importance": "high/medium/low", "stakeholder": "who cares"}
  ],
  "interventionGaps": [
    {"gap": "what interventions NOT studied", "importance": "high/medium/low", "feasibility": "high/medium/low"}
  ],
  "settingGaps": [
    {"gap": "where research is NOT happening", "importance": "high/medium/low"}
  ],
  "comparisonGaps": [
    {"gap": "what head-to-head comparisons are missing", "value": "clinical/commercial"}
  ],
  "temporalGaps": [
    {"gap": "what longitudinal data is missing", "timeframe": "needed duration"}
  ],
  "prioritizedOpportunities": [
    {
      "opportunity": "specific research/product opportunity",
      "gapAddressed": "which gap this fills",
      "confidence": "high/medium/low",
      "valueType": "clinical/commercial/research",
      "suggestedApproach": "how to pursue this"
    }
  ]
}`;

  const gaps = await askGeminiJSON(prompt);
  sessionState.findings.push({ type: 'gaps', data: gaps });
  return gaps;
}

function displayGaps(gaps) {
  console.log('\n' + '='.repeat(80));
  console.log('🔍 EVIDENCE GAP ANALYSIS: ' + gaps.condition);
  console.log('='.repeat(80));
  
  console.log('\n👥 Population Gaps (who is NOT studied):');
  gaps.populationGaps?.forEach((g, i) => {
    console.log(`   ${i + 1}. ${g.gap} [${g.importance}] → ${g.opportunity}`);
  });
  
  console.log('\n📊 Outcome Gaps (what is NOT measured):');
  gaps.outcomeGaps?.forEach((g, i) => {
    console.log(`   ${i + 1}. ${g.gap} [${g.importance}] - matters to: ${g.stakeholder}`);
  });
  
  console.log('\n💊 Intervention Gaps (what is NOT studied):');
  gaps.interventionGaps?.forEach((g, i) => {
    console.log(`   ${i + 1}. ${g.gap} [${g.importance}] feasibility: ${g.feasibility}`);
  });
  
  console.log('\n🏥 Setting Gaps:');
  gaps.settingGaps?.forEach((g, i) => {
    console.log(`   ${i + 1}. ${g.gap} [${g.importance}]`);
  });
  
  console.log('\n⚖️  Comparison Gaps (missing head-to-head):');
  gaps.comparisonGaps?.forEach((g, i) => {
    console.log(`   ${i + 1}. ${g.gap} → ${g.value} value`);
  });
  
  console.log('\n🎯 PRIORITIZED OPPORTUNITIES:');
  gaps.prioritizedOpportunities?.forEach((opp, i) => {
    console.log(`\n   ${i + 1}. ${opp.opportunity}`);
    console.log(`      Gap: ${opp.gapAddressed}`);
    console.log(`      Confidence: ${opp.confidence} | Value: ${opp.valueType}`);
    console.log(`      Approach: ${opp.suggestedApproach}`);
  });
  
  console.log('\n' + '='.repeat(80));
}

// ============================================================================
// INTERACTIVE Q&A
// ============================================================================

async function askQuestion(question, papers) {
  console.log('\n💭 Thinking...');
  
  // Add conversation context
  const historyContext = sessionState.conversationHistory.slice(-5).map(h => 
    `Q: ${h.question}\nA: ${h.answer.substring(0, 500)}`
  ).join('\n\n');
  
  const paperContext = papers.slice(0, 12).map(p => 
    `Title: ${p.title}\nPMID: ${p.pmid || 'N/A'}\nContent: ${(p.article_text || '').substring(0, 1500)}`
  ).join('\n---\n');
  
  const profileContext = sessionState.profile ? 
    `CONDITION PROFILE:\n${JSON.stringify(sessionState.profile, null, 2)}` : '';
  
  const prompt = `You are a healthcare research analyst helping with ${sessionState.condition || 'medical research'}.

${historyContext ? `CONVERSATION HISTORY:\n${historyContext}\n\n` : ''}

${profileContext}

RESEARCH PAPERS:
${paperContext}

QUESTION: ${question}

Provide a helpful, specific answer based on the research. Cite PMIDs when referencing specific papers. If the papers don't contain relevant information, say so clearly.`;

  const answer = await askGemini(prompt);
  
  // Store in history
  sessionState.conversationHistory.push({ question, answer });
  
  return answer;
}

// ============================================================================
// MAIN INTERACTIVE LOOP
// ============================================================================

async function main() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });
  
  const prompt = (question) => new Promise(resolve => rl.question(question, resolve));
  
  console.log('\n' + '='.repeat(80));
  console.log('🔬 PUBMED RESEARCH ASSISTANT v2');
  console.log('='.repeat(80));
  console.log('\nThis tool provides guided analysis of medical conditions using');
  console.log('PubMed Central research papers and AI-powered insights.\n');
  
  // Get condition
  const condition = await prompt('Enter condition to analyze: ');
  if (!condition.trim()) {
    console.log('No condition entered. Exiting.');
    rl.close();
    return;
  }
  
  sessionState.condition = condition.trim();
  
  // Stage 1: Initial search and profile
  console.log('\n📚 STAGE 1: Gathering research and building profile...');
  const papers = await searchPapers(condition, [], 50);
  
  if (papers.length === 0) {
    console.log('No papers found. Try a different search term.');
    rl.close();
    return;
  }
  
  sessionState.papers[condition] = papers;
  
  // Score and rank papers
  console.log('\n📊 Scoring paper quality...');
  const rankedPapers = await rankPapersWithEstimation(papers, PROJECT_ID);
  
  // Build profile using top papers
  const topPapers = rankedPapers.slice(0, 20).map(r => r.paper);
  const profile = await buildConditionProfile(condition, topPapers);
  displayProfile(profile);
  
  // Stage 2: Comparable conditions
  console.log('\n📚 STAGE 2: Identifying comparable conditions...');
  const comparables = await identifyComparableConditions(profile);
  displayComparables(comparables);
  
  // Interactive loop
  console.log('\n' + '-'.repeat(80));
  console.log('INTERACTIVE MODE');
  console.log('-'.repeat(80));
  console.log('\nCommands:');
  console.log('  compare <condition>  - Deep comparison with another condition');
  console.log('  gaps                 - Analyze evidence gaps');
  console.log('  quality              - Show paper quality rankings');
  console.log('  ask <question>       - Ask a specific question');
  console.log('  focus <keywords>     - Search with additional keywords');
  console.log('  export               - Export findings to JSON');
  console.log('  quit                 - Exit');
  console.log('');
  
  while (true) {
    const input = await prompt('\n> ');
    const trimmed = input.trim().toLowerCase();
    
    if (trimmed === 'quit' || trimmed === 'exit') {
      console.log('\nGoodbye!');
      break;
    }
    
    if (trimmed === 'quality') {
      printRankingSummary(rankedPapers);
      continue;
    }
    
    if (trimmed === 'gaps') {
      const gaps = await analyzeEvidenceGaps(condition, topPapers, profile);
      displayGaps(gaps);
      continue;
    }
    
    if (trimmed.startsWith('compare ')) {
      const compCondition = input.substring(8).trim();
      
      // Ask for comparison criteria
      console.log('\nSelect comparison criteria (comma-separated numbers):');
      console.log('  1. Patient journey');
      console.log('  2. Technology adoption');
      console.log('  3. Treatment innovation');
      console.log('  4. Market dynamics');
      console.log('  5. Research maturity');
      
      const criteriaInput = await prompt('Criteria (default: 1,2,3): ');
      const criteriaMap = {
        '1': 'patient journey',
        '2': 'technology adoption',
        '3': 'treatment innovation',
        '4': 'market dynamics',
        '5': 'research maturity'
      };
      
      const selectedNums = (criteriaInput.trim() || '1,2,3').split(',').map(s => s.trim());
      const criteria = selectedNums.map(n => criteriaMap[n]).filter(Boolean);
      
      const comparison = await deepCompare(condition, compCondition, criteria, topPapers);
      displayComparison(comparison);
      continue;
    }
    
    if (trimmed.startsWith('focus ')) {
      const keywords = input.substring(6).trim().split(/[,\s]+/);
      console.log(`\nSearching with keywords: ${keywords.join(', ')}`);
      
      const focusedPapers = await searchPapers(condition, keywords, 30);
      if (focusedPapers.length > 0) {
        sessionState.papers[`${condition}_${keywords.join('_')}`] = focusedPapers;
        const focusedRanked = await rankPapersWithEstimation(focusedPapers, PROJECT_ID);
        printRankingSummary(focusedRanked);
      }
      continue;
    }
    
    if (trimmed.startsWith('ask ')) {
      const question = input.substring(4).trim();
      const answer = await askQuestion(question, topPapers);
      console.log('\n' + answer);
      continue;
    }
    
    if (trimmed === 'export') {
      const fs = require('fs');
      const exportData = {
        condition: sessionState.condition,
        profile: sessionState.profile,
        comparisons: sessionState.comparisons,
        findings: sessionState.findings,
        paperCount: Object.values(sessionState.papers).flat().length,
        exportedAt: new Date().toISOString()
      };
      
      const filename = `research-${condition.replace(/\s+/g, '-')}-${Date.now()}.json`;
      fs.writeFileSync(filename, JSON.stringify(exportData, null, 2));
      console.log(`\n✅ Exported to: ${filename}`);
      continue;
    }
    
    // Default: treat as a question
    if (trimmed.length > 0) {
      const answer = await askQuestion(input, topPapers);
      console.log('\n' + answer);
    }
  }
  
  rl.close();
}

// Run
main().catch(error => {
  console.error('Error:', error.message);
  process.exit(1);
});
