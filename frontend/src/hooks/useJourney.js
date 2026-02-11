import { useState, useCallback } from 'react';
import {
  fetchJourneyForReactFlow,
  fetchEmotionalArc,
  compareEmotionalArcs,
  fetchStageDetails,
  ApiError,
} from '../api/journeyApi';

/**
 * Custom hook for managing journey data and state
 */
export function useJourney() {
  const [condition, setCondition] = useState('');
  const [journeyData, setJourneyData] = useState(null);
  const [emotionalData, setEmotionalData] = useState(null);
  const [comparisonData, setComparisonData] = useState(null);
  const [selectedStage, setSelectedStage] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  /**
   * Load journey data for a condition
   */
  const loadJourney = useCallback(async (conditionName) => {
    if (!conditionName?.trim()) return;

    setLoading(true);
    setError(null);
    setSelectedStage(null);

    try {
      const [journey, emotional] = await Promise.all([
        fetchJourneyForReactFlow(conditionName.trim()),
        fetchEmotionalArc(conditionName.trim()).catch(() => null), // Optional
      ]);

      setCondition(conditionName.trim());
      setJourneyData(journey);
      setEmotionalData(emotional);
      setComparisonData(null);

      return { journey, emotional };
    } catch (err) {
      const message = err instanceof ApiError
        ? err.message
        : 'Failed to load journey data';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Compare emotional arcs across conditions
   */
  const loadComparison = useCallback(async (conditions) => {
    if (!conditions || conditions.length < 2) {
      setError('Need at least 2 conditions to compare');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const comparison = await compareEmotionalArcs(conditions);
      setComparisonData(comparison);
      return comparison;
    } catch (err) {
      const message = err instanceof ApiError
        ? err.message
        : 'Failed to compare conditions';
      setError(message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Load detailed data for a specific stage
   */
  const loadStageDetails = useCallback(async (stageId) => {
    if (!condition || !stageId) return null;

    try {
      const details = await fetchStageDetails(condition, stageId);
      setSelectedStage(details);
      return details;
    } catch (err) {
      console.error('Failed to load stage details:', err);
      return null;
    }
  }, [condition]);

  /**
   * Select a stage from the journey canvas
   */
  const selectStage = useCallback((stageData) => {
    setSelectedStage(stageData);
  }, []);

  /**
   * Clear the current selection
   */
  const clearSelection = useCallback(() => {
    setSelectedStage(null);
  }, []);

  /**
   * Clear all data and reset state
   */
  const reset = useCallback(() => {
    setCondition('');
    setJourneyData(null);
    setEmotionalData(null);
    setComparisonData(null);
    setSelectedStage(null);
    setError(null);
  }, []);

  /**
   * Clear error
   */
  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    // State
    condition,
    journeyData,
    emotionalData,
    comparisonData,
    selectedStage,
    loading,
    error,

    // Actions
    loadJourney,
    loadComparison,
    loadStageDetails,
    selectStage,
    clearSelection,
    reset,
    clearError,

    // Computed
    hasData: !!journeyData,
    hasEmotional: !!emotionalData,
    hasComparison: !!comparisonData,
  };
}

export default useJourney;
