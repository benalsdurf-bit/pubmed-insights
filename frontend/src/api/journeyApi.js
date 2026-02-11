/**
 * Journey API Client
 * Communicates with the PubMed Insights backend
 */

const API_BASE = '/api';

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}

async function handleResponse(response) {
  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Unknown error' }));
    throw new ApiError(error.message || error.error, response.status);
  }
  return response.json();
}

/**
 * Fetch complete patient journey for a condition
 */
export async function fetchJourney(condition, format = 'full') {
  const response = await fetch(
    `${API_BASE}/journey/${encodeURIComponent(condition)}?format=${format}`
  );
  return handleResponse(response);
}

/**
 * Fetch journey formatted for React Flow
 */
export async function fetchJourneyForReactFlow(condition) {
  return fetchJourney(condition, 'reactflow');
}

/**
 * Fetch emotional arc for a condition
 */
export async function fetchEmotionalArc(condition, format = 'full') {
  const response = await fetch(
    `${API_BASE}/emotional-arc/${encodeURIComponent(condition)}?format=${format}`
  );
  return handleResponse(response);
}

/**
 * Fetch emotional arc formatted for visualization
 */
export async function fetchEmotionalArcForVisualization(condition) {
  return fetchEmotionalArc(condition, 'visualization');
}

/**
 * Compare emotional arcs across multiple conditions
 */
export async function compareEmotionalArcs(conditions) {
  const conditionParam = conditions.map(c => encodeURIComponent(c)).join(',');
  const response = await fetch(`${API_BASE}/compare-arcs?conditions=${conditionParam}`);
  return handleResponse(response);
}

/**
 * Fetch stage details for a specific stage
 */
export async function fetchStageDetails(condition, stageId) {
  const response = await fetch(
    `${API_BASE}/journey/${encodeURIComponent(condition)}/stage/${encodeURIComponent(stageId)}`
  );
  return handleResponse(response);
}

/**
 * Fetch available journey stages (reference data)
 */
export async function fetchStages() {
  const response = await fetch(`${API_BASE}/stages`);
  return handleResponse(response);
}

/**
 * Fetch available emotion categories (reference data)
 */
export async function fetchEmotions() {
  const response = await fetch(`${API_BASE}/emotions`);
  return handleResponse(response);
}

/**
 * Health check
 */
export async function checkHealth() {
  const response = await fetch(`${API_BASE}/health`);
  return handleResponse(response);
}

export { ApiError };
