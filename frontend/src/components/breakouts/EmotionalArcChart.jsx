import { useEffect, useRef, useState } from 'react';
import * as d3 from 'd3';
import { Info, TrendingUp, TrendingDown } from 'lucide-react';

// Emotion color mapping
const emotionColors = {
  anxiety: '#fbbf24',
  fear: '#ef4444',
  frustration: '#f97316',
  anger: '#dc2626',
  sadness: '#6b7280',
  depression: '#374151',
  hope: '#22c55e',
  relief: '#06b6d4',
  acceptance: '#8b5cf6',
  uncertainty: '#a855f7',
  isolation: '#64748b',
  empowerment: '#10b981',
};

// Stage labels for x-axis
const stageLabels = {
  symptom_onset: 'Onset',
  care_seeking: 'Seeking Care',
  diagnostic_workup: 'Workup',
  diagnosis: 'Diagnosis',
  treatment_initiation: 'Treatment',
  treatment_optimization: 'Optimization',
  maintenance: 'Maintenance',
  relapse: 'Relapse',
};

function EmotionalArcChart({ data, condition, isComparison = false }) {
  const svgRef = useRef(null);
  const [hoveredPoint, setHoveredPoint] = useState(null);
  const [selectedCondition, setSelectedCondition] = useState(null);

  useEffect(() => {
    if (!svgRef.current || !data) return;

    // Clear previous content
    d3.select(svgRef.current).selectAll('*').remove();

    // Dimensions
    const margin = { top: 40, right: 120, bottom: 60, left: 60 };
    const width = 800 - margin.left - margin.right;
    const height = 400 - margin.top - margin.bottom;

    // Create SVG
    const svg = d3.select(svgRef.current)
      .attr('width', width + margin.left + margin.right)
      .attr('height', height + margin.top + margin.bottom);

    const g = svg.append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Prepare data based on type
    let chartData = [];
    let conditionsList = [];

    if (isComparison && data.individualArcs) {
      // Comparison mode - multiple conditions
      conditionsList = data.conditions || [];
      chartData = data.individualArcs.map((arc, i) => ({
        condition: conditionsList[i],
        points: arc.dataPoints || [],
      }));
    } else if (data.emotionalArc) {
      // Single condition mode
      conditionsList = [data.condition || condition];
      chartData = [{
        condition: data.condition || condition,
        points: data.emotionalArc.map((stage, i) => ({
          stageId: stage.stageId,
          stageName: stage.stageName,
          x: i,
          stress: stage.stressLevel,
          emotions: stage.primaryEmotions,
          narrative: stage.narrativeSummary,
        })),
      }];
    }

    if (chartData.length === 0 || chartData[0].points.length === 0) {
      g.append('text')
        .attr('x', width / 2)
        .attr('y', height / 2)
        .attr('text-anchor', 'middle')
        .attr('class', 'text-slate-400')
        .text('No emotional arc data available');
      return;
    }

    const allPoints = chartData.flatMap(d => d.points);
    const stages = chartData[0].points.map(p => p.stageId);

    // Scales
    const x = d3.scalePoint()
      .domain(stages)
      .range([0, width])
      .padding(0.5);

    const y = d3.scaleLinear()
      .domain([1, 5])
      .range([height, 0]);

    // Color scale for conditions
    const conditionColors = d3.scaleOrdinal()
      .domain(conditionsList)
      .range(['#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#8b5cf6']);

    // Grid lines
    g.append('g')
      .attr('class', 'grid')
      .selectAll('line')
      .data([1, 2, 3, 4, 5])
      .enter()
      .append('line')
      .attr('x1', 0)
      .attr('x2', width)
      .attr('y1', d => y(d))
      .attr('y2', d => y(d))
      .attr('stroke', '#e2e8f0')
      .attr('stroke-dasharray', '3,3');

    // Axes
    g.append('g')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(x).tickFormat(d => stageLabels[d] || d))
      .selectAll('text')
      .attr('transform', 'rotate(-30)')
      .attr('text-anchor', 'end')
      .attr('font-size', '11px');

    g.append('g')
      .call(d3.axisLeft(y).ticks(5).tickFormat(d => {
        const labels = ['', 'Low', 'Mild', 'Moderate', 'High', 'Severe'];
        return labels[d] || d;
      }))
      .selectAll('text')
      .attr('font-size', '11px');

    // Y-axis label
    g.append('text')
      .attr('transform', 'rotate(-90)')
      .attr('y', -45)
      .attr('x', -height / 2)
      .attr('text-anchor', 'middle')
      .attr('font-size', '12px')
      .attr('fill', '#64748b')
      .text('Stress Level');

    // Line generator
    const line = d3.line()
      .x(d => x(d.stageId))
      .y(d => y(d.stress))
      .curve(d3.curveMonotoneX);

    // Area generator for single condition
    if (!isComparison) {
      const area = d3.area()
        .x(d => x(d.stageId))
        .y0(height)
        .y1(d => y(d.stress))
        .curve(d3.curveMonotoneX);

      // Gradient
      const gradient = svg.append('defs')
        .append('linearGradient')
        .attr('id', 'stress-gradient')
        .attr('gradientUnits', 'userSpaceOnUse')
        .attr('x1', 0)
        .attr('y1', height)
        .attr('x2', 0)
        .attr('y2', 0);

      gradient.append('stop')
        .attr('offset', '0%')
        .attr('stop-color', '#22c55e')
        .attr('stop-opacity', 0.1);

      gradient.append('stop')
        .attr('offset', '50%')
        .attr('stop-color', '#fbbf24')
        .attr('stop-opacity', 0.2);

      gradient.append('stop')
        .attr('offset', '100%')
        .attr('stop-color', '#ef4444')
        .attr('stop-opacity', 0.3);

      // Draw area
      g.append('path')
        .datum(chartData[0].points)
        .attr('fill', 'url(#stress-gradient)')
        .attr('d', area);
    }

    // Draw lines for each condition
    chartData.forEach((conditionData, conditionIndex) => {
      const color = conditionColors(conditionData.condition);

      // Line path
      g.append('path')
        .datum(conditionData.points)
        .attr('fill', 'none')
        .attr('stroke', color)
        .attr('stroke-width', selectedCondition === null || selectedCondition === conditionData.condition ? 3 : 1.5)
        .attr('opacity', selectedCondition === null || selectedCondition === conditionData.condition ? 1 : 0.3)
        .attr('d', line)
        .attr('class', 'transition-all duration-300');

      // Data points
      g.selectAll(`.point-${conditionIndex}`)
        .data(conditionData.points)
        .enter()
        .append('circle')
        .attr('cx', d => x(d.stageId))
        .attr('cy', d => y(d.stress))
        .attr('r', selectedCondition === null || selectedCondition === conditionData.condition ? 6 : 4)
        .attr('fill', color)
        .attr('stroke', 'white')
        .attr('stroke-width', 2)
        .attr('opacity', selectedCondition === null || selectedCondition === conditionData.condition ? 1 : 0.3)
        .attr('cursor', 'pointer')
        .attr('class', 'transition-all duration-300')
        .on('mouseenter', (event, d) => {
          setHoveredPoint({
            ...d,
            condition: conditionData.condition,
            x: event.pageX,
            y: event.pageY,
          });
          d3.select(event.target)
            .attr('r', 8)
            .attr('stroke-width', 3);
        })
        .on('mouseleave', (event) => {
          setHoveredPoint(null);
          d3.select(event.target)
            .attr('r', 6)
            .attr('stroke-width', 2);
        });
    });

    // Legend for comparison mode
    if (isComparison && conditionsList.length > 1) {
      const legend = g.append('g')
        .attr('transform', `translate(${width + 20}, 0)`);

      conditionsList.forEach((cond, i) => {
        const legendItem = legend.append('g')
          .attr('transform', `translate(0, ${i * 25})`)
          .attr('cursor', 'pointer')
          .on('click', () => {
            setSelectedCondition(selectedCondition === cond ? null : cond);
          });

        legendItem.append('rect')
          .attr('width', 16)
          .attr('height', 3)
          .attr('y', 6)
          .attr('fill', conditionColors(cond));

        legendItem.append('text')
          .attr('x', 22)
          .attr('y', 10)
          .attr('font-size', '11px')
          .attr('fill', '#64748b')
          .text(cond.length > 15 ? cond.substring(0, 15) + '...' : cond);
      });
    }

  }, [data, condition, isComparison, selectedCondition]);

  // Extract insights
  const insights = [];
  if (data) {
    if (data.emotionalPeaks) {
      data.emotionalPeaks.forEach(peak => {
        insights.push({
          type: 'peak',
          stage: peak.stageId,
          text: `Peak stress at ${stageLabels[peak.stageId]}: ${peak.peakEmotion}`,
          icon: TrendingUp,
        });
      });
    }
    if (data.emotionalNadirs) {
      data.emotionalNadirs.forEach(nadir => {
        insights.push({
          type: 'nadir',
          stage: nadir.stageId,
          text: `Lowest point at ${stageLabels[nadir.stageId]}: ${nadir.primaryConcern}`,
          icon: TrendingDown,
        });
      });
    }
  }

  return (
    <div className="space-y-4">
      {/* Chart */}
      <div className="relative">
        <svg ref={svgRef} className="w-full" />

        {/* Tooltip */}
        {hoveredPoint && (
          <div
            className="fixed z-50 bg-white rounded-lg shadow-lg border border-slate-200 p-3 max-w-xs pointer-events-none"
            style={{
              left: hoveredPoint.x + 10,
              top: hoveredPoint.y - 10,
            }}
          >
            <div className="font-medium text-slate-900">
              {stageLabels[hoveredPoint.stageId] || hoveredPoint.stageName}
            </div>
            {hoveredPoint.condition && (
              <div className="text-xs text-slate-500 mb-1">{hoveredPoint.condition}</div>
            )}
            <div className="text-sm text-slate-700">
              Stress Level: <span className="font-medium">{hoveredPoint.stress}/5</span>
            </div>
            {hoveredPoint.emotions && hoveredPoint.emotions.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1">
                {hoveredPoint.emotions.map((emotion, i) => (
                  <span
                    key={i}
                    className="px-1.5 py-0.5 text-xs rounded"
                    style={{
                      backgroundColor: `${emotionColors[emotion] || '#94a3b8'}20`,
                      color: emotionColors[emotion] || '#64748b',
                    }}
                  >
                    {emotion}
                  </span>
                ))}
              </div>
            )}
            {hoveredPoint.narrative && (
              <p className="mt-2 text-xs text-slate-500">{hoveredPoint.narrative}</p>
            )}
          </div>
        )}
      </div>

      {/* Insights */}
      {insights.length > 0 && (
        <div className="grid grid-cols-2 gap-3">
          {insights.slice(0, 4).map((insight, i) => (
            <div
              key={i}
              className={`p-3 rounded-lg border ${
                insight.type === 'peak'
                  ? 'bg-red-50 border-red-100'
                  : 'bg-green-50 border-green-100'
              }`}
            >
              <div className="flex items-start gap-2">
                <insight.icon
                  className={`w-4 h-4 mt-0.5 ${
                    insight.type === 'peak' ? 'text-red-500' : 'text-green-500'
                  }`}
                />
                <p className="text-sm text-slate-700">{insight.text}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Comparison insights */}
      {isComparison && data?.comparison?.overallPatterns && (
        <div className="bg-slate-50 rounded-lg p-4">
          <h4 className="font-medium text-slate-900 mb-3 flex items-center gap-2">
            <Info className="w-4 h-4 text-blue-500" />
            Cross-Condition Patterns
          </h4>
          <div className="space-y-3 text-sm">
            {data.comparison.overallPatterns.mostDivergentStages?.length > 0 && (
              <div>
                <span className="text-slate-500">Most divergent stages: </span>
                <span className="text-slate-700">
                  {data.comparison.overallPatterns.mostDivergentStages
                    .map(s => stageLabels[s] || s)
                    .join(', ')}
                </span>
              </div>
            )}
            {data.comparison.overallPatterns.sharedEmotionalThemes?.length > 0 && (
              <div>
                <span className="text-slate-500">Shared themes: </span>
                <span className="text-slate-700">
                  {data.comparison.overallPatterns.sharedEmotionalThemes.join(', ')}
                </span>
              </div>
            )}
            {data.comparison.interventionOpportunities?.length > 0 && (
              <div>
                <span className="text-slate-500">Intervention opportunities: </span>
                <span className="text-slate-700">
                  {data.comparison.interventionOpportunities[0].opportunity}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Overall themes */}
      {data?.overallEmotionalThemes && data.overallEmotionalThemes.length > 0 && (
        <div className="bg-blue-50 rounded-lg p-4">
          <h4 className="font-medium text-slate-900 mb-2">Emotional Themes</h4>
          <ul className="space-y-1">
            {data.overallEmotionalThemes.map((theme, i) => (
              <li key={i} className="text-sm text-slate-600 flex items-start gap-2">
                <span className="text-blue-400">-</span>
                {theme}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default EmotionalArcChart;
