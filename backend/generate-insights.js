const { BigQuery } = require('@google-cloud/bigquery');
const { VertexAI } = require('@google-cloud/vertexai');
require('dotenv').config();

// Initialize clients
const bigquery = new BigQuery({
  projectId: process.env.GOOGLE_CLOUD_PROJECT,
  keyFilename: process.env.GOOGLE_APPLICATION_CREDENTIALS
});

const vertexAI = new VertexAI({
  project: process.env.GOOGLE_CLOUD_PROJECT,
  location: 'us-central1'
});

const model = vertexAI.getGenerativeModel({
  model: 'gemini-2.5-flash-lite'
});

// ============================================================================
// PAPER RETRIEVAL (same as search-pubmed.js but returns more context)
// ============================================================================

async function searchPMC(condition, searchTerms = [], limit = 15) {
  let whereConditions = [`LOWER(article_text) LIKE '%${condition.toLowerCase()}%'`];
  
  if (searchTerms.length > 0) {
    const termConditions = searchTerms.map(term => 
      `LOWER(article_text) LIKE '%${term.toLowerCase()}%'`
    ).join(' OR ');
    whereConditions.push(`(${termConditions})`);
  }
  
  const query = `
    SELECT 
      pmc_id,
      pmid,
      title,
      author,
      SUBSTR(article_text, 1, 3000) as article_snippet,
      pmc_link
    FROM \`bigquery-public-data.pmc_open_access_commercial.articles\`
    WHERE ${whereConditions.join(' AND ')}
    LIMIT ${limit}
  `;
  
  console.log('📚 Retrieving papers from PubMed Central...');
  const startTime = Date.now();
  
  const [job] = await bigquery.createQueryJob({ query });
  const [rows] = await job.getQueryResults();
  
  const duration = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`   Found ${rows.length} papers in ${duration}s\n`);
  
  return rows;
}

// ============================================================================
// PROMPT TEMPLATES FOR DIFFERENT INSIGHT TYPES
// ============================================================================

const PROMPT_TEMPLATES = {
  'patient-journey': (condition, papers) => `
You are a healthcare strategy consultant analyzing medical literature for a biotech client.

CONTEXT: You are analyzing ${papers.length} research papers about ${condition}.

TASK: Extract actionable business insights about the PATIENT JOURNEY for ${condition}.

Focus on these areas:
1. **Diagnostic Delays**: How long does diagnosis take? What causes delays?
2. **Treatment Adherence**: What percentage of patients complete treatment? Why do they stop?
3. **Quality of Life Impact**: How does this condition affect daily life?
4. **Care Gaps**: What falls through the cracks between guideline recommendations and actual practice?
5. **Patient-Reported Challenges**: What do patients say is hardest about managing this condition?

RESEARCH PAPERS:
${papers.map((p, i) => `
---PAPER ${i+1}---
PMID: ${p.pmid || 'N/A'}
Title: ${p.title}
Content: ${p.article_snippet}
`).join('\n')}

OUTPUT FORMAT (respond with ONLY valid JSON, no markdown):
{
  "condition": "${condition}",
  "insightType": "patient-journey",
  "findings": [
    {
      "category": "Category name (e.g., Diagnostic Delays)",
      "insight": "Specific finding with numbers/percentages when available",
      "evidence": "Which PMIDs support this (list as array)",
      "strength": "Number of papers mentioning this"
    }
  ],
  "businessImplications": [
    "Specific actionable opportunity 1",
    "Specific actionable opportunity 2"
  ],
  "gaps": [
    "Research gap or unanswered question 1"
  ]
}

QUALITY REQUIREMENTS:
- Include actual statistics and percentages from the papers when available
- Each finding must cite at least one PMID
- Business implications should be specific enough to act on (e.g., "Digital symptom tracking could reduce diagnostic delay from 18 months to 6 months")
- Findings that appear in multiple papers should have higher "strength" scores
`,

  'technology': (condition, papers) => `
You are a digital health innovation consultant analyzing medical literature for a biotech client.

CONTEXT: You are analyzing ${papers.length} research papers about ${condition}.

TASK: Identify TECHNOLOGY OPPORTUNITIES for ${condition} management.

Focus on these areas:
1. **Remote Monitoring**: What parameters could be tracked? What devices are mentioned?
2. **Digital Therapeutics**: What behavioral interventions are described? Could they be digitized?
3. **AI/ML Applications**: What prediction or classification problems exist?
4. **Patient Engagement**: How do patients currently track their condition? What tools exist?
5. **Provider Tools**: What clinical decision support could help?
6. **Gaps in Current Tech**: What technology solutions are mentioned but don't exist yet?

RESEARCH PAPERS:
${papers.map((p, i) => `
---PAPER ${i+1}---
PMID: ${p.pmid || 'N/A'}
Title: ${p.title}
Content: ${p.article_snippet}
`).join('\n')}

OUTPUT FORMAT (respond with ONLY valid JSON, no markdown):
{
  "condition": "${condition}",
  "insightType": "technology",
  "findings": [
    {
      "category": "Category name (e.g., Remote Monitoring)",
      "insight": "Specific technology opportunity with context",
      "evidence": "Which PMIDs support this (list as array)",
      "feasibility": "High/Medium/Low based on current tech readiness"
    }
  ],
  "businessImplications": [
    "Specific product or service opportunity 1",
    "Specific product or service opportunity 2"
  ],
  "competitiveLandscape": [
    "Existing solution or competitor mentioned in literature"
  ]
}

QUALITY REQUIREMENTS:
- Prioritize opportunities that are mentioned but not yet implemented
- Include specific measurable parameters when available
- Flag any FDA or regulatory considerations mentioned
- Business implications should describe specific product concepts
`,

  'treatment': (condition, papers) => `
You are a pharmaceutical market analyst reviewing medical literature for competitive intelligence.

CONTEXT: You are analyzing ${papers.length} research papers about ${condition}.

TASK: Map the TREATMENT LANDSCAPE for ${condition}.

Focus on these areas:
1. **First-Line Treatments**: What's prescribed first? What guidelines say?
2. **Treatment Sequencing**: What happens when first-line fails?
3. **Emerging Therapies**: What's in clinical trials or recently approved?
4. **Comparative Effectiveness**: How do treatments compare head-to-head?
5. **Unmet Needs**: Where do current treatments fall short?
6. **Cost/Access Issues**: What economic or access barriers exist?

RESEARCH PAPERS:
${papers.map((p, i) => `
---PAPER ${i+1}---
PMID: ${p.pmid || 'N/A'}
Title: ${p.title}
Content: ${p.article_snippet}
`).join('\n')}

OUTPUT FORMAT (respond with ONLY valid JSON, no markdown):
{
  "condition": "${condition}",
  "insightType": "treatment",
  "findings": [
    {
      "category": "Category name (e.g., First-Line Treatments)",
      "insight": "Specific finding about treatment landscape",
      "evidence": "Which PMIDs support this (list as array)",
      "confidence": "High/Medium/Low based on evidence quality"
    }
  ],
  "treatmentHierarchy": [
    {"line": "First-line", "treatments": ["Drug A", "Drug B"], "notes": "Context"},
    {"line": "Second-line", "treatments": ["Drug C"], "notes": "Context"}
  ],
  "businessImplications": [
    "Market positioning opportunity 1",
    "Clinical development opportunity 1"
  ]
}

QUALITY REQUIREMENTS:
- Include drug names and dosing when mentioned
- Note any efficacy percentages or NNT (number needed to treat)
- Flag any safety concerns or contraindications mentioned
- Identify specific unmet needs as potential product opportunities
`,

  'diagnosis': (condition, papers) => `
You are a diagnostics consultant analyzing medical literature for a healthcare client.

CONTEXT: You are analyzing ${papers.length} research papers about ${condition}.

TASK: Analyze the DIAGNOSTIC LANDSCAPE for ${condition}.

Focus on these areas:
1. **Diagnostic Criteria**: What's the gold standard? What criteria are used?
2. **Diagnostic Delays**: How long does diagnosis take? Why?
3. **Misdiagnosis Patterns**: What conditions is this confused with?
4. **Biomarkers**: What tests are used? What's emerging?
5. **Imaging**: What imaging modalities are used? What do they show?
6. **Point-of-Care**: Are there any rapid tests? Could there be?

RESEARCH PAPERS:
${papers.map((p, i) => `
---PAPER ${i+1}---
PMID: ${p.pmid || 'N/A'}
Title: ${p.title}
Content: ${p.article_snippet}
`).join('\n')}

OUTPUT FORMAT (respond with ONLY valid JSON, no markdown):
{
  "condition": "${condition}",
  "insightType": "diagnosis",
  "findings": [
    {
      "category": "Category name (e.g., Diagnostic Delays)",
      "insight": "Specific finding about diagnosis",
      "evidence": "Which PMIDs support this (list as array)",
      "clinicalImpact": "High/Medium/Low"
    }
  ],
  "diagnosticAlgorithm": [
    {"step": 1, "test": "Test name", "purpose": "Why it's done"}
  ],
  "businessImplications": [
    "Diagnostic product opportunity 1",
    "Service opportunity 1"
  ]
}

QUALITY REQUIREMENTS:
- Include sensitivity/specificity when mentioned
- Note any time-to-diagnosis statistics
- Identify gaps where better diagnostics could help
- Flag any emerging biomarkers or imaging techniques
`
};

// ============================================================================
// AI INSIGHT GENERATION
// ============================================================================

async function generateInsights(condition, insightType, papers) {
  console.log('🤖 Generating insights with Gemini AI...\n');
  
  const promptTemplate = PROMPT_TEMPLATES[insightType];
  if (!promptTemplate) {
    throw new Error(`Unknown insight type: ${insightType}`);
  }
  
  const prompt = promptTemplate(condition, papers);
  
  try {
    const result = await model.generateContent(prompt);
    const response = result.response;
    const text = response.candidates[0].content.parts[0].text;
    
    // Extract JSON from response (handle markdown code fences if present)
    let jsonStr = text;
    
    // Remove markdown code fences if present
    jsonStr = jsonStr.replace(/```json\n?/g, '').replace(/```\n?/g, '');
    
    // Find the JSON object
    const start = jsonStr.indexOf('{');
    const end = jsonStr.lastIndexOf('}');
    if (start !== -1 && end !== -1) {
      jsonStr = jsonStr.substring(start, end + 1);
    }
    
    // Parse JSON
    const insights = JSON.parse(jsonStr);
    
    // Add metadata
    insights.metadata = {
      generatedAt: new Date().toISOString(),
      paperCount: papers.length,
      model: 'gemini-1.5-flash-002'
    };
    
    return insights;
    
  } catch (error) {
    console.error('Error generating insights:', error.message);
    throw error;
  }
}

// ============================================================================
// OUTPUT FORMATTING
// ============================================================================

function displayInsights(insights) {
  console.log('\n' + '='.repeat(80));
  console.log('📊 RESEARCH INSIGHTS REPORT');
  console.log('='.repeat(80));
  
  console.log(`\nCondition: ${insights.condition}`);
  console.log(`Analysis Type: ${insights.insightType}`);
  console.log(`Papers Analyzed: ${insights.metadata.paperCount}`);
  console.log(`Generated: ${insights.metadata.generatedAt}`);
  
  console.log('\n' + '-'.repeat(80));
  console.log('KEY FINDINGS');
  console.log('-'.repeat(80));
  
  insights.findings.forEach((finding, i) => {
    console.log(`\n${i + 1}. [${finding.category}]`);
    console.log(`   ${finding.insight}`);
    console.log(`   Evidence: PMIDs ${Array.isArray(finding.evidence) ? finding.evidence.join(', ') : finding.evidence}`);
    if (finding.strength) console.log(`   Strength: ${finding.strength} papers`);
    if (finding.feasibility) console.log(`   Feasibility: ${finding.feasibility}`);
    if (finding.confidence) console.log(`   Confidence: ${finding.confidence}`);
    if (finding.clinicalImpact) console.log(`   Clinical Impact: ${finding.clinicalImpact}`);
  });
  
  console.log('\n' + '-'.repeat(80));
  console.log('BUSINESS IMPLICATIONS');
  console.log('-'.repeat(80));
  
  insights.businessImplications.forEach((impl, i) => {
    console.log(`\n${i + 1}. ${impl}`);
  });
  
  // Display insight-type specific sections
  if (insights.gaps) {
    console.log('\n' + '-'.repeat(80));
    console.log('RESEARCH GAPS');
    console.log('-'.repeat(80));
    insights.gaps.forEach((gap, i) => {
      console.log(`\n${i + 1}. ${gap}`);
    });
  }
  
  if (insights.treatmentHierarchy) {
    console.log('\n' + '-'.repeat(80));
    console.log('TREATMENT HIERARCHY');
    console.log('-'.repeat(80));
    insights.treatmentHierarchy.forEach(line => {
      console.log(`\n${line.line}: ${line.treatments.join(', ')}`);
      if (line.notes) console.log(`   Notes: ${line.notes}`);
    });
  }
  
  if (insights.competitiveLandscape) {
    console.log('\n' + '-'.repeat(80));
    console.log('COMPETITIVE LANDSCAPE');
    console.log('-'.repeat(80));
    insights.competitiveLandscape.forEach((comp, i) => {
      console.log(`\n${i + 1}. ${comp}`);
    });
  }
  
  if (insights.diagnosticAlgorithm) {
    console.log('\n' + '-'.repeat(80));
    console.log('DIAGNOSTIC ALGORITHM');
    console.log('-'.repeat(80));
    insights.diagnosticAlgorithm.forEach(step => {
      console.log(`\nStep ${step.step}: ${step.test}`);
      console.log(`   Purpose: ${step.purpose}`);
    });
  }
  
  console.log('\n' + '='.repeat(80));
}

function generateMarkdownReport(insights) {
  let md = `# Research Intelligence Report: ${insights.condition}

**Analysis Type:** ${insights.insightType}  
**Papers Analyzed:** ${insights.metadata.paperCount}  
**Generated:** ${new Date(insights.metadata.generatedAt).toLocaleString()}

---

## Key Findings

`;

  insights.findings.forEach((finding, i) => {
    md += `### ${i + 1}. ${finding.category}

${finding.insight}

- **Evidence:** PMIDs ${Array.isArray(finding.evidence) ? finding.evidence.join(', ') : finding.evidence}
`;
    if (finding.strength) md += `- **Strength:** ${finding.strength} papers\n`;
    if (finding.feasibility) md += `- **Feasibility:** ${finding.feasibility}\n`;
    if (finding.confidence) md += `- **Confidence:** ${finding.confidence}\n`;
    if (finding.clinicalImpact) md += `- **Clinical Impact:** ${finding.clinicalImpact}\n`;
    md += '\n';
  });

  md += `## Business Implications

`;
  insights.businessImplications.forEach((impl, i) => {
    md += `${i + 1}. ${impl}\n\n`;
  });

  if (insights.gaps) {
    md += `## Research Gaps

`;
    insights.gaps.forEach((gap, i) => {
      md += `${i + 1}. ${gap}\n\n`;
    });
  }

  return md;
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================

async function main() {
  const condition = process.argv[2] || 'recurrent pericarditis';
  const insightType = process.argv[3] || 'patient-journey';
  const outputFormat = process.argv[4] || 'console'; // console, json, or markdown
  
  console.log('\n' + '='.repeat(80));
  console.log('🔬 PUBMED RAG INSIGHTS TOOL');
  console.log('='.repeat(80));
  console.log(`\nCondition: ${condition}`);
  console.log(`Insight Type: ${insightType}`);
  console.log(`Output: ${outputFormat}\n`);
  
  // Define search terms based on insight type
  const searchTermsByType = {
    'patient-journey': ['adherence', 'compliance', 'quality of life', 'patient experience', 'delay', 'burden'],
    'technology': ['remote monitoring', 'telemedicine', 'digital health', 'mobile app', 'wearable', 'sensor', 'AI', 'machine learning'],
    'treatment': ['colchicine', 'anakinra', 'rilonacept', 'NSAID', 'corticosteroid', 'clinical trial', 'efficacy', 'therapy'],
    'diagnosis': ['diagnosis', 'biomarker', 'ECG', 'echocardiography', 'MRI', 'detection', 'criteria', 'imaging']
  };
  
  const searchTerms = searchTermsByType[insightType] || [];
  
  try {
    // Step 1: Retrieve papers
    const papers = await searchPMC(condition, searchTerms, 15);
    
    if (papers.length === 0) {
      console.log('❌ No papers found matching criteria. Try broader search terms.');
      return;
    }
    
    // Step 2: Generate insights
    const insights = await generateInsights(condition, insightType, papers);
    
    // Step 3: Output results
    if (outputFormat === 'json') {
      console.log(JSON.stringify(insights, null, 2));
    } else if (outputFormat === 'markdown') {
      const md = generateMarkdownReport(insights);
      console.log(md);
      
      // Also save to file
      const fs = require('fs');
      const filename = `insights-${condition.replace(/\s+/g, '-')}-${insightType}-${Date.now()}.md`;
      fs.writeFileSync(filename, md);
      console.log(`\n📄 Report saved to: ${filename}`);
    } else {
      displayInsights(insights);
    }
    
    // Also save JSON for later use
    const fs = require('fs');
    const jsonFilename = `insights-${condition.replace(/\s+/g, '-')}-${insightType}-${Date.now()}.json`;
    fs.writeFileSync(jsonFilename, JSON.stringify(insights, null, 2));
    console.log(`\n💾 JSON saved to: ${jsonFilename}`);
    
  } catch (error) {
    console.error('\n❌ Error:', error.message);
    process.exit(1);
  }
}

main();
