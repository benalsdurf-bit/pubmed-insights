/**
 * Paper Quality Scoring Module
 * 
 * Scores papers based on:
 * 1. Journal Impact Factor (extracted from article_citation field)
 * 2. Study Type (detected from title/text)
 * 3. Reference Count (estimated from text)
 * 
 * Uses Gemini to estimate IFs for unknown journals.
 */

const { VertexAI } = require('@google-cloud/vertexai');

// ============================================================================
// JOURNAL IMPACT FACTORS (2024 values)
// ============================================================================

const JOURNAL_IMPACT_FACTORS = {
  // Top-tier general medical
  'new england journal of medicine': 96.2,
  'nejm': 96.2,
  'n engl j med': 96.2,
  'lancet': 98.4,
  'jama': 63.1,
  'bmj': 105.7,
  'nature medicine': 82.9,
  'nat med': 82.9,
  'annals of internal medicine': 39.2,
  'ann intern med': 39.2,
  
  // Cardiology
  'circulation': 38.6,
  'european heart journal': 35.6,
  'eur heart j': 35.6,
  'journal of the american college of cardiology': 22.3,
  'jacc': 22.3,
  'j am coll cardiol': 22.3,
  'circulation research': 20.1,
  'circ res': 20.1,
  'heart': 6.1,
  'heart rhythm': 5.5,
  'europace': 5.4,
  'international journal of cardiology': 3.5,
  'int j cardiol': 3.5,
  'american journal of cardiology': 2.6,
  'am j cardiol': 2.6,
  'journal of cardiovascular electrophysiology': 2.5,
  'j cardiovasc electrophysiol': 2.5,
  
  // Rheumatology / Immunology
  'nature immunology': 31.3,
  'nat immunol': 31.3,
  'annals of the rheumatic diseases': 20.3,
  'ann rheum dis': 20.3,
  'arthritis & rheumatology': 13.3,
  'arthritis rheumatol': 13.3,
  'rheumatology': 5.6,
  'journal of rheumatology': 4.1,
  'j rheumatol': 4.1,
  'clinical rheumatology': 3.4,
  'clin rheumatol': 3.4,
  'autoimmunity reviews': 9.2,
  'autoimmun rev': 9.2,
  
  // Internal Medicine / General
  'plos medicine': 15.8,
  'plos med': 15.8,
  'mayo clinic proceedings': 8.9,
  'mayo clin proc': 8.9,
  'american journal of medicine': 5.1,
  'am j med': 5.1,
  'journal of general internal medicine': 5.0,
  'j gen intern med': 5.0,
  'medicine': 1.6,
  'medicine (baltimore)': 1.6,
  
  // Infectious Disease
  'lancet infectious diseases': 36.4,
  'lancet infect dis': 36.4,
  'clinical infectious diseases': 11.8,
  'clin infect dis': 11.8,
  'journal of infectious diseases': 5.2,
  'j infect dis': 5.2,
  
  // Pulmonology
  'american journal of respiratory and critical care medicine': 24.7,
  'am j respir crit care med': 24.7,
  'chest': 9.6,
  'thorax': 9.1,
  'european respiratory journal': 16.6,
  'eur respir j': 16.6,
  
  // Gastroenterology
  'gastroenterology': 29.4,
  'gut': 24.5,
  'hepatology': 14.0,
  'american journal of gastroenterology': 9.4,
  'am j gastroenterol': 9.4,
  
  // Review / Meta-analysis journals
  'cochrane database of systematic reviews': 8.8,
  'cochrane database syst rev': 8.8,
  'systematic reviews': 6.3,
  'syst rev': 6.3,
  
  // Multidisciplinary
  'nature': 64.8,
  'science': 56.9,
  'pnas': 11.1,
  'proceedings of the national academy of sciences': 11.1,
  'plos one': 3.7,
  'scientific reports': 4.6,
  'sci rep': 4.6,
  
  // Digital Health / Technology
  'npj digital medicine': 15.2,
  'journal of medical internet research': 7.4,
  'jmir': 7.4,
  'journal of the american medical informatics association': 6.4,
  'jamia': 6.4,
  'j am med inform assoc': 6.4,
  
  // Pediatrics
  'pediatrics': 8.0,
  'jama pediatrics': 16.2,
  'jama pediatr': 16.2,
  
  // Surgery
  'annals of surgery': 10.1,
  'ann surg': 10.1,
  'jama surgery': 13.6,
  'jama surg': 13.6,
  
  // Oncology
  'journal of clinical oncology': 45.3,
  'j clin oncol': 45.3,
  'lancet oncology': 41.3,
  'lancet oncol': 41.3,
  'cancer': 6.2,
  
  // Neurology
  'lancet neurology': 48.0,
  'lancet neurol': 48.0,
  'annals of neurology': 10.2,
  'ann neurol': 10.2,
  'neurology': 9.9,
  'jama neurology': 20.4,
  'jama neurol': 20.4,
};

// ============================================================================
// STUDY TYPE HIERARCHY
// ============================================================================

const STUDY_TYPE_SCORES = {
  'systematic review': 35,
  'meta-analysis': 35,
  'meta analysis': 35,
  'randomized controlled trial': 32,
  'rct': 32,
  'randomised controlled trial': 32,
  'guideline': 30,
  'practice guideline': 30,
  'clinical guideline': 30,
  'consensus statement': 28,
  'clinical trial': 28,
  'phase 3': 28,
  'phase iii': 28,
  'phase 2': 26,
  'phase ii': 26,
  'prospective cohort': 24,
  'prospective study': 24,
  'longitudinal study': 22,
  'cohort study': 20,
  'cohort': 20,
  'retrospective': 16,
  'retrospective study': 16,
  'observational': 16,
  'observational study': 16,
  'cross-sectional': 14,
  'cross sectional': 14,
  'case-control': 14,
  'case control': 14,
  'registry': 14,
  'case series': 10,
  'pilot study': 10,
  'feasibility': 10,
  'case report': 6,
  'letter': 4,
  'editorial': 4,
  'commentary': 4,
  'opinion': 4,
};

// ============================================================================
// JOURNAL EXTRACTION FROM CITATION
// ============================================================================

/**
 * Extract journal name from article_citation field
 * Citations typically formatted like:
 * "Author et al. Title. Journal Name. Year;Vol:Pages"
 * or "Journal Name. Year Month;Vol(Issue):Pages"
 */
function extractJournalFromCitation(citation) {
  if (!citation) return null;
  
  const citationLower = citation.toLowerCase();
  
  // First, check if any known journal appears in the citation
  for (const journalName of Object.keys(JOURNAL_IMPACT_FACTORS)) {
    if (citationLower.includes(journalName)) {
      return journalName;
    }
  }
  
  // Try to extract from citation structure
  // Pattern: look for text between periods that contains year patterns
  const parts = citation.split('.');
  
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i].trim();
    // If this part has a year (4 digits), the previous part might be journal
    if (/\b(19|20)\d{2}\b/.test(part) && i > 0) {
      const potentialJournal = parts[i - 1].trim();
      // Clean up and return if it looks like a journal name
      if (potentialJournal.length > 3 && potentialJournal.length < 100) {
        return potentialJournal.toLowerCase();
      }
    }
  }
  
  return null;
}

/**
 * Look up impact factor for a journal name
 */
function lookupImpactFactor(journalName) {
  if (!journalName) return null;
  
  const normalized = journalName.toLowerCase().trim();
  
  // Direct lookup
  if (JOURNAL_IMPACT_FACTORS[normalized]) {
    return { if: JOURNAL_IMPACT_FACTORS[normalized], source: 'known' };
  }
  
  // Partial match - check if any known journal is contained in the name
  for (const [known, impact] of Object.entries(JOURNAL_IMPACT_FACTORS)) {
    if (normalized.includes(known) || known.includes(normalized)) {
      return { if: impact, source: 'known' };
    }
  }
  
  return null;
}

// ============================================================================
// STUDY TYPE DETECTION
// ============================================================================

/**
 * Detect study type from title and article text
 */
function detectStudyType(title, articleText) {
  const combined = `${title || ''} ${(articleText || '').substring(0, 5000)}`.toLowerCase();
  
  // Check in order of evidence hierarchy (highest first)
  const orderedTypes = [
    ['systematic review', 'systematic review'],
    ['meta-analysis', 'meta-analysis'],
    ['meta analysis', 'meta-analysis'],
    ['randomized controlled trial', 'randomized controlled trial'],
    ['randomised controlled trial', 'randomized controlled trial'],
    ['rct', 'randomized controlled trial'],
    ['practice guideline', 'guideline'],
    ['clinical guideline', 'guideline'],
    ['guideline', 'guideline'],
    ['consensus statement', 'consensus statement'],
    ['phase 3', 'clinical trial'],
    ['phase iii', 'clinical trial'],
    ['phase 2', 'clinical trial'],
    ['phase ii', 'clinical trial'],
    ['clinical trial', 'clinical trial'],
    ['prospective cohort', 'prospective cohort'],
    ['prospective study', 'prospective study'],
    ['longitudinal study', 'longitudinal study'],
    ['cohort study', 'cohort study'],
    ['retrospective', 'retrospective'],
    ['observational study', 'observational'],
    ['cross-sectional', 'cross-sectional'],
    ['cross sectional', 'cross-sectional'],
    ['case-control', 'case-control'],
    ['case control', 'case-control'],
    ['registry', 'registry'],
    ['case series', 'case series'],
    ['pilot study', 'pilot study'],
    ['feasibility', 'feasibility'],
    ['case report', 'case report'],
    ['editorial', 'editorial'],
    ['letter to', 'letter'],
    ['commentary', 'commentary'],
  ];
  
  for (const [pattern, type] of orderedTypes) {
    if (combined.includes(pattern)) {
      return type;
    }
  }
  
  // Default: assume it's an observational study
  return 'observational';
}

// ============================================================================
// REFERENCE COUNT ESTIMATION
// ============================================================================

/**
 * Estimate reference count from article text
 */
function estimateReferenceCount(articleText) {
  if (!articleText) return 0;
  
  // Method 1: Count numbered references like [1], [2], etc.
  const bracketRefs = articleText.match(/\[\d+\]/g);
  if (bracketRefs) {
    const uniqueRefs = new Set(bracketRefs);
    if (uniqueRefs.size > 5) {
      return uniqueRefs.size;
    }
  }
  
  // Method 2: Look for "References" section and count entries
  const referencesMatch = articleText.match(/references?\s*\n([\s\S]*?)(?:\n\n|\z)/i);
  if (referencesMatch) {
    const refSection = referencesMatch[1];
    const refLines = refSection.split('\n').filter(line => 
      /^\s*\d+\.?\s/.test(line) || /^\s*•/.test(line)
    );
    if (refLines.length > 5) {
      return refLines.length;
    }
  }
  
  // Method 3: Count DOI patterns
  const doiCount = (articleText.match(/10\.\d{4,}/g) || []).length;
  if (doiCount > 5) {
    return doiCount;
  }
  
  // Fallback: estimate based on article length
  const wordCount = articleText.split(/\s+/).length;
  return Math.floor(wordCount / 200);
}

// ============================================================================
// SCORING FUNCTIONS
// ============================================================================

/**
 * Calculate IF score (0-40 points)
 */
function calculateIFScore(impactFactor) {
  if (!impactFactor) return 10; // Default for unknown
  
  if (impactFactor >= 50) return 40;
  if (impactFactor >= 20) return 35;
  if (impactFactor >= 10) return 28;
  if (impactFactor >= 5) return 20;
  if (impactFactor >= 2) return 12;
  return 8;
}

/**
 * Calculate study type score (0-35 points)
 */
function calculateStudyTypeScore(studyType) {
  const normalizedType = studyType.toLowerCase();
  
  for (const [pattern, score] of Object.entries(STUDY_TYPE_SCORES)) {
    if (normalizedType.includes(pattern)) {
      return score;
    }
  }
  
  return 12; // Default for unknown study type
}

/**
 * Calculate reference score (0-25 points)
 */
function calculateReferenceScore(refCount, studyType) {
  const isReview = studyType.includes('review') || studyType.includes('meta');
  
  if (isReview) {
    if (refCount >= 100) return 25;
    if (refCount >= 70) return 23;
    if (refCount >= 50) return 18;
    if (refCount >= 30) return 12;
    if (refCount >= 15) return 8;
    return 4;
  } else {
    if (refCount >= 40) return 25;
    if (refCount >= 30) return 22;
    if (refCount >= 20) return 18;
    if (refCount >= 10) return 12;
    if (refCount >= 5) return 8;
    return 4;
  }
}

// ============================================================================
// GEMINI IF ESTIMATION
// ============================================================================

let vertexAI = null;
let geminiModel = null;
const estimatedIFCache = {};

function initGemini(projectId) {
  if (!vertexAI) {
    vertexAI = new VertexAI({
      project: projectId,
      location: 'us-central1'
    });
    geminiModel = vertexAI.getGenerativeModel({
      model: 'gemini-2.0-flash-lite'
    });
  }
}

async function estimateImpactFactors(journalNames, projectId) {
  if (!journalNames || journalNames.length === 0) return {};
  
  const unknownJournals = journalNames.filter(j => 
    j && !lookupImpactFactor(j) && !estimatedIFCache[j.toLowerCase()]
  );
  
  if (unknownJournals.length === 0) return {};
  
  initGemini(projectId);
  
  const prompt = `You are a bibliometrics expert. Estimate the Journal Impact Factor (JIF) for each of these academic journals based on your knowledge of journal reputation, field, publisher, and typical citation patterns.

Journals to estimate:
${unknownJournals.map((j, i) => `${i + 1}. ${j}`).join('\n')}

Respond with ONLY a JSON object mapping journal name to estimated impact factor (a number between 0 and 100). Be conservative - most specialty journals are between 2-10. Only top-tier journals exceed 20.

Example response format:
{"journal name 1": 4.5, "journal name 2": 12.3}

Respond with valid JSON only, no markdown or explanation.`;

  try {
    const result = await geminiModel.generateContent(prompt);
    const text = result.response.candidates[0].content.parts[0].text;
    
    let jsonStr = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    const start = jsonStr.indexOf('{');
    const end = jsonStr.lastIndexOf('}');
    if (start !== -1 && end !== -1) {
      jsonStr = jsonStr.substring(start, end + 1);
    }
    
    const estimates = JSON.parse(jsonStr);
    
    for (const [journal, estimate] of Object.entries(estimates)) {
      if (typeof estimate === 'number' && estimate >= 0 && estimate <= 200) {
        estimatedIFCache[journal.toLowerCase()] = estimate;
      }
    }
    
    return estimatedIFCache;
  } catch (error) {
    console.error('Error estimating IFs with Gemini:', error.message);
    return {};
  }
}

// ============================================================================
// MAIN SCORING FUNCTION
// ============================================================================

function scorePaper(paper) {
  const journalName = extractJournalFromCitation(paper.article_citation);
  const journalLookup = lookupImpactFactor(journalName);
  const studyType = detectStudyType(paper.title, paper.article_text);
  const refCount = estimateReferenceCount(paper.article_text);
  
  let impactFactor = null;
  let ifSource = 'unknown';
  
  if (journalLookup) {
    impactFactor = journalLookup.if;
    ifSource = 'known';
  } else if (journalName && estimatedIFCache[journalName.toLowerCase()]) {
    impactFactor = estimatedIFCache[journalName.toLowerCase()];
    ifSource = 'estimated';
  }
  
  const ifScore = calculateIFScore(impactFactor);
  const studyTypeScore = calculateStudyTypeScore(studyType);
  const refScore = calculateReferenceScore(refCount, studyType);
  const totalScore = ifScore + studyTypeScore + refScore;
  
  return {
    total: totalScore,
    breakdown: {
      impactFactor: { score: ifScore, value: impactFactor, source: ifSource },
      studyType: { score: studyTypeScore, type: studyType },
      references: { score: refScore, count: refCount }
    },
    metadata: {
      journalName: journalName,
      pmid: paper.pmid,
      pmcId: paper.pmc_id,
      title: paper.title
    }
  };
}

async function rankPapersWithEstimation(papers, projectId) {
  const unknownJournals = [];
  const scoredPapers = papers.map(paper => {
    const scored = scorePaper(paper);
    if (scored.breakdown.impactFactor.source === 'unknown' && scored.metadata.journalName) {
      unknownJournals.push(scored.metadata.journalName);
    }
    return { paper, scored };
  });
  
  if (unknownJournals.length > 0 && projectId) {
    console.log(`\n📊 Estimating impact factors for ${unknownJournals.length} unknown journals...`);
    await estimateImpactFactors([...new Set(unknownJournals)], projectId);
    
    for (const item of scoredPapers) {
      if (item.scored.breakdown.impactFactor.source === 'unknown') {
        const journalName = item.scored.metadata.journalName;
        if (journalName && estimatedIFCache[journalName.toLowerCase()]) {
          item.scored = scorePaper(item.paper);
        }
      }
    }
  }
  
  scoredPapers.sort((a, b) => b.scored.total - a.scored.total);
  return scoredPapers;
}

async function getTopPapersWithEstimation(papers, n, projectId, ensureDiversity = true) {
  const ranked = await rankPapersWithEstimation(papers, projectId);
  
  if (!ensureDiversity) {
    return ranked.slice(0, n);
  }
  
  const selected = [];
  const journalCounts = {};
  const studyTypeCounts = {};
  
  const MAX_PER_JOURNAL = 3;
  const MAX_PER_STUDY_TYPE = 4;
  
  for (const item of ranked) {
    if (selected.length >= n) break;
    
    const journal = item.scored.metadata.journalName || 'unknown';
    const studyType = item.scored.breakdown.studyType.type;
    
    journalCounts[journal] = (journalCounts[journal] || 0);
    studyTypeCounts[studyType] = (studyTypeCounts[studyType] || 0);
    
    if (journalCounts[journal] < MAX_PER_JOURNAL && 
        studyTypeCounts[studyType] < MAX_PER_STUDY_TYPE) {
      selected.push(item);
      journalCounts[journal]++;
      studyTypeCounts[studyType]++;
    }
  }
  
  return selected;
}

function printRankingSummary(rankedPapers, limit = 10) {
  console.log('\n📊 PAPER QUALITY RANKING');
  console.log('='.repeat(80));
  console.log('Score breakdown: IF (0-40) + Study Type (0-35) + References (0-25) = Total (0-100)\n');
  
  const display = rankedPapers.slice(0, limit);
  
  for (let i = 0; i < display.length; i++) {
    const { paper, scored } = display[i];
    const ifInfo = scored.breakdown.impactFactor;
    const stInfo = scored.breakdown.studyType;
    const refInfo = scored.breakdown.references;
    
    let ifDisplay;
    if (ifInfo.source === 'known') {
      ifDisplay = `IF: ${ifInfo.value.toFixed(1)}`;
    } else if (ifInfo.source === 'estimated') {
      ifDisplay = `IF: ~${ifInfo.value.toFixed(1)}`;
    } else {
      ifDisplay = 'IF: ?';
    }
    
    console.log(`${i + 1}. [${scored.total}pts] ${paper.title?.substring(0, 60)}...`);
    console.log(`   ${ifDisplay} (${ifInfo.score}pts) | ${stInfo.type} (${stInfo.score}pts) | ${refInfo.count} refs (${refInfo.score}pts)`);
    console.log(`   PMID: ${paper.pmid || 'N/A'} | Journal: ${scored.metadata.journalName || 'Unknown'}`);
    console.log();
  }
}

module.exports = {
  scorePaper,
  rankPapersWithEstimation,
  getTopPapersWithEstimation,
  printRankingSummary,
  extractJournalFromCitation,
  lookupImpactFactor,
  detectStudyType,
  estimateReferenceCount,
  estimateImpactFactors,
  calculateIFScore,
  calculateStudyTypeScore,
  calculateReferenceScore,
  JOURNAL_IMPACT_FACTORS,
  STUDY_TYPE_SCORES
};
