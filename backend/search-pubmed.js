const { BigQuery } = require('@google-cloud/bigquery');
require('dotenv').config();

const bigquery = new BigQuery({
  projectId: process.env.GOOGLE_CLOUD_PROJECT
});

async function searchPMC(condition, searchTerms = []) {
  console.log(`Searching PMC for: ${condition}`);
  if (searchTerms.length > 0) {
    console.log(`Additional filters: ${searchTerms.join(', ')}`);
  }
  console.log();
  
  // Build WHERE clause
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
      SUBSTR(article_text, 1, 2000) as article_snippet,
      pmc_link
    FROM \`bigquery-public-data.pmc_open_access_commercial.articles\`
    WHERE ${whereConditions.join(' AND ')}
    LIMIT 25
  `;
  
  console.log('Running query...');
  const startTime = Date.now();
  
  try {
    const [job] = await bigquery.createQueryJob({ query });
    console.log(`Job ${job.id} started.`);
    
    const [rows] = await job.getQueryResults();
    const duration = ((Date.now() - startTime) / 1000).toFixed(1);
    
    console.log(`\nQuery completed in ${duration}s`);
    console.log(`Found ${rows.length} articles\n`);
    
    // Show first 3 as examples
    console.log('Sample results:');
    console.log('='.repeat(80));
    rows.slice(0, 3).forEach((paper, i) => {
      console.log(`\n${i + 1}. ${paper.title}`);
      console.log(`   PMC ID: ${paper.pmc_id}`);
      console.log(`   PMID: ${paper.pmid}`);
      console.log(`   Author: ${paper.author}`);
      console.log(`   Link: ${paper.pmc_link}`);
      console.log(`   Snippet: ${paper.article_snippet.substring(0, 200)}...`);
    });
    console.log('\n' + '='.repeat(80));
    
    return rows;
  } catch (error) {
    console.error('Error querying BigQuery:', error.message);
    throw error;
  }
}

// Test different insight types
async function main() {
  const condition = process.argv[2] || 'recurrent pericarditis';
  const insightType = process.argv[3] || 'patient-journey';
  
  console.log(`\n${'='.repeat(80)}`);
  console.log(`PUBMED INSIGHTS TOOL`);
  console.log(`${'='.repeat(80)}\n`);
  
  let searchTerms = [];
  
  switch(insightType) {
    case 'patient-journey':
      console.log('🔍 Insight Type: Patient Journey & Care Gaps\n');
      searchTerms = ['adherence', 'compliance', 'quality of life', 'patient experience', 'delay'];
      break;
    case 'technology':
      console.log('🔍 Insight Type: Technology Opportunities\n');
      searchTerms = ['remote monitoring', 'telemedicine', 'digital health', 'mobile app', 'wearable', 'sensor'];
      break;
    case 'treatment':
      console.log('🔍 Insight Type: Treatment Landscape\n');
      searchTerms = ['colchicine', 'anakinra', 'rilonacept', 'NSAID', 'corticosteroid', 'clinical trial'];
      break;
    case 'diagnosis':
      console.log('🔍 Insight Type: Diagnosis & Detection\n');
      searchTerms = ['diagnosis', 'biomarker', 'ECG', 'echocardiography', 'MRI', 'detection'];
      break;
    default:
      console.log('🔍 Insight Type: General Search\n');
  }
  
  const papers = await searchPMC(condition, searchTerms);
  
  console.log(`\n📊 SUMMARY:`);
  console.log(`   Total articles found: ${papers.length}`);
  console.log(`   Condition: ${condition}`);
  console.log(`   Insight type: ${insightType}`);
  console.log(`\n💡 Next step: Add AI analysis with Gemini to generate insights!`);
}

main().catch(console.error);
