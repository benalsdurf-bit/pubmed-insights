/**
 * Test Vertex AI Connection
 * Run this first to make sure Gemini is working before running full insights generation
 * 
 * Usage: node test-vertex.js
 */

const { VertexAI } = require('@google-cloud/vertexai');
require('dotenv').config();

async function testVertexAI() {
  console.log('🧪 Testing Vertex AI Connection...\n');
  console.log(`Project: ${process.env.GOOGLE_CLOUD_PROJECT}`);
  
  try {
    const vertexAI = new VertexAI({
      project: process.env.GOOGLE_CLOUD_PROJECT,
      location: 'us-central1'
    });
    
    const model = vertexAI.getGenerativeModel({
      model: 'gemini-2.5-flash-lite'
    });
    
    console.log('📡 Sending test prompt to Gemini (gemini-2.5-flash-lite)...');
    
    const result = await model.generateContent(
      'Say "Vertex AI connection successful!" and nothing else.'
    );
    
    const response = result.response;
    const text = response.candidates[0].content.parts[0].text;
    
    console.log(`\n✅ Response: ${text}`);
    console.log('\n🎉 Vertex AI is working! You can now run generate-insights.js');
    
  } catch (error) {
    console.error('\n❌ Error connecting to Vertex AI:', error.message);
    console.log('\n🔧 Troubleshooting:');
    console.log('1. Make sure Vertex AI API is enabled');
    console.log('2. Check IAM permissions');
    process.exit(1);
  }
}

testVertexAI();
